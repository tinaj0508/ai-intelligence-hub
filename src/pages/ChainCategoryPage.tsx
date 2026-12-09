import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { Search, X } from 'lucide-react'
import { useData } from '../lib/db'
import { companiesInScope, eventsInScope, groupNo, productsInScope, scopeCats } from '../lib/chain'
import {
  CHAIN_FILTER_KEYS,
  EMPTY_CHAIN_FILTERS,
  matchChainCompany,
  matchChainEvent,
  matchChainProduct,
  type ChainFilters,
  type Region,
} from '../lib/filters'
import { companyDisplayName, countryName, fmtDate, hqLabel } from '../lib/format'
import { COMPANY_TYPE_LABEL, DEPLOYMENT_LABEL } from '../lib/labels'
import type { Company, CompanyType, Deployment } from '../types/data'
import { EmptyState, EventTypeBadge, FilterChip } from '../components/ui'
import { CompanyPreview } from '../components/CompanyPreview'
import { NotFound } from './NotFound'

type Tab = 'companies' | 'products' | 'events'
const TABS: [Tab, string][] = [
  ['companies', '相關企業'],
  ['products', '相關產品'],
  ['events', '產業動態'],
]
const REGIONS: [Region, string][] = [
  ['', '全球'],
  ['tw', '台灣'],
  ['overseas', '海外'],
]
const selectCls = 'field h-8 text-sm'

