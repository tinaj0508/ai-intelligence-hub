import { useMemo } from 'react'
import Fuse from 'fuse.js'
import { useData, type DataIndex } from '../../lib/db'
import { countryName } from '../../lib/format'

export type SearchKind = 'company' | 'product' | 'event' | 'chain'
export interface SearchDoc {
  kind: SearchKind
  id: string
  title: string
  subtitle: string
  text: string
  keys: string
  date: string | null
  href: string
}

function buildDocs(idx: DataIndex): SearchDoc[] {
  const docs: SearchDoc[] = []
  const { chain } = idx
  const chainNames = (ids: Iterable<string>) =>
    [...ids].flatMap((id) => {
      const c = chain.category.get(id)
      const g = c && chain.group.get(c.group_id)
      return c ? [c.name_zh, c.name_en, g?.name_zh] : []
    })
  for (const g of chain.groups)
    docs.push({
      kind: 'chain',
      id: g.id,
      title: g.name_zh,
      subtitle: `產業鏈大分類 · ${g.name_en}`,
      text: g.description ?? '',
      keys: [g.name_en, ...(chain.catsByGroup.get(g.id) ?? []).map((c) => c.name_zh)].join(' '),
      date: null,
      href: `/industry-chain/${g.id}`,
    })
  for (const c of chain.categories) {
    const g = chain.group.get(c.group_id)!
    docs.push({
      kind: 'chain',
      id: c.id,
      title: c.name_zh === c.name_en ? c.name_zh : `${c.name_zh}（${c.name_en}）`,
      subtitle: `產業鏈細分類 · ${g.name_zh}`,
      text: c.description ?? '',
      keys: [c.name_en, c.id, g.name_zh].join(' '),
      date: null,
      href: `/industry-chain/${g.id}/${c.id}`,
    })
  }
  for (const c of idx.db.companies)
    docs.push({
      kind: 'company',
      id: c.id,
      title: c.name_zh ?? c.name_en,
      subtitle: [c.name_zh ? c.name_en : null, c.stock_code, countryName(c.headquarters.country_code)].filter(Boolean).join(' · '),
      text: [c.description, c.ai_positioning, ...(c.core_business ?? []), ...(c.representative_products ?? [])].filter(Boolean).join(' '),
      keys: [c.name_en, c.name_zh, c.stock_code, ...(c.aliases ?? []), ...c.industry_ids.map((i) => idx.industry.get(i)?.name_zh), ...chainNames(chain.catsByCompany.get(c.id) ?? [])].filter(Boolean).join(' '),
      date: c.updated_at,
      href: `/companies/${c.id}`,
    })
  for (const p of idx.db.products) {
    const co = idx.company.get(p.company_id)
    docs.push({
      kind: 'product',
      id: p.id,
      title: p.name,
      subtitle: co ? (co.name_zh ?? co.name_en) : '',
      text: [p.description, ...(p.features ?? []), ...(p.use_cases ?? [])].filter(Boolean).join(' '),
      keys: [p.name, ...(p.aliases ?? []), ...p.category_ids.map((c) => idx.productCategory.get(c)?.name_zh), ...chainNames(p.chain_category_ids ?? []), co?.name_en, co?.name_zh].filter(Boolean).join(' '),
      date: p.launch_date ?? null,
      href: `/products/${p.id}`,
    })
  }
  for (const e of idx.db.events)
    docs.push({
      kind: 'event',
      id: e.id,
      title: e.title,
      subtitle: e.company_ids.map((id) => idx.company.get(id)).map((c) => c?.name_zh ?? c?.name_en).filter(Boolean).join('、'),
      text: e.summary,
      keys: [...(e.tags ?? []), ...e.company_ids.map((id) => idx.company.get(id)?.name_en)].filter(Boolean).join(' '),
      date: e.event_date ?? e.published_date,
      href: `/events/${e.id}`,
    })
  return docs
}

/** Client-side full-text search (no server). */
export function useSearchIndex() {
  const idx = useData()
  return useMemo(() => {
    const docs = buildDocs(idx)
    const fuse = new Fuse(docs, {
      keys: [
        { name: 'title', weight: 3 },
        { name: 'keys', weight: 2 },
        { name: 'subtitle', weight: 1.2 },
        { name: 'text', weight: 0.8 },
      ],
      threshold: 0.34,
      ignoreLocation: true,
      minMatchCharLength: 1,
      includeScore: true,
    })
    return { docs, search: (q: string, limit = 50) => (q.trim() ? fuse.search(q.trim(), { limit }).map((r) => r.item) : []) }
  }, [idx])
}

export const KIND_LABEL: Record<SearchKind, string> = { chain: '產業鏈分類', company: '企業', product: 'AI 產品', event: '事件／新聞' }
