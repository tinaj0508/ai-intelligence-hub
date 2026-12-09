import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useData } from '../lib/db'
import { companyDisplayName } from '../lib/format'
import { DEPLOYMENT_LABEL, MODEL_ORIGIN_LABEL } from '../lib/labels'
import { EmptyState, FilterChip, PageHeader } from '../components/ui'

export function ProductsPage() {
  const idx = useData()
  const [params, setParams] = useSearchParams()
  const cat = params.get('category') ?? ''
  const used = useMemo(() => {
    const m = new Map<string, number>()
    for (const p of idx.db.products) for (const c of p.category_ids) m.set(c, (m.get(c) ?? 0) + 1)
    return m
  }, [idx])
  const list = idx.db.products.filter((p) => !cat || p.category_ids.includes(cat))

  return (
    <div className="space-y-5">
      <PageHeader title="AI 產品圖鑑">
        共 <span className="num">{idx.db.products.length}</span> 項產品 · 未公開資訊會明確標示，不做推測
      </PageHeader>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="產品分類">
        <FilterChip active={!cat} onClick={() => setParams({}, { replace: true })}>
          全部
        </FilterChip>
        {idx.db.categories.product_categories
          .filter((c) => used.has(c.id))
          .map((c) => (
            <FilterChip key={c.id} active={cat === c.id} onClick={() => setParams({ category: c.id }, { replace: true })}>
              {c.name_zh} <span className="num text-faint">{used.get(c.id)}</span>
            </FilterChip>
          ))}
      </div>
      {list.length === 0 && <EmptyState title="尚未收錄 AI 產品" />}
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {list.map((p) => {
          const co = idx.company.get(p.company_id)
          return (
            <li key={p.id} className="group relative flex flex-col rounded-md border border-line bg-surface p-4 hover:border-faint">
              <p className="text-xs text-faint">{co ? companyDisplayName(co) : ''}</p>
              <h2 className="font-semibold">
                <Link to={`/products/${p.id}`} className="after:absolute after:inset-0 group-hover:text-accent">
                  {p.name}
                </Link>
              </h2>
              <p className="mt-1 text-xs text-muted">{p.category_ids.map((c) => idx.productCategory.get(c)?.name_zh ?? c).join('／')}</p>
              <p className="mt-2 line-clamp-3 flex-1 text-sm text-ink/80">{p.description ?? '尚無產品說明。'}</p>
              <p className="mt-3 border-t border-line-soft pt-2 text-xs text-faint">
                {p.model_origin ? MODEL_ORIGIN_LABEL[p.model_origin] : '模型來源未公開'}
                {(p.deployment?.length ?? 0) > 0 && ` · ${p.deployment!.map((d) => DEPLOYMENT_LABEL[d]).join('／')}`}
              </p>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
