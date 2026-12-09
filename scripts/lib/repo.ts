// Loading + validation of the JSON data repository. Used by build-data.ts and ingest.ts.
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs'
import { join, relative, basename, dirname, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Ajv2020 } from 'ajv/dist/2020.js'
import addFormatsModule from 'ajv-formats'
import type { ValidateFunction } from 'ajv'
import type {
  Categories,
  Company,
  DailyBrief,
  IndustryEvent,
  Product,
  Relationship,
} from '../../src/types/data.ts'
import { canonicalUrl, findCompanyNameCollisions, findDuplicateEvents } from '../../src/utils/dedupe.ts'

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')

/** Official county/city names from the Taiwan atlas used by the map (normalised to 台). */
const TW_COUNTIES = new Set<string>(
  (
    JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'node_modules', 'taiwan-atlas', 'counties-10t.json'), 'utf8')) as {
      objects: { counties: { geometries: { properties: { COUNTYNAME: string } }[] } }
    }
  ).objects.counties.geometries.map((g) => g.properties.COUNTYNAME.replace(/臺/g, '台')),
)
export const SCHEMA_DIR = join(ROOT, 'schemas')

export type EntityKind = 'company' | 'product' | 'event' | 'relationship' | 'daily'

export const KIND_DIR: Record<EntityKind, string> = {
  company: 'companies',
  product: 'products',
  event: 'events',
  relationship: 'relationships',
  daily: 'daily',
}

export interface Loaded<T> {
  record: T
  file: string // path relative to ROOT
}

export interface Repo {
  dataDir: string
  categories: Categories
  companies: Loaded<Company>[]
  products: Loaded<Product>[]
  events: Loaded<IndustryEvent>[]
  relationships: Loaded<Relationship>[]
  daily: Loaded<DailyBrief>[]
  parseErrors: Issue[]
}

export interface Issue {
  level: 'error' | 'warning'
  file: string
  message: string
}

// ---------------------------------------------------------------- schema

let _validators: Record<EntityKind | 'categories', ValidateFunction> | null = null

export function getValidators() {
  if (_validators) return _validators
  const ajv = new Ajv2020({ allErrors: true, strict: true, allowUnionTypes: true })
  const addFormats = (addFormatsModule as unknown as { default?: typeof addFormatsModule }).default ?? addFormatsModule
  ;(addFormats as unknown as (a: unknown) => void)(ajv)
  for (const f of readdirSync(SCHEMA_DIR).filter((f) => f.endsWith('.schema.json'))) {
    ajv.addSchema(JSON.parse(readFileSync(join(SCHEMA_DIR, f), 'utf8')))
  }
  const get = (id: string) => {
    const v = ajv.getSchema(id)
    if (!v) throw new Error(`schema ${id} missing`)
    return v
  }
  _validators = {
    company: get('company.schema.json'),
    product: get('product.schema.json'),
    event: get('event.schema.json'),
    relationship: get('relationship.schema.json'),
    daily: get('daily.schema.json'),
    categories: get('categories.schema.json'),
  }
  return _validators
}

export function schemaErrors(kind: EntityKind | 'categories', record: unknown): string[] {
  const v = getValidators()[kind]
  if (v(record)) return []
  return (v.errors ?? []).map((e) => {
    const where = e.instancePath || '(root)'
    const extra = e.params && 'additionalProperty' in e.params ? `: ${String(e.params.additionalProperty)}` : ''
    const allowed = e.params && 'allowedValues' in e.params ? ` (${(e.params.allowedValues as unknown[]).join(', ')})` : ''
    return `${where} ${e.message}${extra}${allowed}`
  })
}

// ---------------------------------------------------------------- loading

function walk(dir: string): string[] {
  if (!existsSync(dir)) return []
  const out: string[] = []
  for (const name of readdirSync(dir)) {
    if (name.startsWith('.')) continue
    const p = join(dir, name)
    if (statSync(p).isDirectory()) out.push(...walk(p))
    else if (name.endsWith('.json')) out.push(p)
  }
  return out.sort()
}

