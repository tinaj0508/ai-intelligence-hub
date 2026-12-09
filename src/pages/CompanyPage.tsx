import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Building2, ExternalLink, Globe, MapPin } from 'lucide-react'
import { useData } from '../lib/db'
import { COMPANY_TYPE_LABEL, RELATIONSHIP_LABEL, STATUS_LABEL } from '../lib/labels'
import { companyDisplayName, countryName, fmtAmount, fmtDate, hostOf } from '../lib/format'
import { AnalysisBlock, EmptyState, Field, SafeLink, SectionTitle, SourceList, Pill } from '../components/ui'
import { Timeline } from '../features/timeline/Timeline'
import { NotFound } from './NotFound'

const SECTIONS = [
  ['background', '公司背景'],
  ['timeline', 'AI 發展時間軸'],
  ['products', 'AI 產品'],
  ['relationships', '企業關係'],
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
  const place = [countryName(hq.country_code), hq.admin_area, hq.city].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(' · ')

  return (
    <div className="space-y-5">
      <Link to="/companies" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft size={14} /> 企業知識庫
      </Link>

      <header className="card overflow-hidden">
        <div className="h-1" style={{ background: idx.companyColor(c) }} aria-hidden />
        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start">
          <div className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-xl border border-line bg-surface-2 text-2xl font-semibold" style={{ color: idx.companyColor(c) }}>
            {c.logo ? <img src={c.logo.url} alt={c.logo.alt} className="h-full w-full object-contain p-1.5" referrerPolicy="no-referrer" /> : companyDisplayName(c).slice(0, 1)}
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-semibold tracking-tight">{companyDisplayName(c)}</h1>
            {c.name_zh && <p className="text-muted">{c.name_en}</p>}
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
              <span className="inline-flex items-center gap-1">
                <MapPin size={14} aria-hidden /> {place}
              </span>
              <span className="inline-flex items-center gap-1">
                <Building2 size={14} aria-hidden /> {COMPANY_TYPE_LABEL[c.company_type]}
              </span>
              {c.stock_code && (
                <span className="font-mono" title="股票代號僅作識別用途">
                  {c.exchange ? `${c.exchange} ` : ''}
                  {c.stock_code}
                </span>
              )}
              {c.website && (
                <SafeLink href={c.website} className="inline-flex items-center gap-1 text-accent hover:underline">
                  <Globe size={14} aria-hidden /> {hostOf(c.website)}
                </SafeLink>
              )}
            </div>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {c.industry_ids.map((i) => (
                <Link key={i} to={`/companies?industry=${i}`}>
                  <Pill className="text-muted ring-line hover:text-accent">{idx.industry.get(i)?.name_zh ?? i}</Pill>
                </Link>
              ))}
            </div>
          </div>
          <dl className="grid shrink-0 grid-cols-3 gap-4 text-center sm:text-right">
            <Stat label="事件" value={events.length} />
            <Stat label="AI 產品" value={products.length} />
            <Stat label="關係" value={rels.length} />
          </dl>
        </div>
        <nav aria-label="頁面章節" className="scrollbar-thin flex gap-1 overflow-x-auto border-t border-line px-3 py-2">
          {SECTIONS.map(([sid, label]) => (
            <a key={sid} href={`#${sid}`} onClick={(e) => { e.preventDefault(); document.getElementById(sid)?.scrollIntoView({ behavior: 'smooth' }) }} className="shrink-0 rounded-md px-2.5 py-1 text-sm text-muted hover:bg-surface-2 hover:text-ink">
              {label}
            </a>
          ))}
        </nav>
      </header>

      <section className="card p-5" aria-labelledby="background">
        <SectionTitle id="background">公司背景</SectionTitle>
        {c.description ? <p className="prose-text mb-5 leading-relaxed">{c.description}</p> : <p className="mb-5 text-faint">尚無公司簡介。</p>}
        <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="中文名稱" unknown={!c.name_zh}>{c.name_zh}</Field>
          <Field label="英文名稱">{c.name_en}</Field>
          <Field label="總部所在地">{[place, hq.address].filter(Boolean).join(' · ')}</Field>
          <Field label="成立年份" unknown={!c.founded_year}>{c.founded_year}</Field>
          <Field label="公司類型">{COMPANY_TYPE_LABEL[c.company_type]}</Field>
          <Field label="官方網站" unknown={!c.website}>
            <SafeLink href={c.website} className="text-accent hover:underline">{c.website && hostOf(c.website)}</SafeLink>
          </Field>
          <Field label="核心業務" unknown={!c.core_business?.length}>{c.core_business?.join('、')}</Field>
          <Field label="代表產品" unknown={!c.representative_products?.length}>{c.representative_products?.join('、')}</Field>
          <Field label="主要客群" unknown={!c.target_customers?.length}>{c.target_customers?.join('、')}</Field>
          {(c.aliases?.length ?? 0) > 0 && <Field label="別名">{c.aliases!.join('、')}</Field>}
        </dl>
        {c.ai_positioning && (
          <div className="mt-5 rounded-xl bg-surface-2 p-4">
            <div className="mb-1 text-xs font-semibold text-faint">AI 產業定位</div>
            <p className="prose-text text-sm leading-relaxed">{c.ai_positioning}</p>
          </div>
        )}
      </section>

      <section className="card p-5" aria-labelledby="timeline">
        <SectionTitle id="timeline">AI 發展時間軸</SectionTitle>
        <Timeline companyId={c.id} events={events} />
      </section>

      <section className="card p-5" aria-labelledby="products">
        <SectionTitle id="products">AI 產品</SectionTitle>
        {products.length === 0 ? (
          <EmptyState title="尚未收錄 AI 產品" />
        ) : (
          <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {products.map((p) => (
              <li key={p.id} className="group relative rounded-xl border border-line p-4 hover:border-accent/60">
                <h3 className="font-semibold">
                  <Link to={`/products/${p.id}`} className="after:absolute after:inset-0 group-hover:text-accent">
                    {p.name}
                  </Link>
                </h3>
                <div className="mt-1 flex flex-wrap gap-1">
                  {p.category_ids.map((cid) => (
                    <span key={cid} className="rounded bg-surface-2 px-1.5 py-0.5 text-[11px] text-muted">
                      {idx.productCategory.get(cid)?.name_zh ?? cid}
                    </span>
                  ))}
                </div>
                <p className="mt-2 line-clamp-2 text-sm text-ink/80">{p.description ?? '尚無產品說明。'}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card p-5" aria-labelledby="relationships">
        <SectionTitle id="relationships">企業關係</SectionTitle>
        {rels.length === 0 ? (
          <EmptyState title="尚未收錄企業關係" />
        ) : (
          <ul className="divide-y divide-line">
            {rels.map((r) => {
              const isSource = r.source_company_id === c.id
              const other = idx.company.get(isSource ? r.target_company_id : r.source_company_id)
              const lab = RELATIONSHIP_LABEL[r.relationship_type]
              const amount = fmtAmount(r.amount, r.currency)
              return (
                <li key={r.id} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:gap-4">
                  <span className="w-28 shrink-0 text-xs font-medium text-accent">{isSource ? lab.asSource : lab.asTarget}</span>
                  <div className="min-w-0 flex-1">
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
                  <div className="flex shrink-0 flex-wrap gap-2 text-xs">
                    {r.event_ids.map((eid) => (
                      <Link key={eid} to={`/events/${eid}`} className="text-accent hover:underline">
                        相關事件 <ExternalLink size={11} className="inline" aria-hidden />
                      </Link>
                    ))}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <section className="card p-5" aria-labelledby="analysis">
        <SectionTitle id="analysis">發展路線分析</SectionTitle>
        {c.strategy_analysis ? <AnalysisBlock title="AI 布局方向">{c.strategy_analysis}</AnalysisBlock> : <EmptyState title="尚未撰寫分析" />}
      </section>

      <section className="card p-5" aria-labelledby="sources">
        <SectionTitle id="sources">資料來源</SectionTitle>
        <SourceList sources={c.sources} />
        <p className="mt-4 text-xs text-faint">
          建立 {fmtDate(c.created_at)} · 最後更新 {fmtDate(c.updated_at)} · ID <code className="font-mono">{c.id}</code>
        </p>
      </section>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <dt className="text-xs text-faint">{label}</dt>
      <dd className="font-mono text-2xl font-semibold">{value}</dd>
    </div>
  )
}
