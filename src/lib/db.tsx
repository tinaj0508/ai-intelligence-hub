import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type {
  Company,
  DailyBrief,
  Database,
  Industry,
  IndustryEvent,
  IndustryGroup,
  Product,
  ProductCategory,
  Relationship,
} from '../types/data'
import { mutedColor } from '../utils/color'
import { buildChainIndex, type ChainIndex } from './chain'

export interface DataIndex {
  db: Database
  company: Map<string, Company>
  product: Map<string, Product>
  event: Map<string, IndustryEvent>
  relationship: Map<string, Relationship>
  daily: Map<string, DailyBrief>
  industry: Map<string, Industry>
  group: Map<string, IndustryGroup>
  productCategory: Map<string, ProductCategory>
  eventsByCompany: Map<string, IndustryEvent[]>
  eventsByProduct: Map<string, IndustryEvent[]>
  productsByCompany: Map<string, Product[]>
  relationshipsByCompany: Map<string, Relationship[]>
  dailyByEvent: Map<string, string[]>
  /** product category ids offered by each company (for "technology" filtering) */
  techByCompany: Map<string, Set<string>>
  /** marker colour of a company = (muted) colour of its first industry's group */
  companyColor: (c: Company) => string
  /** muted display colour of an industry group */
  groupColor: (groupId: string) => string
  /** industry-chain dimension (see lib/chain.ts) */
  chain: ChainIndex
}

type State = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; data: DataIndex }

const Ctx = createContext<State>({ status: 'loading' })

const push = <K, V>(m: Map<K, V[]>, k: K, v: V) => {
  const arr = m.get(k)
  if (arr) arr.push(v)
  else m.set(k, [v])
}

export function buildIndex(db: Database): DataIndex {
  const company = new Map(db.companies.map((c) => [c.id, c]))
  const product = new Map(db.products.map((p) => [p.id, p]))
  const event = new Map(db.events.map((e) => [e.id, e]))
  const relationship = new Map(db.relationships.map((r) => [r.id, r]))
  const daily = new Map(db.daily.map((d) => [d.date, d]))
  const industry = new Map(db.categories.industries.map((i) => [i.id, i]))
  const group = new Map(db.categories.industry_groups.map((g) => [g.id, g]))
  const productCategory = new Map(db.categories.product_categories.map((c) => [c.id, c]))

  const eventsByCompany = new Map<string, IndustryEvent[]>()
  const eventsByProduct = new Map<string, IndustryEvent[]>()
  for (const e of db.events) {
    for (const c of e.company_ids) push(eventsByCompany, c, e)
    for (const p of e.product_ids ?? []) push(eventsByProduct, p, e)
  }
  const productsByCompany = new Map<string, Product[]>()
  const techByCompany = new Map<string, Set<string>>()
  for (const p of db.products) {
    push(productsByCompany, p.company_id, p)
    const s = techByCompany.get(p.company_id) ?? new Set<string>()
    p.category_ids.forEach((c) => s.add(c))
    techByCompany.set(p.company_id, s)
  }
  const relationshipsByCompany = new Map<string, Relationship[]>()
  for (const r of db.relationships) {
    push(relationshipsByCompany, r.source_company_id, r)
    push(relationshipsByCompany, r.target_company_id, r)
  }
  const dailyByEvent = new Map<string, string[]>()
  for (const d of db.daily) for (const id of d.event_ids) push(dailyByEvent, id, d.date)

  const groupColor = (groupId: string) => {
    const g = group.get(groupId)
    return g ? mutedColor(g.color) : 'var(--fam-other)'
  }
  const companyColor = (c: Company) => {
    const ind = industry.get(c.industry_ids[0])
    return ind ? groupColor(ind.group_id) : 'var(--fam-other)'
  }

  return {
    db,
    company,
    product,
    event,
    relationship,
    daily,
    industry,
    group,
    productCategory,
    eventsByCompany,
    eventsByProduct,
    productsByCompany,
    relationshipsByCompany,
    dailyByEvent,
    techByCompany,
    companyColor,
    groupColor,
    chain: buildChainIndex(db),
  }
}

export function DataProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ status: 'loading' })
  useEffect(() => {
    let alive = true
    // Static, same-origin JSON produced at build time. No API, no credentials.
    fetch(`${import.meta.env.BASE_URL}generated/db.json`, { cache: 'no-cache', credentials: 'omit' })
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`)
        return r.json() as Promise<Database>
      })
      .then((db) => alive && setState({ status: 'ready', data: buildIndex(db) }))
      .catch((e: Error) => alive && setState({ status: 'error', message: e.message }))
    return () => {
      alive = false
    }
  }, [])
  const value = useMemo(() => state, [state])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useDataState() {
  return useContext(Ctx)
}

/** Use inside routes rendered only when data is ready (see <DataGate>). */
export function useData(): DataIndex {
  const s = useContext(Ctx)
  if (s.status !== 'ready') throw new Error('useData() called before data was ready')
  return s.data
}