export function loadRepo(dataDir: string, categoriesFile = join(ROOT, 'data', 'categories.json')): Repo {
  const parseErrors: Issue[] = []
  const read = <T>(file: string): T | null => {
    try {
      return JSON.parse(readFileSync(file, 'utf8')) as T
    } catch (e) {
      parseErrors.push({ level: 'error', file: relative(ROOT, file), message: `JSON 解析失敗：${(e as Error).message}` })
      return null
    }
  }
  const loadKind = <T>(kind: EntityKind): Loaded<T>[] =>
    walk(join(dataDir, KIND_DIR[kind]))
      .map((f) => ({ record: read<T>(f), file: relative(ROOT, f) }))
      .filter((x): x is Loaded<T> => x.record !== null)

  const categories = read<Categories>(categoriesFile) ?? { industry_groups: [], industries: [], product_categories: [] }
  return {
    dataDir,
    categories,
    companies: loadKind<Company>('company'),
    products: loadKind<Product>('product'),
    events: loadKind<IndustryEvent>('event'),
    relationships: loadKind<Relationship>('relationship'),
    daily: loadKind<DailyBrief>('daily'),
    parseErrors,
  }
}

/** Where a record must live, relative to the data dir. */
export function expectedPath(kind: EntityKind, record: Record<string, unknown>): string {
  if (kind === 'daily') return join(KIND_DIR.daily, `${String(record.date)}.json`)
  if (kind === 'event') {
    const d = (record.event_date as string | null) ?? (record.published_date as string)
    return join(KIND_DIR.event, String(d).slice(0, 4), `${String(record.id)}.json`)
  }
  return join(KIND_DIR[kind], `${String(record.id)}.json`)
}

// ---------------------------------------------------------------- validation

const UNSAFE_TEXT = [
  { re: /<\s*\/?\s*(script|iframe|object|embed|style|link|meta|img|svg|a|form|input|on\w+)\b/i, why: 'HTML 標籤' },
  { re: /javascript\s*:/i, why: 'javascript: URL' },
  { re: /\bon(load|error|click|mouseover)\s*=/i, why: 'HTML 事件屬性' },
  { re: /data\s*:\s*text\/html/i, why: 'data:text/html URL' },
]

function scanStrings(value: unknown, path: string, cb: (path: string, s: string) => void) {
  if (typeof value === 'string') cb(path, value)
  else if (Array.isArray(value)) value.forEach((v, i) => scanStrings(v, `${path}[${i}]`, cb))
  else if (value && typeof value === 'object')
    for (const [k, v] of Object.entries(value)) scanStrings(v, path ? `${path}.${k}` : k, cb)
}

export interface ValidateOptions {
  /** production mode forbids demo:true records */
  allowDemo: boolean
  today?: string
  dailyMax?: number
}

