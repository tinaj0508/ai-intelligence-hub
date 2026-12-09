import { describe, expect, it } from 'vitest'
import { cpSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { ROOT, loadRepo, validateRepo } from '../scripts/lib/repo'
import { buildChainIndex, companiesInScope, eventsInScope, productsInScope, scopeCats } from '../src/lib/chain'
import type { Categories, Database } from '../src/types/data'

const categories = JSON.parse(readFileSync(join(ROOT, 'data/categories.json'), 'utf8')) as Categories

function dbFrom(dir: string, cats: Categories = categories): Database {
  const repo = loadRepo(dir)
  return {
    manifest: {} as Database['manifest'],
    categories: cats,
    companies: repo.companies.map((x) => x.record),
    products: repo.products.map((x) => x.record),
    events: repo.events.map((x) => x.record),
    relationships: repo.relationships.map((x) => x.record),
    daily: repo.daily.map((x) => x.record),
  }
}
const copyDemo = () => {
  const dir = mkdtempSync(join(tmpdir(), 'aih-chain-'))
  cpSync(join(ROOT, 'data-demo'), dir, { recursive: true })
  return dir
}
const errorsOf = (dir: string, categoriesFile?: string) =>
  validateRepo(loadRepo(dir, categoriesFile), { allowDemo: true, today: '2026-12-31' })
    .filter((i) => i.level === 'error')
    .map((i) => i.message)
const edit = (file: string, fn: (o: Record<string, unknown>) => void) => {
  const o = JSON.parse(readFileSync(file, 'utf8'))
  fn(o)
  writeFileSync(file, JSON.stringify(o))
}

describe('industry chain taxonomy', () => {
  it('defines 8 groups with unique ids and valid parents', () => {
    const groups = categories.industry_chain_groups ?? []
    const cats = categories.industry_chain_categories ?? []
    expect(groups).toHaveLength(8)
    const all = [...groups, ...cats].map((x) => x.id)
    expect(new Set(all).size).toBe(all.length)
    for (const c of cats) expect(groups.some((g) => g.id === c.group_id)).toBe(true)
  })
})

describe('chain index (demo data)', () => {
  const db = dbFrom(join(ROOT, 'data-demo'))
  const chain = buildChainIndex(db)

  it('lets one company belong to several groups', () => {
    const cats = chain.catsByCompany.get('demo-cloudbay-telecom')!
    const groups = new Set([...cats].map((id) => chain.category.get(id)!.group_id))
    expect(groups.size).toBeGreaterThan(1)
  })

  it('counts a company once per group even with several sub-categories in it', () => {
    // harbor-server has ai-server + data-center-cooling + server-rack, all in ai-infrastructure
    const infra = scopeCats(chain, 'ai-infrastructure')
    const perSub = infra.reduce((n, id) => n + (chain.companiesByCat.get(id)?.size ?? 0), 0)
    const unique = companiesInScope(chain, infra).size
    expect(unique).toBeLessThan(perSub)
    expect([...companiesInScope(chain, infra)].filter((id) => id === 'demo-harbor-server')).toHaveLength(1)
  })

  it('places a company in a sub-category through its product, not the reverse', () => {
    // orchid-robotics is not tagged vision-ai itself, but its product is
    expect(chain.directCompaniesByCat.get('vision-ai')?.has('demo-orchid-robotics')).toBeFalsy()
    expect(chain.companiesByCat.get('vision-ai')?.has('demo-orchid-robotics')).toBe(true)
    // jade-storage is tagged model-deployment, but its product is not → product not listed there
    expect(productsInScope(chain, ['model-deployment']).has('demo-jade-memx')).toBe(false)
  })

  it('lists untagged records as unclassified', () => {
    expect(chain.unclassifiedCompanies.map((c) => c.id).sort()).toEqual(['demo-merlion-fintech', 'demo-pearl-health'])
    expect(chain.unclassifiedProducts.map((p) => p.id)).toEqual(['demo-redwood-r2'])
  })

  it('attributes events by tagged products first, otherwise by company', () => {
    const genbi = eventsInScope(db, chain, ['genbi'])
    const askdb = genbi.find((s) => s.event.product_ids?.includes('demo-lantern-askdb'))
    expect(askdb?.basis).toBe('product')
    // an event whose tagged product is in another sub-category is not attributed through the company
    for (const s of eventsInScope(db, chain, ['rag'])) if (s.basis === 'company') expect(s.event.product_ids ?? []).toHaveLength(0)
    const dates = genbi.map((s) => s.event.event_date ?? s.event.published_date)
    expect([...dates].sort().reverse()).toEqual(dates)
  })

  it('works when categories.json has no chain taxonomy at all', () => {
    const legacy = { industry_groups: categories.industry_groups, industries: categories.industries, product_categories: categories.product_categories }
    const c = buildChainIndex(dbFrom(join(ROOT, 'data-demo'), legacy))
    expect(c.groups).toEqual([])
    expect(c.unclassifiedCompanies).toHaveLength(db.companies.length)
  })
})

describe('chain validation & backward compatibility', () => {
  it('accepts records without chain_category_ids', () => {
    const dir = copyDemo()
    for (const kind of ['companies', 'products'])
      for (const f of readdirSync(join(dir, kind))) edit(join(dir, kind, f), (o) => delete o.chain_category_ids)
    expect(errorsOf(dir)).toEqual([])
  })

  it('accepts a categories.json without the chain arrays', () => {
    const dir = copyDemo()
    for (const kind of ['companies', 'products'])
      for (const f of readdirSync(join(dir, kind))) edit(join(dir, kind, f), (o) => delete o.chain_category_ids)
    const cf = join(dir, 'categories.json')
    const { industry_chain_groups: _g, industry_chain_categories: _c, ...legacy } = categories
    writeFileSync(cf, JSON.stringify(legacy))
    expect(errorsOf(dir, cf)).toEqual([])
  })

  it('rejects unknown ids, group ids used as sub-categories and bad taxonomy', () => {
    const dir = copyDemo()
    edit(join(dir, 'companies/demo-harbor-server.json'), (o) => ((o.chain_category_ids as string[]).push('no-such-chain')))
    edit(join(dir, 'products/demo-jade-memx.json'), (o) => ((o.chain_category_ids as string[]).push('ai-infrastructure')))
    const cf = join(dir, 'categories.json')
    const cats = structuredClone(categories)
    cats.industry_chain_categories!.push({ ...cats.industry_chain_categories![0] })
    cats.industry_chain_categories!.push({ id: 'orphan', group_id: 'no-group', name_zh: 'x', name_en: 'x', sort_order: 1 })
    writeFileSync(cf, JSON.stringify(cats))
    const errs = errorsOf(dir, cf)
    expect(errs.some((m) => m.includes('no-such-chain'))).toBe(true)
    expect(errs.some((m) => m.includes('只能填細分類'))).toBe(true)
    expect(errs.some((m) => m.includes('重複'))).toBe(true)
    expect(errs.some((m) => m.includes('no-group'))).toBe(true)
  })
})
