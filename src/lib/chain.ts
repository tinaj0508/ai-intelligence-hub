// Industry-chain dimension: an index over companies/products tagged with
// chain_category_ids. Pure functions (no React) so they can be unit-tested.
//
// Membership rules
//  • A product belongs to a sub-category only if the product itself lists it.
//  • A company belongs to a sub-category if it lists it itself, OR one of its
//    products lists it ("via product"). Company tags are never pushed down to products.
//  • Counts are always sizes of id sets → a company is counted once per scope
//    (sub-category, group or whole site) no matter how many tags it has.
//  • Records with no chain membership at all are 「待分類」.
import type { ChainCategory, ChainGroup, Company, Database, IndustryEvent, Product } from '../types/data'

export interface ChainIndex {
  groups: ChainGroup[]
  categories: ChainCategory[]
  group: Map<string, ChainGroup>
  category: Map<string, ChainCategory>
  catsByGroup: Map<string, ChainCategory[]>
  /** sub-category → companies (direct or via product) */
  companiesByCat: Map<string, Set<string>>
  /** sub-category → companies that list the sub-category themselves */
  directCompaniesByCat: Map<string, Set<string>>
  /** sub-category → products that list it */
  productsByCat: Map<string, Set<string>>
  /** company → sub-categories (direct or via product) */
  catsByCompany: Map<string, Set<string>>
  /** company → sub-categories the company lists itself */
  directCatsByCompany: Map<string, Set<string>>
  unclassifiedCompanies: Company[]
  unclassifiedProducts: Product[]
}

const add = (m: Map<string, Set<string>>, k: string, v: string) => {
  const s = m.get(k)
  if (s) s.add(v)
  else m.set(k, new Set([v]))
}

export function buildChainIndex(db: Database): ChainIndex {
  const groups = [...(db.categories.industry_chain_groups ?? [])].sort((a, b) => a.sort_order - b.sort_order)
  const groupOrder = new Map(groups.map((g, i) => [g.id, i]))
  const categories = [...(db.categories.industry_chain_categories ?? [])]
    .filter((c) => groupOrder.has(c.group_id))
    .sort((a, b) => groupOrder.get(a.group_id)! - groupOrder.get(b.group_id)! || a.sort_order - b.sort_order)
  const category = new Map(categories.map((c) => [c.id, c]))
  const catsByGroup = new Map<string, ChainCategory[]>(groups.map((g) => [g.id, []]))
  for (const c of categories) catsByGroup.get(c.group_id)!.push(c)

  const companiesByCat = new Map<string, Set<string>>()
  const directCompaniesByCat = new Map<string, Set<string>>()
  const productsByCat = new Map<string, Set<string>>()
  const catsByCompany = new Map<string, Set<string>>()
  const directCatsByCompany = new Map<string, Set<string>>()

  for (const c of db.companies)
    for (const id of c.chain_category_ids ?? []) {
      if (!category.has(id)) continue // unknown ids are rejected by validation; ignore defensively
      add(directCompaniesByCat, id, c.id)
      add(companiesByCat, id, c.id)
      add(directCatsByCompany, c.id, id)
      add(catsByCompany, c.id, id)
    }
  for (const p of db.products)
    for (const id of p.chain_category_ids ?? []) {
      if (!category.has(id)) continue
      add(productsByCat, id, p.id)
      add(companiesByCat, id, p.company_id)
      add(catsByCompany, p.company_id, id)
    }

  return {
    groups,
    categories,
    group: new Map(groups.map((g) => [g.id, g])),
    category,
    catsByGroup,
    companiesByCat,
    directCompaniesByCat,
    productsByCat,
    catsByCompany,
    directCatsByCompany,
    unclassifiedCompanies: db.companies.filter((c) => !catsByCompany.has(c.id)),
    unclassifiedProducts: db.products.filter((p) => !(p.chain_category_ids ?? []).some((id) => category.has(id))),
  }
}

/** Sub-category ids covered by a group (all of its sub-categories) or a single sub-category. */
export function scopeCats(chain: ChainIndex, groupId: string, catId?: string | null): string[] {
  if (catId) return chain.category.get(catId)?.group_id === groupId ? [catId] : []
  return (chain.catsByGroup.get(groupId) ?? []).map((c) => c.id)
}

const union = (m: Map<string, Set<string>>, keys: string[]) => {
  const out = new Set<string>()
  for (const k of keys) m.get(k)?.forEach((v) => out.add(v))
  return out
}

/** Unique company ids in scope (a company tagged with 3 sub-categories counts once). */
export const companiesInScope = (chain: ChainIndex, cats: string[]) => union(chain.companiesByCat, cats)
export const productsInScope = (chain: ChainIndex, cats: string[]) => union(chain.productsByCat, cats)

export type EventBasis = 'product' | 'company'
export interface ScopedEvent {
  event: IndustryEvent
  /** product = linked product is tagged in scope; company = participant company is in scope (no tagged product) */
  basis: EventBasis
}

/**
 * Events related to a scope, newest first.
 * If an event links products that carry chain tags, only those products decide.
 * Otherwise it is attributed through participating companies and labelled as
 * company-level news so it isn't mistaken for a direct event of the technology.
 */
export function eventsInScope(db: Database, chain: ChainIndex, cats: string[]): ScopedEvent[] {
  const products = productsInScope(chain, cats)
  const companies = companiesInScope(chain, cats)
  const productTagged = new Map(db.products.map((p) => [p.id, (p.chain_category_ids ?? []).some((id) => chain.category.has(id))]))
  const out: ScopedEvent[] = []
  for (const e of db.events) {
    const tagged = (e.product_ids ?? []).filter((id) => productTagged.get(id))
    if (tagged.length) {
      if (tagged.some((id) => products.has(id))) out.push({ event: e, basis: 'product' })
    } else if (e.company_ids.some((id) => companies.has(id))) out.push({ event: e, basis: 'company' })
  }
  const d = (e: IndustryEvent) => e.event_date ?? e.published_date
  return out.sort((a, b) => d(b.event).localeCompare(d(a.event)))
}

/** "01" style index label for a group. */
export const groupNo = (g: ChainGroup) => String(g.sort_order).padStart(2, '0')
