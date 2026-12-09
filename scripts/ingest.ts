#!/usr/bin/env tsx
/**
 * Batch import of research output into data/.
 *
 *   npm run ingest -- batch.json [more.json ...] [--dry-run] [--replace] [--allow-duplicate=<event-id>]
 *
 * Batch file format (every key optional):
 *   { "batch_id": "2026-12-09-daily", "note": "...",
 *     "companies": [...], "products": [...], "events": [...], "relationships": [...], "daily": [...] }
 *
 * Behaviour
 * - A record whose id (daily: date) already exists is an UPDATE, otherwise a CREATE.
 * - UPDATE default = shallow merge (fields present in the batch overwrite, others kept).
 *   --replace overwrites the whole record. created_at is always preserved.
 * - created_at / updated_at are filled automatically (Asia/Taipei date) when omitted.
 * - New companies whose name / alias / stock code matches an existing company are rejected.
 * - New events that look like an existing event (same source URL, or similar title +
 *   shared company + close date) are rejected unless --allow-duplicate=<new-event-id>.
 * - After writing, the whole repository is re-validated. On any error every file is
 *   restored to its previous state (atomic batch). --dry-run always restores.
 * - Successful imports are appended to data/changelog/YYYY-MM.jsonl.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync, unlinkSync, appendFileSync } from 'node:fs'
import { join, dirname, relative, resolve } from 'node:path'
import site from '../site.config.json' with { type: 'json' }
import type { Company, IndustryEvent } from '../src/types/data.ts'
import { findCompanyNameCollisions, findDuplicateEvents } from '../src/utils/dedupe.ts'
import { ROOT, expectedPath, loadRepo, printIssues, schemaErrors, validateRepo, type EntityKind } from './lib/repo.ts'

const argv = process.argv.slice(2)
const files = argv.filter((a) => !a.startsWith('--'))
const dryRun = argv.includes('--dry-run')
const replace = argv.includes('--replace')
const allowDup = new Set(argv.filter((a) => a.startsWith('--allow-duplicate=')).map((a) => a.split('=')[1]))
const DATA = join(ROOT, 'data')

if (files.length === 0) {
  console.error('用法：npm run ingest -- <batch.json> [--dry-run] [--replace] [--allow-duplicate=<event-id>]')
  process.exit(2)
}

const today = new Intl.DateTimeFormat('en-CA', { timeZone: site.timezone }).format(new Date())

type Rec = Record<string, unknown>
const BATCH_KEYS: [string, EntityKind][] = [
  ['companies', 'company'],
  ['products', 'product'],
  ['relationships', 'relationship'],
  ['events', 'event'],
  ['daily', 'daily'],
]

const repo = loadRepo(DATA)
const existingFile = new Map<string, string>() // `${kind}:${key}` -> abs path
const existingRec = new Map<string, Rec>()
const keyOf = (kind: EntityKind, r: Rec) => `${kind}:${String(kind === 'daily' ? r.date : r.id)}`
for (const [kind, list] of [
  ['company', repo.companies],
  ['product', repo.products],
  ['event', repo.events],
  ['relationship', repo.relationships],
  ['daily', repo.daily],
] as unknown as [EntityKind, { record: Rec; file: string }[]][]) {
  for (const { record, file } of list) {
    existingFile.set(keyOf(kind, record), join(ROOT, file))
    existingRec.set(keyOf(kind, record), record)
  }
}

interface Op {
  kind: EntityKind
  action: 'create' | 'update'
  key: string
  record: Rec
  target: string
  oldFile?: string
}
const ops: Op[] = []
const errors: string[] = []
const batchIds: string[] = []
const batchCompanies: Company[] = []
const batchEvents: IndustryEvent[] = []

for (const f of files) {
  const abs = resolve(f)
  let batch: Rec
  try {
    batch = JSON.parse(readFileSync(abs, 'utf8')) as Rec
  } catch (e) {
    console.error(`✖ 無法讀取 ${f}：${(e as Error).message}`)
    process.exit(1)
  }
  batchIds.push(String(batch.batch_id ?? relative(ROOT, abs)))
  for (const [key, kind] of BATCH_KEYS) {
    const list = (batch[key] ?? []) as Rec[]
    if (!Array.isArray(list)) {
      errors.push(`${f}: ${key} 必須是陣列`)
      continue
    }
    for (const incoming of list) {
      const k = keyOf(kind, incoming)
      const prev = existingRec.get(k)
      const action = prev ? 'update' : 'create'
      const merged: Rec = prev && !replace ? { ...prev, ...incoming } : { ...incoming }
      merged.created_at = (prev?.created_at as string) ?? (incoming.created_at as string) ?? today
      merged.updated_at = today
      const label = `${f} › ${key} › ${k}`
      for (const m of schemaErrors(kind, merged)) errors.push(`${label}: Schema ${m}`)
      if (merged.demo === true) errors.push(`${label}: 正式資料不得包含 demo: true`)
      if (ops.some((o) => o.key === k)) errors.push(`${label}: 同一批次中重複出現`)
      const target = join(DATA, expectedPath(kind, merged))
      const oldFile = existingFile.get(k)
      ops.push({ kind, action, key: k, record: merged, target, oldFile: oldFile && oldFile !== target ? oldFile : undefined })
      if (kind === 'company') batchCompanies.push(merged as unknown as Company)
      if (kind === 'event') batchEvents.push(merged as unknown as IndustryEvent)
    }
  }
}

// duplicate detection for CREATEs
const allCompanies = [...repo.companies.map((c) => c.record), ...batchCompanies]
const allEvents = [...repo.events.map((e) => e.record), ...batchEvents]
for (const op of ops.filter((o) => o.action === 'create')) {
  if (op.kind === 'company') {
    for (const hit of findCompanyNameCollisions(op.record as unknown as Company, allCompanies))
      errors.push(`${op.key}: 名稱／別名／股票代號與既有公司 ${hit.id} 相同（${hit.key}）。若為同一家公司，請使用既有 id 並以更新方式提交。`)
  }
  if (op.kind === 'event' && !allowDup.has(String(op.record.id))) {
    for (const hit of findDuplicateEvents(op.record as unknown as IndustryEvent, allEvents))
      errors.push(`${op.key}: 可能與事件 ${hit.existing_id} 重複（${hit.reason}）。若確定不同，加上 --allow-duplicate=${String(op.record.id)}；若為同一事件，請更新既有事件。`)
  }
}

console.log(`▸ 批次：${batchIds.join(', ')}`)
for (const op of ops) console.log(`  ${op.action === 'create' ? '＋ 新增' : '✎ 更新'} ${op.key} → ${relative(ROOT, op.target)}`)

if (errors.length) {
  for (const e of errors) console.error(`  ✖ ${e}`)
  console.error(`\n✖ ${errors.length} 個錯誤，未寫入任何檔案。`)
  process.exit(1)
}

// write with backup, validate, rollback on failure
const backups = new Map<string, string | null>()
const backup = (p: string) => {
  if (!backups.has(p)) backups.set(p, existsSync(p) ? readFileSync(p, 'utf8') : null)
}
for (const op of ops) {
  backup(op.target)
  mkdirSync(dirname(op.target), { recursive: true })
  writeFileSync(op.target, JSON.stringify(op.record, null, 2) + '\n')
  if (op.oldFile) {
    backup(op.oldFile)
    unlinkSync(op.oldFile)
  }
}

const restore = () => {
  for (const [p, content] of backups) {
    if (content === null) {
      if (existsSync(p)) unlinkSync(p)
    } else {
      mkdirSync(dirname(p), { recursive: true })
      writeFileSync(p, content)
    }
  }
}

const issues = validateRepo(loadRepo(DATA), { allowDemo: false, today, dailyMax: site.daily_brief_max_items })
const { errors: errCount } = printIssues(issues)
if (errCount > 0) {
  restore()
  console.error('\n✖ 匯入後的資料庫驗證失敗，已全部回復。')
  process.exit(1)
}
if (dryRun) {
  restore()
  console.log('\n✔ Dry run 通過（未寫入任何檔案）')
  process.exit(0)
}

const logDir = join(DATA, 'changelog')
mkdirSync(logDir, { recursive: true })
const ts = new Date().toISOString()
appendFileSync(
  join(logDir, `${today.slice(0, 7)}.jsonl`),
  ops.map((o) => JSON.stringify({ at: ts, batch: batchIds.join(','), action: o.action, entity: o.key, file: relative(ROOT, o.target) })).join('\n') + '\n',
)
const created = ops.filter((o) => o.action === 'create').length
console.log(`\n✔ 匯入完成：新增 ${created}、更新 ${ops.length - created}。請執行 npm run build 預覽，確認後提交 Git。`)
