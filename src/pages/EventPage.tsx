import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, CalendarDays } from 'lucide-react'
import { useData } from '../lib/db'
import { RELATIONSHIP_LABEL, ROLE_LABEL } from '../lib/labels'
import { companyDisplayName, countryName, fmtAmount, fmtDate, fmtDateLong, safeUrl } from '../lib/format'
import { AnalysisBlock, CompanyChip, EventTypeBadge, SectionTitle, SourceList, StatusBadge, Tag } from '../components/ui'
import { NotFound } from './NotFound'

export function EventPage() {
  const { id = '' } = useParams()
  const idx = useData()
  const e = idx.event.get(id)
  if (!e) return <NotFound what="事件" />

  const amount = fmtAmount(e.amount, e.currency)
  const roleOf = (cid: string) => e.company_roles?.find((r) => r.company_id === cid)?.role
  const briefs = idx.dailyByEvent.get(e.id) ?? []
  const rels = (e.relationship_ids ?? []).map((r) => idx.relationship.get(r)).filter(Boolean)
  const companies = e.company_ids.map((cid) => idx.company.get(cid)).filter(Boolean)

  const blocks: [string, string | null | undefined][] = [
    ['產品功能及應用情境', e.product_details],
    ['技術架構及模型', e.technical_details],
    ['部署方式及商業模式', e.business_details],
  ]

  return (
    <article className="mx-auto max-w-4xl space-y-5">
      <Link to={briefs[0] ? `/daily/${briefs[0]}` : '/daily'} className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft size={14} /> {briefs[0] ? `${fmtDate(briefs[0])} 每日情報` : '每日情報'}
      </Link>

      <header className="card p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <EventTypeBadge type={e.event_type} />
          <StatusBadge status={e.status} />
          {amount && <span className="rounded-full bg-surface-2 px-2 py-0.5 font-mono text-xs">{amount}</span>}
        </div>
        <h1 className="mt-3 text-2xl leading-snug font-semibold tracking-tight sm:text-[28px]">{e.title}</h1>
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays size={14} aria-hidden /> 事件日期：{fmtDateLong(e.event_date)}
          </span>
          <span>報導日期：{fmtDate(e.published_date)}</span>
        </div>
        <div className="mt-4 flex flex-wrap gap-1.5">
          {e.company_ids.map((cid) => {
            const r = roleOf(cid)
            return <CompanyChip key={cid} company={idx.company.get(cid)} role={r ? ROLE_LABEL[r] : undefined} />
          })}
        </div>
        <p className="prose-text mt-5 text-[15px] leading-relaxed">{e.summary}</p>
        {(e.tags?.length ?? 0) > 0 && (
          <div className="mt-4 flex flex-wrap gap-1">
            {e.tags!.map((t) => (
              <Tag key={t}>{t}</Tag>
            ))}
          </div>
        )}
      </header>

      {(e.images?.length ?? 0) > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
          {e.images!.map((img) =>
            safeUrl(img.url) ? (
              <figure key={img.url} className="card m-0 overflow-hidden">
                <img src={img.url} alt={img.alt} loading="lazy" referrerPolicy="no-referrer" className="w-full bg-surface-2 object-contain" />
                <figcaption className="px-3 py-2 text-xs text-faint">
                  {img.alt} · 圖片來源：<a className="text-accent hover:underline" href={safeUrl(img.source_url) ?? undefined} target="_blank" rel="noopener noreferrer nofollow">{img.credit}</a>
                  {img.license && ` · ${img.license}`}
                </figcaption>
              </figure>
            ) : null,
          )}
        </div>
      )}

      <section className="card p-5 sm:p-6">
        <SectionTitle>公司介紹</SectionTitle>
        {e.company_context && <p className="prose-text mb-4 text-sm leading-relaxed">{e.company_context}</p>}
        <ul className="grid gap-3 sm:grid-cols-2">
          {companies.map((c) => (
            <li key={c!.id} className="rounded-xl border border-line p-3">
              <Link to={`/companies/${c!.id}`} className="font-medium hover:text-accent">
                {companyDisplayName(c!)}
              </Link>
              <span className="ml-2 text-xs text-faint">
                {countryName(c!.headquarters.country_code)}
                {roleOf(c!.id) && ` · ${ROLE_LABEL[roleOf(c!.id)!]}`}
              </span>
              <p className="mt-1 line-clamp-3 text-sm text-muted">{c!.description ?? '尚無公司簡介。'}</p>
            </li>
          ))}
        </ul>
      </section>

      {(e.product_ids?.length ?? 0) > 0 && (
        <section className="card p-5 sm:p-6">
          <SectionTitle>相關產品</SectionTitle>
          <div className="flex flex-wrap gap-2">
            {e.product_ids!.map((pid) => {
              const p = idx.product.get(pid)
              return p ? (
                <Link key={pid} to={`/products/${pid}`} className="rounded-lg border border-line px-3 py-1.5 text-sm hover:border-accent hover:text-accent">
                  {p.name}
                  <span className="ml-1.5 text-xs text-faint">{companyDisplayName(idx.company.get(p.company_id)!)}</span>
                </Link>
              ) : null
            })}
          </div>
        </section>
      )}

      {blocks.some(([, v]) => v) && (
        <section className="card space-y-5 p-5 sm:p-6">
          {blocks.map(([title, v]) =>
            v ? (
              <div key={title}>
                <h2 className="mb-1.5 text-sm font-semibold text-muted">{title}</h2>
                <p className="prose-text leading-relaxed">{v}</p>
              </div>
            ) : null,
          )}
        </section>
      )}

      {(e.strategic_analysis || e.industry_analysis) && (
        <section className="space-y-3">
          {e.strategic_analysis && <AnalysisBlock title="企業合作與策略意義">{e.strategic_analysis}</AnalysisBlock>}
          {e.industry_analysis && <AnalysisBlock title="產業分析">{e.industry_analysis}</AnalysisBlock>}
        </section>
      )}

      {rels.length > 0 && (
        <section className="card p-5 sm:p-6">
          <SectionTitle>相關企業關係</SectionTitle>
          <ul className="space-y-2 text-sm">
            {rels.map((r) => (
              <li key={r!.id}>
                <Link to={`/companies/${r!.source_company_id}`} className="hover:text-accent">{companyDisplayName(idx.company.get(r!.source_company_id)!)}</Link>
                <span className="mx-2 text-accent">→ {RELATIONSHIP_LABEL[r!.relationship_type].name} →</span>
                <Link to={`/companies/${r!.target_company_id}`} className="hover:text-accent">{companyDisplayName(idx.company.get(r!.target_company_id)!)}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card p-5 sm:p-6">
        <SectionTitle>新聞原文及官方資料</SectionTitle>
        <SourceList sources={e.sources} />
        <p className="mt-4 text-xs text-faint">
          {briefs.length > 0 && (
            <>
              收錄於日報：
              {briefs.map((d, i) => (
                <span key={d}>
                  {i > 0 && '、'}
                  <Link to={`/daily/${d}`} className="text-accent hover:underline">{fmtDate(d)}</Link>
                </span>
              ))}
              {' · '}
            </>
          )}
          最後更新 {fmtDate(e.updated_at)} · ID <code className="font-mono">{e.id}</code>
        </p>
      </section>
    </article>
  )
}
