import type { ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import { useData } from '../lib/db'
import { COMPANY_TYPE_LABEL, RELATIONSHIP_LABEL, STATUS_LABEL } from '../lib/labels'
import { companyDisplayName, countryName, fmtAmount, fmtDate, hostOf, hqLabel } from '../lib/format'
import { AnalysisBlock, EmptyState, Field, SafeLink, SectionTitle, SourceList } from '../components/ui'
import { Timeline } from '../features/timeline/Timeline'
import { ChainTags } from '../components/ChainTags'
import { NotFound } from './NotFound'

// Reading order: identity → timeline (core) → products → relationships → background → analysis → sources
const SECTIONS = [
  ['timeline', 'AI 發展時間軸'],
  ['products', 'AI 產品'],
  ['relationships', '合作與投資'],
  ['background', '公司背景'],
  ['analysis', '發展路線分析'],
  ['sources', '資料來源'],
] as const

export function CompanyPage() {
  const { id = '' } = useParams()
  const idx = useData()
  const c = idx.company.get(id)
  if (!c) return <NotFound what="企業" />

  const events = idx.eventsByCompany.get(c.id) ?? []
  const products = idx.productsByCompany.get(c.id) ?? []
  const rels = idx.relationshipsByCompany.get(c.id) ?? []
  const hq = c.headquarters
  const place = hqLabel(c, countryName)
  const directChain = idx.chain.directCatsByCompany.get(c.id) ?? new Set<string>()
  const viaProducts = [...(idx.chain.catsByCompany.get(c.id) ?? [])].filter((cid) => !directChain.has(cid))
  const counts: Record<string, number> = { timeline: events.length, products: products.length, relationships: rels.length }

  return (
    <div className="mx-auto max-w-5xl">
      <nav className="mb-4 text-xs text-muted" aria-label="麵包屑">
        <Link to="/companies" className="hover:text-ink">
          企業知識庫
        </Link>
        <span className="mx-1.5 text-faint">/</span>
        <span className="text-ink">{companyDisplayName(c)}</span>
      </nav>

      {/* Compact identity header — no hero, no stat cards */}
      <header className="border-b border-line pb-4">
        <div className="flex items-start gap-3">
          <span className="mt-2.5 h-3 w-3 shrink-0 rounded-[2px]" style={{ background: idx.companyColor(c) }} aria-hidden />
          <div className="min-w-0">
            <h1 className="text-2xl leading-tight font-semibold">
              {companyDisplayName(c)}
              {c.name_zh && <span className="ml-3 text-base font-normal text-muted">{c.name_en}</span>}
            </h1>
            <dl className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
              <Meta label="總公司">{place}</Meta>
              <Meta label="產業">
                {c.industry_ids.map((i, n) => (
                  <span key={i}>
                    {n > 0 && '、'}
                    <Link to={`/companies?industry=${i}`} className="hover:text-accent">
                      {idx.industry.get(i)?.name_zh ?? i}
                    </Link>
                  </span>
                ))}
              </Meta>
              {c.stock_code && (
                <Meta label="股票代號">
                  <span className="num" title="僅作企業識別，非投資資訊">
                    {c.exchange ? `${c.exchange} ` : ''}
                    {c.stock_code}
                  </span>
                </Meta>
              )}
              {c.website && (
                <Meta label="官網">
                  <SafeLink href={c.website} className="link inline-flex items-center gap-0.5">
                    {hostOf(c.website)}
                    <ArrowUpRight size={12} aria-hidden />
                  </SafeLink>
                </Meta>
              )}
            </dl>
            <div className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1 border-t border-line-soft pt-2.5 text-sm" role="group" aria-label="產業鏈定位">
              <span className="kicker">產業鏈定位</span>
              {(directChain.size > 0 || viaProducts.length === 0) && <ChainTags ids={directChain} />}
              {viaProducts.length > 0 && (
                <span className="inline-flex flex-wrap items-baseline gap-x-1.5 text-xs">
                  <span className="text-faint">依旗下產品：</span>
                  <ChainTags ids={viaProducts} />
                </span>
              )}
            </div>
          </div>
        </div>
      </header>

      <nav aria-label="頁面章節" className="scrollbar-thin sticky top-14 z-20 -mx-4 mb-6 flex gap-5 overflow-x-auto border-b border-line bg-bg/95 px-4 text-sm backdrop-blur-sm sm:mx-0 sm:px-0">
        {SECTIONS.map(([sid, label]) => (
          <a
            key={sid}
            href={`#${sid}`}
            onClick={(e) => {
              e.preventDefault()
              document.getElementById(sid)?.scrollIntoView({ behavior: 'smooth' })
            }}
            className="shrink-0 border-b-2 border-transparent py-2 text-muted hover:border-line hover:text-ink"
          >
            {label}
            {counts[sid] != null && <span className="num ml-1 text-xs text-faint">{counts[sid]}</span>}
          </a>
        ))}
      </nav>

      <div className="space-y-12">
        <section aria-labelledby="timeline">
          <SectionTitle id="timeline" count={events.length}>
            AI 發展時間軸
          </SectionTitle>
          <Timeline companyId={c.id} events={events} />
        </section>

        <section aria-labelledby="products">
          <SectionTitle id="products" count={products.length}>
            AI 產品
          </SectionTitle>
          {products.length === 0 ? (
            <EmptyState title="尚未收錄 AI 產品" />
          ) : (
            <ul className="divide-y divide-line-soft border-y border-line-soft">
              {products.map((p) => (
                <li key={p.id} className="grid gap-1 py-3 sm:grid-cols-[220px_1fr] sm:gap-4">
                  <div>
                    <Link to={`/products/${p.id}`} className="font-medium hover:text-accent">
                      {p.name}
                    </Link>
                    <div className="text-xs text-faint">{p.category_ids.map((cid) => idx.productCategory.get(cid)?.name_zh ?? cid).join('／')}</div>
                  </div>
                  <p className="line-clamp-2 text-sm text-ink/80">{p.description ?? '尚無產品說明。'}</p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="relationships">
          <SectionTitle id="relationships" count={rels.length}>
            合作與投資
          </SectionTitle>
          {rels.length === 0 ? (
            <EmptyState title="尚未收錄企業關係" />
          ) : (
            <ul className="divide-y divide-line-soft border-y border-line-soft">
              {rels.map((r) => {
                const isSource = r.source_company_id === c.id
                const other = idx.company.get(isSource ? r.target_company_id : r.source_company_id)
                const lab = RELATIONSHIP_LABEL[r.relationship_type]
                const amount = fmtAmount(r.amount, r.currency)
                return (
                  <li key={r.id} className="grid gap-1 py-3 sm:grid-cols-[140px_1fr_auto] sm:items-baseline sm:gap-4">
                    <span className="text-xs font-medium text-accent">{isSource ? lab.asSource : lab.asTarget}</span>
                    <div className="min-w-0">
                      {other ? (
                        <Link to={`/companies/${other.id}`} className="font-medium hover:text-accent">
                          {companyDisplayName(other)}
                        </Link>
                      ) : (
                        <span className="text-faint">未知公司</span>
                      )}
                      <span className="ml-2 text-xs text-faint">
                        {lab.name} · {STATUS_LABEL[r.status]}
                        {r.start_date && ` · ${fmtDate(r.start_date)} 起`}
                        {r.end_date && ` · ${fmtDate(r.end_date)} 止`}
                        {amount && ` · ${amount}`}
                        {r.ownership_percent != null && ` · 持股 ${r.ownership_percent}%`}
                        {r.investor_kind === 'executive_personal' && ` · 個人投資（${r.individual_name}）`}
                      </span>
                      {r.description && <p className="mt-0.5 text-sm text-muted">{r.description}</p>}
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-3 text-xs">
                      {r.event_ids.map((eid, n) => (
                        <Link key={eid} to={`/events/${eid}`} className="link">
                          相關事件{r.event_ids.length > 1 ? ` ${n + 1}` : ''}
                        </Link>
                      ))}
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        <section aria-labelledby="background">
          <SectionTitle id="background">公司背景與核心業務</SectionTitle>
          {c.description ? <p className="prose-text mb-5 max-w-[72ch] leading-relaxed">{c.description}</p> : <p className="mb-5 text-faint">尚無公司簡介。</p>}
          <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="中文名稱" unknown={!c.name_zh}>{c.name_zh}</Field>
            <Field label="英文名稱">{c.name_en}</Field>
            <Field label="總部所在地">{[place, hq.address].filter(Boolean).join(' · ')}</Field>
            <Field label="成立年份" unknown={!c.founded_year}>
              <span className="num">{c.founded_year}</span>
            </Field>
            <Field label="公司類型">{COMPANY_TYPE_LABEL[c.company_type]}</Field>
            <Field label="官方網站" unknown={!c.website}>
              <SafeLink href={c.website} className="link">
                {c.website && hostOf(c.website)}
              </SafeLink>
            </Field>
            <Field label="核心業務" unknown={!c.core_business?.length}>{c.core_business?.join('、')}</Field>
            <Field label="代表產品" unknown={!c.representative_products?.length}>{c.representative_products?.join('、')}</Field>
            <Field label="主要客群" unknown={!c.target_customers?.length}>{c.target_customers?.join('、')}</Field>
            {(c.aliases?.length ?? 0) > 0 && <Field label="別名">{c.aliases!.join('、')}</Field>}
          </dl>
          {c.ai_positioning && (
            <div className="mt-6">
              <div className="kicker mb-1">AI 產業定位</div>
              <p className="prose-text max-w-[72ch] text-sm leading-relaxed">{c.ai_positioning}</p>
            </div>
          )}
        </section>

        <section aria-labelledby="analysis">
          <SectionTitle id="analysis">AI 發展路線分析</SectionTitle>
          {c.strategy_analysis ? <AnalysisBlock title="AI 布局方向">{c.strategy_analysis}</AnalysisBlock> : <EmptyState title="尚未撰寫分析" />}
        </section>

        <section aria-labelledby="sources">
          <SectionTitle id="sources">資料來源</SectionTitle>
          <SourceList sources={c.sources} />
          <p className="mt-4 text-xs text-faint">
            建立 {fmtDate(c.created_at)} · 最後更新 {fmtDate(c.updated_at)} · ID <code className="font-mono">{c.id}</code>
          </p>
        </section>
      </div>
    </div>
  )
}

function Meta({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline gap-1.5">
      <dt className="text-xs text-faint">{label}</dt>
      <dd className="text-ink">{children}</dd>
    </div>
  )
}
