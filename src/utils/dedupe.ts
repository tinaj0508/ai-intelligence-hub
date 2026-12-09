// Pure helpers for duplicate detection. Shared by the ingest/validate scripts and unit tests.
import type { Company, IndustryEvent } from '../types/data'

/** Normalise a name/title for comparison: NFKC, lowercase, strip punctuation & whitespace, 臺→台. */
export function normalizeText(input: string): string {
  return input
    .normalize('NFKC')
    .toLowerCase()
    .replace(/臺/g, '台')
    .replace(/[\s\p{P}\p{S}]+/gu, '')
}

/** Strip common company suffixes so "Phison Electronics Corp." ~ "phison electronics". */
export function normalizeCompanyName(input: string): string {
  return normalizeText(
    input.replace(
      /\b(inc|corp|corporation|co|ltd|limited|llc|plc|gmbh|ag|sa|holdings?|group)\b\.?/gi,
      '',
    ),
  ).replace(/(股份有限公司|有限公司|公司|集團)$/u, '')
}

function bigrams(s: string): Map<string, number> {
  const m = new Map<string, number>()
  const chars = Array.from(s)
  if (chars.length === 1) m.set(chars[0], 1)
  for (let i = 0; i < chars.length - 1; i++) {
    const g = chars[i] + chars[i + 1]
    m.set(g, (m.get(g) ?? 0) + 1)
  }
  return m
}

/** Sørensen–Dice coefficient over character bigrams (works for CJK and latin text). 0..1 */
export function similarity(a: string, b: string): number {
  const na = normalizeText(a)
  const nb = normalizeText(b)
  if (!na || !nb) return 0
  if (na === nb) return 1
  const A = bigrams(na)
  const B = bigrams(nb)
  let overlap = 0
  let total = 0
  for (const [, v] of A) total += v
  for (const [, v] of B) total += v
  for (const [g, v] of A) overlap += Math.min(v, B.get(g) ?? 0)
  return total === 0 ? 0 : (2 * overlap) / total
}

/** Canonicalise a URL for equality checks (drop hash, utm params, trailing slash, www). */
export function canonicalUrl(url: string): string {
  try {
    const u = new URL(url)
    u.hash = ''
    for (const k of [...u.searchParams.keys()]) {
      if (/^(utm_|fbclid|gclid|ref$|mc_)/i.test(k)) u.searchParams.delete(k)
    }
    const host = u.hostname.replace(/^www\./, '')
    const path = u.pathname.replace(/\/+$/, '')
    const qs = u.searchParams.toString()
    return `${host}${path}${qs ? `?${qs}` : ''}`.toLowerCase()
  } catch {
    return url.trim().toLowerCase()
  }
}

function dayDiff(a: string | null | undefined, b: string | null | undefined): number {
  if (!a || !b) return Number.POSITIVE_INFINITY
  return Math.abs(Date.parse(a) - Date.parse(b)) / 86_400_000
}

export interface DuplicateHit {
  existing_id: string
  reason: string
  score: number
}

/**
 * Find events that likely describe the same real-world event as `candidate`.
 * Signals: shared source URL (strong) or similar title + overlapping companies + close dates.
 */
export function findDuplicateEvents(
  candidate: IndustryEvent,
  existing: IndustryEvent[],
  opts: { titleThreshold?: number; maxDays?: number } = {},
): DuplicateHit[] {
  const titleThreshold = opts.titleThreshold ?? 0.55
  const maxDays = opts.maxDays ?? 10
  const candUrls = new Set(candidate.sources.map((s) => canonicalUrl(s.url)))
  const hits: DuplicateHit[] = []
  for (const e of existing) {
    if (e.id === candidate.id) continue
    const sharedUrl = e.sources.find((s) => candUrls.has(canonicalUrl(s.url)))
    if (sharedUrl) {
      hits.push({ existing_id: e.id, reason: `相同來源 URL：${sharedUrl.url}`, score: 1 })
      continue
    }
    const overlap = e.company_ids.filter((c) => candidate.company_ids.includes(c)).length
    if (overlap === 0) continue
    const d = Math.min(
      dayDiff(candidate.event_date ?? candidate.published_date, e.event_date ?? e.published_date),
      dayDiff(candidate.published_date, e.published_date),
    )
    if (d > maxDays) continue
    const sim = similarity(candidate.title, e.title)
    const sameType = candidate.event_type === e.event_type
    const score = sim + (sameType ? 0.1 : 0)
    if (score >= titleThreshold) {
      hits.push({
        existing_id: e.id,
        reason: `標題相似度 ${sim.toFixed(2)}、共同公司 ${overlap} 家、日期相差 ${Math.round(d)} 天${sameType ? '、事件類型相同' : ''}`,
        score,
      })
    }
  }
  return hits.sort((a, b) => b.score - a.score)
}

/** All the names a company may be referred to by (normalised). */
export function companyNameKeys(c: Pick<Company, 'name_en' | 'name_zh' | 'aliases' | 'stock_code'>): string[] {
  const keys = new Set<string>()
  for (const n of [c.name_en, c.name_zh, ...(c.aliases ?? [])]) {
    if (n) {
      const k = normalizeCompanyName(n)
      if (k.length >= 2) keys.add(k)
    }
  }
  if (c.stock_code) keys.add(`stock:${c.stock_code.trim()}`)
  return [...keys]
}

/** Return ids of existing companies that share any name/alias/stock code with the candidate. */
export function findCompanyNameCollisions(candidate: Company, existing: Company[]): { id: string; key: string }[] {
  const mine = new Set(companyNameKeys(candidate))
  const out: { id: string; key: string }[] = []
  for (const c of existing) {
    if (c.id === candidate.id) continue
    for (const k of companyNameKeys(c)) {
      if (mine.has(k)) {
        out.push({ id: c.id, key: k })
        break
      }
    }
  }
  return out
}
