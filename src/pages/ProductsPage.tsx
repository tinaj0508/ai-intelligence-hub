import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useData } from '../lib/db'
import { companyDisplayName } from '../lib/format'
import { DEPLOYMENT_LABEL, MODEL_ORIGIN_LABEL } from '../lib/labels'
import { EmptyState } from '../components/ui'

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
    <div className="space-y-4">
      <header>
        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">AI 產品圖鑑</h1>
        <p className="text-sm text-muted">共 {idx.db.products.length} 項產品 · 未公開資訊會明確標示，不做推測</p>
      </header>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="產品分類">
        <button type="button" onClick={() => setParams({}, { replace: true })} aria-pressed={!cat} className={`rounded-lg px-2.5 py-1 text-sm ${!cat ? 'bg-accent-soft text-accent ring-1 ring-accent/40' : 'text-muted ring-1 ring-line hover:text-ink'}`}>
          全部
        </button>
        {idx.db.categories.product_categories
          .filter((c) => used.has(c.id))
          .map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setParams({ category: c.id }, { replace: true })}
              aria-pressed={cat === c.id}
              className={`rounded-lg px-2.5 py-1 text-sm ${cat === c.id ? 'bg-accent-soft text-accent ring-1 ring-accent/40' : 'text-muted ring-1 ring-line hover:text-ink'}`}
            >
              {c.name_zh} <span className="text-faint">{used.get(c.id)}</span>
            </button>
          ))}
      </div>
      {list.length === 0 && <EmptyState title="尚未收錄 AI 產品" />}
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {list.map((p) => {
          const co = idx.company.get(p.company_id)
          return (
            <li key={p.id} className="group relative flex flex-col rounded-xl border border-line bg-surface p-4 hover:border-accent/60">
              <p className="text-xs text-faint">{co ? companyDisplayName(co) : ''}</p>
              <h2 className="font-semibold">
                <Link to={`/products/${p.id}`} className="after:absolute after:inset-0 group-hover:text-accent">
                  {p.name}
                </Link>
              </h2>
              <div className="mt-1.5 flex flex-wrap gap-1">
                {p.category_ids.map((c) => (
                  <span key={c} className="rounded bg-surface-2 px-1.5 py-0.5 text-[11px] text-muted">
                    {idx.productCategory.get(c)?.name_zh ?? c}
                  </span>
                ))}
              </div>
              <p className="mt-2 line-clamp-3 flex-1 text-sm text-ink/80">{p.description ?? '尚無產品說明。'}</p>
              <p className="mt-3 border-t border-line pt-2 text-xs text-faint">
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
