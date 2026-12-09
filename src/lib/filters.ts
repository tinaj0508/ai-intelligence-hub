import type { Company, Deployment, IndustryEvent, Product } from '../types/data'
import type { DataIndex } from './db'
import { productSearchText } from './product'

export interface CompanyFilters {
  industry: string // industry id or ''
  country: string // alpha-2 or ''
  tech: string // product category id or ''
  type: string // company_type or ''
}
export const EMPTY_FILTERS: CompanyFilters = { industry: '', country: '', tech: '', type: '' }

export function filterCompanies(list: Company[], f: CompanyFilters, idx: DataIndex): Company[] {
  return list.filter(
    (c) =>
      (!f.industry || c.industry_ids.includes(f.industry)) &&
      (!f.country || c.headquarters.country_code === f.country) &&
      (!f.type || c.company_type === f.type) &&
      (!f.tech || idx.techByCompany.get(c.id)?.has(f.tech) === true),
  )
}

export const hasFilters = (f: CompanyFilters) => Object.values(f).some(Boolean)

// ---------------------------------------------------------------- industry-chain pages

export type Region = '' | 'tw' | 'overseas'
export interface ChainFilters {
  region: Region
  country: string // alpha-2 or ''
  type: string // company_type or ''
  deployment: string // Deployment or '' (products tab)
  q: string // keyword
}
export const EMPTY_CHAIN_FILTERS: ChainFilters = { region: '', country: '', type: '', deployment: '', q: '' }
export const CHAIN_FILTER_KEYS = Object.keys(EMPTY_CHAIN_FILTERS) as (keyof ChainFilters)[]

const norm = (s: string) => s.toLowerCase().normalize('NFKC').replace(/臺/g, '台')
const hit = (q: string, parts: (string | null | undefined)[]) => !q || parts.some((p) => p && norm(p).includes(q))

export function matchChainCompany(c: Company, f: ChainFilters): boolean {
  const cc = c.headquarters.country_code
  if (f.region === 'tw' && cc !== 'TW') return false
  if (f.region === 'overseas' && cc === 'TW') return false
  if (f.country && cc !== f.country) return false
  if (f.type && c.company_type !== f.type) return false
  return hit(norm(f.q.trim()), [c.name_zh, c.name_en, c.stock_code, ...(c.aliases ?? []), c.description, c.ai_positioning])
}

export function matchChainProduct(p: Product, co: Company | undefined, f: ChainFilters): boolean {
  if (!co || !matchChainCompany(co, { ...f, q: '' })) return false
  if (f.deployment && !(p.deployment ?? []).includes(f.deployment as Deployment)) return false
  const q = norm(f.q.trim())
  return hit(q, [p.name, ...(p.aliases ?? []), productSearchText(p), co.name_zh, co.name_en])
}

export function matchChainEvent(e: IndustryEvent, companies: Map<string, Company>, f: ChainFilters): boolean {
  const cos = e.company_ids.map((id) => companies.get(id)).filter((c): c is Company => !!c)
  if ((f.region || f.country || f.type) && !cos.some((c) => matchChainCompany(c, { ...f, q: '' }))) return false
  const q = norm(f.q.trim())
  return hit(q, [e.title, e.summary, ...(e.tags ?? []), ...cos.flatMap((c) => [c.name_zh, c.name_en])])
}

// ---------------------------------------------------------------- product encyclopedia

/** Keyword match for the product list: name, company, categories, features and
 *  the explanation fields. Space-separated words must all match. */
export function matchProductQuery(p: Product, idx: DataIndex, q: string): boolean {
  const words = norm(q).split(/\s+/).filter(Boolean)
  if (!words.length) return true
  const co = idx.company.get(p.company_id)
  const hay = norm(
    [
      p.name,
      ...(p.aliases ?? []),
      co?.name_zh,
      co?.name_en,
      ...(co?.aliases ?? []),
      ...p.category_ids.map((c) => idx.productCategory.get(c)?.name_zh),
      ...(p.chain_category_ids ?? []).map((c) => idx.chain.category.get(c)?.name_zh),
      productSearchText(p),
    ]
      .filter(Boolean)
      .join(' '),
  )
  return words.every((w) => hay.includes(w))
}
