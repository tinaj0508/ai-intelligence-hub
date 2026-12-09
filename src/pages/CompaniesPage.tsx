import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { LayoutGrid, List as ListIcon } from 'lucide-react'
import { useData } from '../lib/db'
import { filterCompanies, type CompanyFilters } from '../lib/filters'
import { COMPANY_TYPE_LABEL } from '../lib/labels'
import { companyDisplayName, countryName, fmtDate } from '../lib/format'
import { FilterBar } from '../components/FilterBar'
import { EmptyState, PageHeader } from '../components/ui'
import type { Company } from '../types/data'

type Sort = 'name' | 'events' | 'updated'

export function CompaniesPage() {
  const idx = useData()
  const [params, setParams] = useSearchParams()
  const filters: CompanyFilters = {
    industry: params.get('industry') ?? '',
    country: params.get('country') ?? '',
    tech: params.get('tech') ?? '',
    type: params.get('type') ?? '',
  }
  const setFilters = (f: CompanyFilters) => {
    const p = new URLSearchParams()
    for (const [k, v] of Object.entries(f)) if (v) p.set(k, v)
    if (params.get('view')) p.set('view', params.get('view')!)
    setParams(p, { replace: true })
  }
  const view = params.get('view') === 'list' ? 'list' : 'grid'
  const setView = (v: 'grid' | 'list') => {
    const p = new URLSearchParams(params)
    if (v === 'grid') p.delete('view')
    else p.set('view', v)
    setParams(p, { replace: true })
  }
  const [sort, setSort] = useState<Sort>('name')
  const [q, setQ] = useState('')

  const list = useMemo(() => {
    const ql = q.trim().toLowerCase()
    const f = filterCompanies(idx.db.companies, filters, idx).filter(
      (c) => !ql || [c.name_en, c.name_zh, c.stock_code, ...(c.aliases ?? [])].some((s) => s?.toLowerCase().includes(ql)),
    )
    const ev = (c: Company) => idx.eventsByCompany.get(c.id)?.length ?? 0
    return f.sort((a, b) =>
      sort === 'events' ? ev(b) - ev(a) : sort === 'updated' ? b.updated_at.localeCompare(a.updated_at) : companyDisplayName(a).localeCompare(companyDisplayName(b), 'zh-Hant'),
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx, params, sort, q])

  return (
    <div className="space-y-5">
      <PageHeader
        title="企業知識庫"
        aside={
          <>
            <label className="sr-only" htmlFor="co-q">篩選名稱</label>
            <input id="co-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="名稱／股票代號" className="field w-40" />
            <label className="sr-only" htmlFor="co-sort">排序</label>
            <select id="co-sort" value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="field">
              <option value="name">依名稱</option>
              <option value="events">依事件數</option>
              <option value="updated">依更新日期</option>
            </select>
            <div className="flex border border-line" role="group" aria-label="檢視方式">
              <button type="button" onClick={() => setView('grid')} aria-pressed={view === 'grid'} className={`p-1.5 ${view === 'grid' ? 'bg-surface-3 text-ink' : 'text-muted'}`} aria-label="卡片檢視">
                <LayoutGrid size={15} />
              </button>
              <button type="button" onClick={() => setView('list')} aria-pressed={view === 'list'} className={`border-l border-line p-1.5 ${view === 'list' ? 'bg-surface-3 text-ink' : 'text-muted'}`} aria-label="清單檢視">
                <ListIcon size={15} />
              </button>
            </div>
          </>
        }
      >
        共 <span className="num">{idx.db.companies.length}</span> 家 · 顯示 <span className="num">{list.length}</span> 家
      </PageHeader>
      <FilterBar value={filters} onChange={setFilters} />

      {list.length === 0 && <EmptyState title="沒有符合條件的企業" />}
      {view === 'grid' ? (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {list.map((c) => (
            <li key={c.id}>
              <CompanyCard c={c} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="overflow-x-auto border-y border-line">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="text-left text-xs text-faint">
              <tr className="border-b border-line">
                <th className="px-4 py-2.5 font-medium">企業</th>
                <th className="px-3 py-2.5 font-medium">國家／地區</th>
                <th className="px-3 py-2.5 font-medium">產業</th>
                <th className="px-3 py-2.5 font-medium">代號</th>
                <th className="px-3 py-2.5 text-right font-medium">產品</th>
                <th className="px-3 py-2.5 text-right font-medium">事件</th>
                <th className="px-4 py-2.5 text-right font-medium">更新</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-soft">
              {list.map((c) => (
                <tr key={c.id} className="hover:bg-surface-2">
                  <td className="px-4 py-2.5">
                    <Link to={`/companies/${c.id}`} className="font-medium hover:text-accent">
                      {companyDisplayName(c)}
                    </Link>
                    {c.name_zh && <div className="text-xs text-faint">{c.name_en}</div>}
                  </td>
                  <td className="px-3 py-2.5 text-muted">{countryName(c.headquarters.country_code)}</td>
                  <td className="px-3 py-2.5 text-muted">{c.industry_ids.map((i) => idx.industry.get(i)?.name_zh).join('、')}</td>
                  <td className="px-3 py-2.5 num text-muted">{c.stock_code ?? '—'}</td>
                  <td className="px-3 py-2.5 text-right num">{idx.productsByCompany.get(c.id)?.length ?? 0}</td>
                  <td className="px-3 py-2.5 text-right num">{idx.eventsByCompany.get(c.id)?.length ?? 0}</td>
                  <td className="px-4 py-2.5 text-right num text-xs text-faint">{fmtDate(c.updated_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

export function CompanyCard({ c }: { c: Company }) {
  const idx = useData()
  const logo = c.logo
  return (
    <article className="group relative flex h-full flex-col rounded-md border border-line bg-surface p-4 transition-colors hover:border-faint">
      <div className="flex items-start gap-3">
        <div className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-sm border border-line bg-bg text-sm font-semibold" style={{ color: idx.companyColor(c) }}>
          {logo ? <img src={logo.url} alt={logo.alt} className="h-full w-full object-contain p-1" referrerPolicy="no-referrer" loading="lazy" /> : companyDisplayName(c).slice(0, 1)}
        </div>
        <div className="min-w-0">
          <h3 className="font-semibold leading-tight">
            <Link to={`/companies/${c.id}`} className="after:absolute after:inset-0 group-hover:text-accent">
              {companyDisplayName(c)}
            </Link>
          </h3>
          <p className="truncate text-xs text-faint">
            {c.name_zh ? c.name_en : ''}
            {c.stock_code ? `${c.name_zh ? ' · ' : ''}${c.stock_code}` : ''}
          </p>
        </div>
      </div>
      <p className="mt-2.5 text-xs text-muted">
        {[countryName(c.headquarters.country_code), COMPANY_TYPE_LABEL[c.company_type], ...c.industry_ids.map((i) => idx.industry.get(i)?.name_zh)].filter(Boolean).join(' · ')}
      </p>
      <p className="mt-2 line-clamp-3 flex-1 text-sm leading-relaxed text-ink/80">{c.description ?? '尚無公司簡介。'}</p>
      <div className="mt-3 flex gap-4 border-t border-line-soft pt-2.5 text-xs text-faint">
        <span>
          <b className="num text-ink">{idx.productsByCompany.get(c.id)?.length ?? 0}</b> AI 產品
        </span>
        <span>
          <b className="num text-ink">{idx.eventsByCompany.get(c.id)?.length ?? 0}</b> 事件
        </span>
        <span className="ml-auto">更新 {fmtDate(c.updated_at)}</span>
      </div>
    </article>
  )
}