export function ChainCategoryPage() {
  const { groupId = '', categoryId } = useParams()
  const idx = useData()
  const { chain } = idx
  const { search } = useLocation()
  const [params, setParams] = useSearchParams()
  const [previewId, setPreviewId] = useState<string | null>(null)
  const closePreview = useCallback(() => setPreviewId(null), [])

  const group = chain.group.get(groupId)
  const category = categoryId ? chain.category.get(categoryId) : undefined
  const cats = useMemo(() => scopeCats(chain, groupId, categoryId), [chain, groupId, categoryId])

  // filters live in the URL → kept on back/forward and when switching sub-category
  const f: ChainFilters = {
    ...EMPTY_CHAIN_FILTERS,
    ...Object.fromEntries(CHAIN_FILTER_KEYS.map((k) => [k, params.get(k) ?? ''])),
  } as ChainFilters
  const tab = (TABS.some(([t]) => t === params.get('tab')) ? params.get('tab') : 'companies') as Tab
  const update = (next: Partial<ChainFilters> & { tab?: Tab }) => {
    const p = new URLSearchParams(params)
    for (const [k, v] of Object.entries(next)) v ? p.set(k, v) : p.delete(k)
    if (next.tab === 'companies') p.delete('tab')
    setParams(p, { replace: true })
  }

  const scoped = useMemo(() => {
    const companyIds = companiesInScope(chain, cats)
    const productIds = productsInScope(chain, cats)
    return {
      companies: [...companyIds].map((id) => idx.company.get(id)).filter((c): c is Company => !!c),
      products: [...productIds].map((id) => idx.product.get(id)!).filter(Boolean),
      events: eventsInScope(idx.db, chain, cats),
      productIds,
    }
  }, [idx, chain, cats])

  if (!group || (categoryId && !category)) return <NotFound what="產業鏈分類" />

  const direct = (c: Company) => cats.some((id) => chain.directCompaniesByCat.get(id)?.has(c.id))
  const companies = scoped.companies
    .filter((c) => matchChainCompany(c, f))
    .sort(
      (a, b) =>
        Number(direct(b)) - Number(direct(a)) ||
        (idx.eventsByCompany.get(b.id)?.length ?? 0) - (idx.eventsByCompany.get(a.id)?.length ?? 0) ||
        companyDisplayName(a).localeCompare(companyDisplayName(b), 'zh-Hant'),
    )
  const products = scoped.products
    .filter((p) => matchChainProduct(p, idx.company.get(p.company_id), f))
    .sort((a, b) => a.name.localeCompare(b.name))
  const events = scoped.events.filter((s) => matchChainEvent(s.event, idx.company, f))
  const shownCount: Record<Tab, number> = { companies: companies.length, products: products.length, events: events.length }

  const countries = [...new Set(scoped.companies.map((c) => c.headquarters.country_code))].sort((a, b) =>
    a === 'TW' ? -1 : b === 'TW' ? 1 : countryName(a).localeCompare(countryName(b), 'zh-Hant'),
  )
  const types = [...new Set(scoped.companies.map((c) => c.company_type))]
  const deployments = [...new Set(scoped.products.flatMap((p) => p.deployment ?? []))]
  const filtered = CHAIN_FILTER_KEYS.some((k) => f[k])
  const subs = chain.catsByGroup.get(group.id) ?? []
  const groupHref = `/industry-chain/${group.id}`
  const title = category ?? group
  const previewCompany = previewId ? idx.company.get(previewId) : undefined

  const companyButton = (c: Company | undefined) =>
    c ? (
      <button
        key={c.id}
        type="button"
        onClick={() => setPreviewId(c.id)}
        aria-pressed={previewId === c.id}
        className="text-left hover:text-accent aria-pressed:text-accent"
      >
        {companyDisplayName(c)}
      </button>
    ) : null

  return (
    <div className="space-y-5 lg:pr-0">
      <nav className="text-xs text-muted" aria-label="麵包屑">
        <Link to="/industry-chain" className="hover:text-ink">
          產業鏈地圖
        </Link>
        <span className="mx-1.5 text-faint">/</span>
        {category ? (
          <>
            <Link to={`${groupHref}${search}`} className="hover:text-ink">
              {groupNo(group)} {group.name_zh}
            </Link>
            <span className="mx-1.5 text-faint">/</span>
            <span className="text-ink">{category.name_zh}</span>
          </>
        ) : (
          <span className="text-ink">
            {groupNo(group)} {group.name_zh}
          </span>
        )}
      </nav>

      <header className="border-b border-line pb-4">
        <p className="kicker">
          <span className="num text-accent">{groupNo(group)}</span> · {category ? `${group.name_zh}｜細分類` : '產業鏈大分類'}
        </p>
        <h1 className="mt-1 text-2xl leading-tight font-semibold">
          {title.name_zh}
          {title.name_en !== title.name_zh && <span className="ml-3 text-base font-normal text-muted">{title.name_en}</span>}
        </h1>
        {title.description && <p className="mt-2 max-w-[72ch] text-sm leading-relaxed text-muted">{title.description}</p>}
        <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
          <Count label="企業">{scoped.companies.length}</Count>
          <Count label="產品">{scoped.products.length}</Count>
          <Count label="產業動態">{scoped.events.length}</Count>
        </dl>
      </header>

      {/* sub-category navigation (also the 細分類 filter); keeps the current filters */}
      <nav aria-label="細分類" className="flex flex-wrap gap-1.5">
        <SubLink to={`${groupHref}${search}`} active={!category}>
          全部
        </SubLink>
        {subs.map((s) => (
          <SubLink key={s.id} to={`${groupHref}/${s.id}${search}`} active={category?.id === s.id}>
            {s.name_zh} <span className="num text-faint">{chain.companiesByCat.get(s.id)?.size ?? 0}</span>
          </SubLink>
        ))}
      </nav>

      <div className="space-y-2 border-y border-line-soft py-3" role="group" aria-label="篩選">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-1" role="group" aria-label="地區">
            {REGIONS.map(([r, label]) => (
              <FilterChip key={r || 'all'} active={f.region === r} onClick={() => update({ region: r, country: '' })}>
                {label}
              </FilterChip>
            ))}
          </div>
          <label className="sr-only" htmlFor="cf-country">國家／地區</label>
          <select id="cf-country" className={selectCls} value={f.country} onChange={(e) => update({ country: e.target.value, region: '' })}>
            <option value="">全部國家／地區</option>
            {countries.map((c) => (
              <option key={c} value={c}>
                {countryName(c)}
              </option>
            ))}
          </select>
          <label className="sr-only" htmlFor="cf-type">企業類型</label>
          <select id="cf-type" className={selectCls} value={f.type} onChange={(e) => update({ type: e.target.value })}>
            <option value="">全部企業類型</option>
            {types.map((t) => (
              <option key={t} value={t}>
                {COMPANY_TYPE_LABEL[t as CompanyType]}
              </option>
            ))}
          </select>
          {tab === 'products' && (
            <>
              <label className="sr-only" htmlFor="cf-deploy">部署方式</label>
              <select id="cf-deploy" className={selectCls} value={f.deployment} onChange={(e) => update({ deployment: e.target.value })}>
                <option value="">全部部署方式</option>
                {deployments.map((d) => (
                  <option key={d} value={d}>
                    {DEPLOYMENT_LABEL[d]}
                  </option>
                ))}
              </select>
            </>
          )}
          <div className="relative min-w-[180px] flex-1 sm:max-w-xs">
            <label className="sr-only" htmlFor="cf-q">關鍵字</label>
            <Search size={14} className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-faint" aria-hidden />
            <input
              id="cf-q"
              type="search"
              className="field h-8 w-full text-sm"
              style={{ paddingLeft: 30 }}
              placeholder="關鍵字"
              value={f.q}
              onChange={(e) => update({ q: e.target.value })}
            />
          </div>
          {filtered && (
            <button
              type="button"
              onClick={() => update(EMPTY_CHAIN_FILTERS)}
              className="inline-flex h-8 items-center gap-1 rounded-md border border-line px-2 text-sm text-muted hover:text-ink"
            >
              <X size={14} aria-hidden /> 清除篩選
            </button>
          )}
        </div>
      </div>

      <div role="tablist" aria-label="內容" className="flex gap-5 border-b border-line text-sm">
        {TABS.map(([t, label]) => (
          <button
            key={t}
            type="button"
            role="tab"
            id={`tab-${t}`}
            aria-selected={tab === t}
            aria-controls="chain-panel"
            onClick={() => update({ tab: t, ...(t !== 'products' ? { deployment: '' } : {}) })}
            className={`-mb-px border-b-2 py-2 ${tab === t ? 'border-accent text-ink' : 'border-transparent text-muted hover:text-ink'}`}
          >
            {label} <span className="num text-xs text-faint">{shownCount[t]}</span>
          </button>
        ))}
      </div>

      <div id="chain-panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {tab === 'companies' &&
          (companies.length === 0 ? (
            <Empty filtered={filtered} what="企業" />
          ) : (
            <ul className="divide-y divide-line-soft">
              {companies.map((c) => {
                const rel = (idx.productsByCompany.get(c.id) ?? []).filter((p) => scoped.productIds.has(p.id))
                const subNames = [...(chain.catsByCompany.get(c.id) ?? [])]
                  .filter((id) => cats.includes(id))
                  .map((id) => chain.category.get(id)!.name_zh)
                return (
                  <li key={c.id} className="grid gap-1 py-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] md:gap-6">
                    <div className="min-w-0">
                      <div className="font-medium">
                        {companyButton(c)}
                        {c.name_zh && <span className="ml-2 text-xs font-normal text-faint">{c.name_en}</span>}
                      </div>
                      <div className="mt-0.5 text-xs text-muted">
                        {hqLabel(c, countryName)}
                        {!category && subNames.length > 0 && <span className="text-faint"> · {subNames.join('、')}</span>}
                        {!direct(c) && <span className="text-faint"> · 依旗下產品歸類</span>}
                      </div>
                    </div>
                    <div className="min-w-0 text-sm">
                      <p className="line-clamp-2 text-ink/80">
                        {c.ai_positioning ?? c.description ?? c.industry_ids.map((i) => idx.industry.get(i)?.name_zh ?? i).join('／')}
                      </p>
                      {rel.length > 0 && (
                        <p className="mt-1 text-xs text-faint">
                          相關產品：
                          {rel.map((p, i) => (
                            <span key={p.id}>
                              {i > 0 && '、'}
                              <Link to={`/products/${p.id}`} className="text-muted hover:text-accent">
                                {p.name}
                              </Link>
                            </span>
                          ))}
                        </p>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          ))}

        {tab === 'products' &&
          (products.length === 0 ? (
            <Empty filtered={filtered} what="產品" />
          ) : (
            <ul className="divide-y divide-line-soft">
              {products.map((p) => {
                const co = idx.company.get(p.company_id)
                const chainNames = (p.chain_category_ids ?? []).map((id) => chain.category.get(id)?.name_zh).filter(Boolean)
                const techNames = p.category_ids.map((id) => idx.productCategory.get(id)?.name_zh ?? id)
                return (
                  <li key={p.id} className="grid gap-1 py-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] md:gap-6">
                    <div className="min-w-0">
                      <Link to={`/products/${p.id}`} className="font-medium hover:text-accent">
                        {p.name}
                      </Link>
                      <div className="mt-0.5 text-xs text-muted">
                        {companyButton(co)}
                      </div>
                    </div>
                    <div className="min-w-0 text-sm">
                      <p className="line-clamp-2 text-ink/80">{p.description ?? (p.features?.length ? p.features.join('、') : '尚無產品說明。')}</p>
                      <p className="mt-1 text-xs text-faint">
                        部署：{p.deployment?.length ? p.deployment.map((d: Deployment) => DEPLOYMENT_LABEL[d]).join('／') : '未公開'}
                        {' · '}技術定位：{[...chainNames, ...techNames].join('／')}
                      </p>
                    </div>
                  </li>
                )
              })}
            </ul>
          ))}

        {tab === 'events' &&
          (events.length === 0 ? (
            <Empty filtered={filtered} what="產業動態" />
          ) : (
            <>
              <p className="mb-2 text-xs text-faint">
                「產品相關」依事件連結的產品分類判斷；「企業動態」為事件未連結已分類產品、依參與企業歸入，不代表該技術分類的直接事件。
              </p>
              <ul className="divide-y divide-line-soft">
                {events.map(({ event: e, basis }) => {
                  const d = e.event_date ?? e.published_date
                  const linked = (e.product_ids ?? []).filter((id) => scoped.productIds.has(id)).map((id) => idx.product.get(id)!)
                  return (
                    <li key={e.id} className="grid gap-1 py-3 sm:grid-cols-[88px_1fr] sm:gap-4">
                      <time className="num pt-0.5 text-xs text-muted" dateTime={d}>
                        {fmtDate(d)}
                      </time>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          <EventTypeBadge type={e.event_type} />
                          <span className={`text-xs ${basis === 'product' ? 'text-muted' : 'text-faint'}`}>
                            {basis === 'product' ? `產品相關：${linked.map((p) => p.name).join('、')}` : '企業動態'}
                          </span>
                        </div>
                        <Link to={`/events/${e.id}`} className="mt-0.5 block font-medium hover:text-accent">
                          {e.title}
                        </Link>
                        <p className="mt-0.5 line-clamp-2 text-sm text-muted">{e.summary}</p>
                        <p className="mt-1 flex flex-wrap gap-x-3 text-xs text-faint">
                          {e.company_ids.map((id) => companyButton(idx.company.get(id)))}
                        </p>
                      </div>
                    </li>
                  )
                })}
              </ul>
            </>
          ))}
      </div>

      {previewCompany && <CompanyPreview company={previewCompany} onClose={closePreview} placement="page" />}
    </div>
  )
}

function Count({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline gap-1.5">
      <dt className="text-xs text-faint">{label}</dt>
      <dd className="num text-ink">{children}</dd>
    </div>
  )
}

function SubLink({ to, active, children }: { to: string; active: boolean; children: ReactNode }) {
  return (
    <Link
      to={to}
      aria-current={active ? 'page' : undefined}
      className={`inline-flex h-7 items-center gap-1.5 rounded-sm border px-2.5 text-xs ${active ? 'border-accent/60 bg-accent-soft text-ink' : 'border-line text-muted hover:border-faint hover:text-ink'}`}
    >
      {children}
    </Link>
  )
}

function Empty({ filtered, what }: { filtered: boolean; what: string }) {
  return filtered ? (
    <EmptyState title={`沒有符合篩選條件的${what}`}>請調整或清除篩選條件。</EmptyState>
  ) : (
    <EmptyState title={`此分類尚無已標記的${what}`}>
      產業鏈分類由研究流程逐步補充；尚未標記的企業與產品列於
      <Link to="/industry-chain" className="link mx-1">
        產業鏈地圖
      </Link>
      頁底的「待分類」。
    </EmptyState>
  )
}