export function validateRepo(repo: Repo, opts: ValidateOptions): Issue[] {
  const issues: Issue[] = [...repo.parseErrors]
  const err = (file: string, message: string) => issues.push({ level: 'error', file, message })
  const missing = (file: string, what: string, id: string) => err(file, `參照不存在的${what}：${id}`)
  const warn = (file: string, message: string) => issues.push({ level: 'warning', file, message })
  const today = opts.today ?? new Date().toISOString().slice(0, 10)

  // categories
  const catErrs = schemaErrors('categories', repo.categories)
  catErrs.forEach((m) => err('data/categories.json', m))
  const groupIds = new Set(repo.categories.industry_groups.map((g) => g.id))
  const industryIds = new Set(repo.categories.industries.map((i) => i.id))
  const productCatIds = new Set(repo.categories.product_categories.map((c) => c.id))
  for (const i of repo.categories.industries)
    if (!groupIds.has(i.group_id)) err('data/categories.json', `industry ${i.id} 的 group_id ${i.group_id} 不存在`)

  // industry chain taxonomy: unique ids across groups + sub-categories, valid parent links
  const chainGroups = repo.categories.industry_chain_groups ?? []
  const chainCats = repo.categories.industry_chain_categories ?? []
  const chainGroupIds = new Set<string>()
  const chainCatIds = new Set<string>()
  for (const g of chainGroups) {
    if (chainGroupIds.has(g.id)) err('data/categories.json', `產業鏈大分類 id「${g.id}」重複`)
    chainGroupIds.add(g.id)
  }
  for (const c of chainCats) {
    if (chainCatIds.has(c.id)) err('data/categories.json', `產業鏈細分類 id「${c.id}」重複`)
    if (chainGroupIds.has(c.id)) err('data/categories.json', `產業鏈細分類 id「${c.id}」與大分類 id 相同，請使用不同 id`)
    if (!chainGroupIds.has(c.group_id)) err('data/categories.json', `產業鏈細分類 ${c.id} 的 group_id ${c.group_id} 不存在`)
    chainCatIds.add(c.id)
  }
  const checkChain = (file: string, ids: string[] | undefined) =>
    ids?.forEach((id) => {
      if (chainCatIds.has(id)) return
      if (chainGroupIds.has(id)) err(file, `chain_category_ids 只能填細分類 ID，「${id}」是大分類，請改填其下的細分類`)
      else missing(file, '產業鏈細分類', id)
    })

  const all: [EntityKind, Loaded<Record<string, unknown>>[]][] = [
    ['company', repo.companies as never],
    ['product', repo.products as never],
    ['event', repo.events as never],
    ['relationship', repo.relationships as never],
    ['daily', repo.daily as never],
  ]

  // schema, file location, demo flag, unsafe text, duplicate ids
  for (const [kind, items] of all) {
    const seen = new Map<string, string>()
    for (const { record, file } of items) {
      for (const m of schemaErrors(kind, record)) err(file, `Schema：${m}`)
      const key = String(kind === 'daily' ? record.date : record.id)
      if (seen.has(key)) err(file, `重複的 ${kind} id「${key}」（另見 ${seen.get(key)}）`)
      seen.set(key, file)
      const rel = relative(repo.dataDir, join(ROOT, file))
      const exp = expectedPath(kind, record)
      if (rel.split(sep).join('/') !== exp.split(sep).join('/')) err(file, `檔案位置應為 ${exp}`)
      if (record.demo === true && !opts.allowDemo) err(file, '正式資料不得包含 demo: true 的展示資料')
      if (typeof record.created_at === 'string' && typeof record.updated_at === 'string' && record.updated_at < record.created_at)
        err(file, 'updated_at 早於 created_at')
      scanStrings(record, '', (p, s) => {
        for (const u of UNSAFE_TEXT) if (u.re.test(s)) err(file, `欄位 ${p} 含有不允許的內容（${u.why}）。所有文字皆以純文字呈現。`)
      })
    }
  }

  const companies = new Map(repo.companies.map((c) => [c.record.id, c.record]))
  const products = new Map(repo.products.map((p) => [p.record.id, p.record]))
  const events = new Map(repo.events.map((e) => [e.record.id, e.record]))
  const relationships = new Map(repo.relationships.map((r) => [r.record.id, r.record]))

  for (const { record: c, file } of repo.companies) {
    c.industry_ids?.forEach((i) => industryIds.has(i) || missing(file, '產業分類', i))
    checkChain(file, c.chain_category_ids)
    const coll = findCompanyNameCollisions(c, repo.companies.map((x) => x.record))
    for (const hit of coll) err(file, `公司名稱／別名／股票代號與 ${hit.id} 重複（${hit.key}），可能是同一家公司`)
    if (c.headquarters?.country_code === 'TW' && !c.headquarters.admin_area)
      warn(file, '台灣企業建議填寫 headquarters.admin_area（縣市），才能在台灣地圖上定位')
    if (c.headquarters?.country_code === 'TW' && c.headquarters.admin_area && !TW_COUNTIES.has(c.headquarters.admin_area.trim().replace(/臺/g, '台')))
      err(file, `headquarters.admin_area「${c.headquarters.admin_area}」不是台灣縣市正式名稱（例：臺北市、新竹縣）`)
    if (!c.sources?.length) warn(file, '公司資料尚無來源')
  }

  for (const { record: p, file } of repo.products) {
    if (!companies.has(p.company_id)) missing(file, '公司', p.company_id)
    p.category_ids?.forEach((c) => productCatIds.has(c) || missing(file, '產品分類', c))
    checkChain(file, p.chain_category_ids)
    p.competitor_product_ids?.forEach((id) => products.has(id) || missing(file, '競品', id))
    p.models?.forEach((m) => m.provider_company_id && !companies.has(m.provider_company_id) && missing(file, '模型供應商公司', m.provider_company_id))
    for (const f of p.not_applicable_fields ?? []) {
      const v = (p as unknown as Record<string, unknown>)[f]
      if (Array.isArray(v) ? v.length > 0 : v != null)
        err(file, `not_applicable_fields 把「${f}」標為不適用，但此欄位仍有資料；請擇一（不適用就清空，有資料就移除標記）`)
      if (f === 'technical_principle' && p.technical_principle_basis != null)
        err(file, 'technical_principle 標為不適用時，technical_principle_basis 應為 null')
    }
    if (p.technical_principle && !p.technical_principle_basis)
      warn(file, '已填 technical_principle，建議同時填 technical_principle_basis（official／mixed／general）標明依據')
    if (p.workflow_steps?.length === 1) warn(file, 'workflow_steps 只有 1 步，產品頁不會顯示流程圖（至少需要 2 步）')
    if (p.feature_details?.length && new Set(p.feature_details.map((f) => f.name.trim())).size !== p.feature_details.length)
      err(file, 'feature_details 有重複的功能名稱')
  }

  const allEvents = repo.events.map((e) => e.record)
  for (const { record: e, file } of repo.events) {
    e.company_ids?.forEach((id) => companies.has(id) || missing(file, '公司', id))
    e.product_ids?.forEach((id) => products.has(id) || missing(file, '產品', id))
    e.relationship_ids?.forEach((id) => relationships.has(id) || missing(file, '企業關係', id))
    e.company_roles?.forEach((r) => e.company_ids?.includes(r.company_id) || err(file, `company_roles 中的 ${r.company_id} 不在 company_ids 內`))
    if (e.published_date > today) warn(file, `published_date ${e.published_date} 晚於今天`)
    if ((e.amount == null) !== (e.currency == null)) err(file, 'amount 與 currency 必須同時填寫或同時為 null')
    if (e.sources) {
      for (const s of e.sources) if (!/^https:\/\//.test(s.url)) warn(file, `來源非 https：${s.url}`)
    }
    for (const hit of findDuplicateEvents(e, allEvents)) {
      if (e.id < hit.existing_id) warn(file, `可能與事件 ${hit.existing_id} 重複：${hit.reason}`)
    }
  }

  for (const { record: r, file } of repo.relationships) {
    if (!companies.has(r.source_company_id)) missing(file, '公司', r.source_company_id)
    if (!companies.has(r.target_company_id)) missing(file, '公司', r.target_company_id)
    if (r.source_company_id === r.target_company_id) err(file, '關係雙方不可為同一家公司')
    r.event_ids?.forEach((id) => events.has(id) || missing(file, '事件', id))
    r.product_ids?.forEach((id) => products.has(id) || missing(file, '產品', id))
    if (r.start_date && r.end_date && r.end_date < r.start_date) err(file, 'end_date 早於 start_date')
    if (r.relationship_type === 'investment' && !r.investor_kind) err(file, '投資關係需填寫 investor_kind（company／executive_personal／fund）')
    if (r.investor_kind === 'executive_personal' && !r.individual_name) err(file, '個人投資需填寫 individual_name')
    if ((r.amount == null) !== (r.currency == null)) err(file, 'amount 與 currency 必須同時填寫或同時為 null')
    if (!r.event_ids?.length && !r.sources?.length) err(file, '企業關係必須至少有一個 event_ids 或 sources 作為依據')
  }

  // the same pair+type should be a single relationship
  const pairSeen = new Map<string, string>()
  for (const { record: r, file } of repo.relationships) {
    const k = `${r.source_company_id}|${r.relationship_type}|${r.target_company_id}`
    if (pairSeen.has(k)) warn(file, `與 ${pairSeen.get(k)} 為相同雙方與關係類型，請確認是否應合併`)
    pairSeen.set(k, r.id)
  }

  for (const { record: d, file } of repo.daily) {
    d.event_ids?.forEach((id) => events.has(id) || missing(file, '事件', id))
    if (opts.dailyMax && d.event_ids.length > opts.dailyMax) err(file, `每日情報最多 ${opts.dailyMax} 則`)
    if (d.date > today) warn(file, `日期 ${d.date} 晚於今天`)
  }

  // events referenced from 2+ daily briefs is allowed (follow-ups) but worth flagging
  const usage = new Map<string, string[]>()
  for (const { record: d } of repo.daily) for (const id of d.event_ids) usage.set(id, [...(usage.get(id) ?? []), d.date])
  for (const [id, dates] of usage) if (dates.length > 1) warn(`event:${id}`, `同一事件出現在多期日報：${dates.join(', ')}`)

  // source URLs reused by different events
  const urlOwner = new Map<string, string>()
  for (const { record: e, file } of repo.events)
    for (const s of e.sources ?? []) {
      const k = canonicalUrl(s.url)
      const prev = urlOwner.get(k)
      if (prev && prev !== e.id) warn(file, `來源 URL 也被事件 ${prev} 使用：${s.url}`)
      else urlOwner.set(k, e.id)
    }

  return issues
}

export function printIssues(issues: Issue[]) {
  const errors = issues.filter((i) => i.level === 'error')
  const warnings = issues.filter((i) => i.level === 'warning')
  for (const i of warnings) console.warn(`  ⚠︎ ${i.file}: ${i.message}`)
  for (const i of errors) console.error(`  ✖ ${i.file}: ${i.message}`)
  console.log(`\n${errors.length} 個錯誤，${warnings.length} 個警告`)
  return { errors: errors.length, warnings: warnings.length }
}

export const fileName = (p: string) => basename(p)
