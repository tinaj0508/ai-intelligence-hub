import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Search, X } from 'lucide-react'
import { useData } from '../lib/db'
import { companyDisplayName } from '../lib/format'
import { DEPLOYMENT_LABEL, LIFECYCLE_LABEL, MODEL_ORIGIN_LABEL } from '../lib/labels'
import { matchProductQuery } from '../lib/filters'
import { isNotApplicable } from '../lib/product'
import { EmptyState, FilterChip, PageHeader } from '../components/ui'
import type { Product } from '../types/data'

export function ProductsPage() {
  const idx = useData()
  const [params, setParams] = useSearchParams()
  const cat = params.get('category') ?? ''
  const q = params.get('q') ?? ''
  const used = useMemo(() => {
    const m = new Map<string, number>()
    for (const p of idx.db.products) for (const c of p.category_ids) m.set(c, (m.get(c) ?? 0) + 1)
    return m
  }, [idx])
  const list = idx.db.products.filter((p) => (!cat || p.category_ids.includes(cat)) && matchProductQuery(p, idx, q))

  const setParam = (key: 'category' | 'q', value: string) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
  }

  return (
    <div className="space-y-5">
      <PageHeader title="AI 產品圖鑑">
        共 <span className="num">{idx.db.products.length}</span> 項產品 · 未公開資訊會明確標示，不做推測
      </PageHeader>

      <div className="relative max-w-md">
        <label htmlFor="pq" className="sr-only">
          搜尋產品
        </label>
        <Search size={14} className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-faint" aria-hidden />
        <input
          id="pq"
          type="search"
          className="field h-9 w-full text-sm"
          style={{ paddingLeft: 30 }}
          placeholder="產品、公司、功能或技術關鍵字（例：GenBI 地端）"
          value={q}
          onChange={(e) => setParam('q', e.target.value)}
        />
      </div>

      <div className="flex flex-wrap gap-1.5" role="group" aria-label="產品分類">
        <FilterChip active={!cat} onClick={() => setParam('category', '')}>
          全部
        </FilterChip>
        {idx.db.categories.product_categories
          .filter((c) => used.has(c.id))
          .map((c) => (
            <FilterChip key={c.id} active={cat === c.id} onClick={() => setParam('category', c.id)}>
              {c.name_zh} <span className="num text-faint">{used.get(c.id)}</span>
            </FilterChip>
          ))}
      </div>

      {(q || cat) && (
        <p className="flex flex-wrap items-center gap-x-3 text-sm text-muted" aria-live="polite">
          符合 <span className="num text-ink">{list.length}</span> 項
          <button type="button" onClick={() => setParams({}, { replace: true })} className="inline-flex items-center gap-1 text-xs text-accent hover:underline">
            <X size={12} aria-hidden /> 清除條件
          </button>
        </p>
      )}

      {idx.db.products.length === 0 ? (
        <EmptyState title="尚未收錄 AI 產品" />
      ) : (
        list.length === 0 && <EmptyState title="沒有符合條件的產品" />
      )}

      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {list.map((p) => (
          <ProductCard key={p.id} p={p} />
        ))}
      </ul>
    </div>
  )
}

function ProductCard({ p }: { p: Product }) {
  const idx = useData()
  const co = idx.company.get(p.company_id)
  const chain = (p.chain_category_ids ?? []).map((c) => idx.chain.category.get(c)?.name_zh).filter(Boolean)
  const lifecycle = p.lifecycle && p.lifecycle !== 'undisclosed' ? LIFECYCLE_LABEL[p.lifecycle] : null
  const deployment = (p.deployment ?? []).filter((d) => d !== 'undisclosed')
  // Model source only where it applies: hide when marked 不適用 or simply not recorded.
  const model =
    isNotApplicable(p, 'model_origin') || !p.model_origin ? null : p.model_origin === 'undisclosed' ? '模型來源未公開' : MODEL_ORIGIN_LABEL[p.model_origin]
  const meta = [deployment.map((d) => DEPLOYMENT_LABEL[d]).join('／'), model].filter(Boolean)

  return (
    <li className="group relative flex flex-col rounded-md border border-line bg-surface p-4 hover:border-faint">
      <div className="flex items-baseline justify-between gap-2">
        <p className="min-w-0 truncate text-xs text-faint">{co ? companyDisplayName(co) : ''}</p>
        {lifecycle && <span className={`shrink-0 text-[11px] ${p.lifecycle === 'discontinued' ? 'text-faint' : 'text-muted'}`}>{lifecycle}</span>}
      </div>
      <h2 className="font-semibold">
        <Link to={`/products/${p.id}`} className="after:absolute after:inset-0 group-hover:text-accent">
          {p.name}
        </Link>
      </h2>
      <p className="mt-1 text-xs text-muted">{p.category_ids.map((c) => idx.productCategory.get(c)?.name_zh ?? c).join('／')}</p>
      {chain.length > 0 && <p className="mt-0.5 text-xs text-faint">產業鏈：{chain.join('、')}</p>}
      <p className="mt-2 line-clamp-4 flex-1 text-sm leading-relaxed text-ink/80">{p.description ?? '尚無產品說明。'}</p>
      {meta.length > 0 && <p className="mt-3 border-t border-line-soft pt-2 text-xs text-faint">{meta.join(' · ')}</p>}
    </li>
  )
}
