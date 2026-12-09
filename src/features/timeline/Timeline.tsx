import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDownWideNarrow, ArrowUpWideNarrow, ChevronDown } from 'lucide-react'
import type { IndustryEvent } from '../../types/data'
import { useData } from '../../lib/db'
import { EVENT_FAMILY, EVENT_TYPE_LABEL, FAMILY_STYLE, ROLE_LABEL } from '../../lib/labels'
import { fmtAmount, fmtDate, year } from '../../lib/format'
import { AnalysisBlock, CompanyChip, EmptyState, EventTypeBadge, SafeLink, SourceList, StatusBadge, Tag } from '../../components/ui'

/** Vertical AI-development timeline for one company — the core reading area of a company profile. */
export function Timeline({ companyId, events }: { companyId: string; events: IndustryEvent[] }) {
  const idx = useData()
  const [desc, setDesc] = useState(true)
  const [yr, setYr] = useState('')
  const [type, setType] = useState('')
  const [product, setProduct] = useState('')
  const [open, setOpen] = useState<Set<string>>(() => new Set())

  const years = useMemo(() => [...new Set(events.map((e) => year(e.event_date ?? e.published_date)!))].sort().reverse(), [events])
  const types = useMemo(() => [...new Set(events.map((e) => e.event_type))], [events])
  const products = useMemo(() => [...new Set(events.flatMap((e) => e.product_ids ?? []))].map((id) => idx.product.get(id)).filter(Boolean), [events, idx])

  const list = useMemo(() => {
    const f = events.filter(
      (e) =>
        (!yr || (e.event_date ?? e.published_date).startsWith(yr)) &&
        (!type || e.event_type === type) &&
        (!product || (e.product_ids ?? []).includes(product)),
    )
    const d = (e: IndustryEvent) => e.event_date ?? e.published_date
    return f.sort((a, b) => (desc ? d(b).localeCompare(d(a)) : d(a).localeCompare(d(b))))
  }, [events, yr, type, product, desc])

  const toggle = (id: string) =>
    setOpen((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })
  const allOpen = list.length > 0 && list.every((e) => open.has(e.id))

  if (events.length === 0) return <EmptyState title="尚無已收錄的 AI 布局事件">此公司的 AI 發展事件匯入後會依時間排列於此。</EmptyState>

  let lastYear = ''
  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center gap-2 text-xs">
        <div className="flex flex-wrap border border-line" role="group" aria-label="依年份篩選">
          {['', ...years].map((y) => (
            <button
              key={y || 'all'}
              type="button"
              onClick={() => setYr(y)}
              aria-pressed={yr === y}
              className={`num h-7 border-r border-line px-2.5 last:border-r-0 ${yr === y ? 'bg-surface-3 text-ink' : 'text-muted hover:text-ink'}`}
            >
              {y || '全部'}
            </button>
          ))}
        </div>
        <label className="sr-only" htmlFor="tl-type">事件類型</label>
        <select id="tl-type" className="field h-7 text-xs" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">全部事件類型</option>
          {types.map((t) => (
            <option key={t} value={t}>
              {EVENT_TYPE_LABEL[t]}
            </option>
          ))}
        </select>
        {products.length > 0 && (
          <>
            <label className="sr-only" htmlFor="tl-product">產品</label>
            <select id="tl-product" className="field h-7 text-xs" value={product} onChange={(e) => setProduct(e.target.value)}>
              <option value="">全部產品</option>
              {products.map((p) => (
                <option key={p!.id} value={p!.id}>
                  {p!.name}
                </option>
              ))}
            </select>
          </>
        )}
        <button type="button" onClick={() => setDesc(!desc)} className="inline-flex h-7 items-center gap-1 px-1.5 text-muted hover:text-ink">
          {desc ? <ArrowDownWideNarrow size={14} aria-hidden /> : <ArrowUpWideNarrow size={14} aria-hidden />}
          {desc ? '最新優先' : '最舊優先'}
        </button>
        <span className="ml-auto flex items-center gap-3 text-faint">
          <span className="num">{list.length} 則</span>
          <button type="button" className="text-accent hover:underline" onClick={() => setOpen(allOpen ? new Set() : new Set(list.map((e) => e.id)))}>
            {allOpen ? '全部收合' : '全部展開'}
          </button>
        </span>
      </div>

      <ol className="relative">
        {list.map((e, i) => {
          const date = e.event_date ?? e.published_date
          const y = date.slice(0, 4)
          const showYear = y !== lastYear
          lastYear = y
          const color = FAMILY_STYLE[EVENT_FAMILY[e.event_type]].color
          const isOpen = open.has(e.id)
          const partners = e.company_ids.filter((c) => c !== companyId)
          const roleOf = (cid: string) => e.company_roles?.find((r) => r.company_id === cid)?.role
          const amount = fmtAmount(e.amount, e.currency)
          const hasDetail = !!(e.product_details || e.technical_details || e.business_details || e.strategic_analysis || e.tags?.length)
          return (
            <li key={e.id}>
              {showYear && (
                <div className={`num grid grid-cols-[72px_1fr] gap-4 pb-2 text-sm font-semibold text-accent sm:grid-cols-[96px_1fr] ${i > 0 ? 'pt-3' : ''}`}>
                  <span className="text-right">{y}</span>
                  <span className="self-center border-t border-line-soft" aria-hidden />
                </div>
              )}
              <div className="grid grid-cols-[72px_1fr] gap-4 sm:grid-cols-[96px_1fr]">
                <time className="num pt-0.5 text-right text-xs leading-5 text-muted" dateTime={date}>
                  {fmtDate(date).slice(5)}
                  {!e.event_date && <span className="block text-[10px] text-faint">發布日</span>}
                </time>
                <article className="relative border-l border-line pb-7 pl-5">
                  <span className="absolute top-1.5 -left-[5px] h-[9px] w-[9px] rounded-full border-2 border-bg" style={{ background: color }} aria-hidden />
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <EventTypeBadge type={e.event_type} />
                    <StatusBadge status={e.status} />
                    {amount && <span className="num text-xs text-ink">{amount}</span>}
                  </div>
                  <h3 className="mt-1.5 text-base leading-snug font-semibold">
                    <Link to={`/events/${e.id}`} className="hover:text-accent">
                      {e.title}
                    </Link>
                  </h3>
                  <p className="mt-1.5 max-w-[72ch] text-sm leading-relaxed text-ink/85">{e.summary}</p>
                  {(partners.length > 0 || (e.product_ids?.length ?? 0) > 0) && (
                    <dl className="mt-2 space-y-1 text-xs">
                      {partners.length > 0 && (
                        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                          <dt className="w-8 shrink-0 text-faint">相關</dt>
                          {partners.map((cid) => {
                            const r = roleOf(cid)
                            return (
                              <dd key={cid}>
                                <CompanyChip company={idx.company.get(cid)} role={r ? ROLE_LABEL[r] : undefined} />
                              </dd>
                            )
                          })}
                        </div>
                      )}
                      {(e.product_ids?.length ?? 0) > 0 && (
                        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                          <dt className="w-8 shrink-0 text-faint">產品</dt>
                          {e.product_ids!.map((pid) => {
                            const p = idx.product.get(pid)
                            return p ? (
                              <dd key={pid}>
                                <Link to={`/products/${pid}`} className="link text-sm">
                                  {p.name}
                                </Link>
                              </dd>
                            ) : null
                          })}
                        </div>
                      )}
                    </dl>
                  )}
                  <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                    {(hasDetail || e.sources.length > 1) && (
                      <button type="button" onClick={() => toggle(e.id)} aria-expanded={isOpen} className="inline-flex items-center gap-1 font-medium text-accent">
                        <ChevronDown size={14} className={`transition-transform ${isOpen ? 'rotate-180' : ''}`} aria-hidden />
                        {isOpen ? '收合' : '詳細內容'}
                      </button>
                    )}
                    {!isOpen && e.sources[0] && (
                      <span className="min-w-0 truncate text-faint">
                        來源：
                        <SafeLink href={e.sources[0].url} className="text-muted underline decoration-line underline-offset-2 hover:text-accent">
                          {e.sources[0].publisher ?? e.sources[0].title}
                        </SafeLink>
                        {e.sources.length > 1 && ` 等 ${e.sources.length} 則`}
                      </span>
                    )}
                  </div>
                  {isOpen && (
                    <div className="mt-3 max-w-[72ch] space-y-4 border-t border-line-soft pt-3 text-sm">
                      {e.product_details && <Detail title="產品與應用情境">{e.product_details}</Detail>}
                      {e.technical_details && <Detail title="技術架構與模型">{e.technical_details}</Detail>}
                      {e.business_details && <Detail title="合作或投資背景／商業模式">{e.business_details}</Detail>}
                      {e.strategic_analysis && <AnalysisBlock title="策略意義">{e.strategic_analysis}</AnalysisBlock>}
                      {(e.tags?.length ?? 0) > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {e.tags!.map((t) => (
                            <Tag key={t}>{t}</Tag>
                          ))}
                        </div>
                      )}
                      <div>
                        <div className="kicker mb-1.5">原始資料來源</div>
                        <SourceList sources={e.sources} />
                      </div>
                      <Link to={`/events/${e.id}`} className="link inline-block text-xs">
                        完整事件頁 →
                      </Link>
                    </div>
                  )}
                </article>
              </div>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

function Detail({ title, children }: { title: string; children: string }) {
  return (
    <div>
      <div className="kicker mb-1">{title}</div>
      <p className="prose-text leading-relaxed text-ink/90">{children}</p>
    </div>
  )
}
