import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDownWideNarrow, ArrowUpWideNarrow, ChevronDown, ExternalLink } from 'lucide-react'
import type { IndustryEvent } from '../../types/data'
import { useData } from '../../lib/db'
import { EVENT_FAMILY, EVENT_TYPE_LABEL, FAMILY_STYLE, ROLE_LABEL } from '../../lib/labels'
import { fmtAmount, fmtDate, year } from '../../lib/format'
import { AnalysisBlock, CompanyChip, EmptyState, EventTypeBadge, SourceList, StatusBadge, Tag } from '../../components/ui'

const selectCls = 'h-8 rounded-lg border border-line bg-surface-2 px-2 text-xs text-ink focus:border-accent focus:outline-none'

/** Vertical AI-development timeline for one company. */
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

  if (events.length === 0) return <EmptyState title="尚無收錄事件">此公司的 AI 發展事件匯入後會依時間排列於此。</EmptyState>

  let lastYear = ''
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => setDesc(!desc)} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line px-2.5 text-xs text-muted hover:text-ink">
          {desc ? <ArrowDownWideNarrow size={14} /> : <ArrowUpWideNarrow size={14} />}
          {desc ? '最新優先' : '最舊優先'}
        </button>
        <div className="flex flex-wrap gap-1" role="group" aria-label="依年份篩選">
          {['', ...years].map((y) => (
            <button
              key={y || 'all'}
              type="button"
              onClick={() => setYr(y)}
              aria-pressed={yr === y}
              className={`h-8 rounded-lg px-2.5 text-xs ${yr === y ? 'bg-accent-soft text-accent ring-1 ring-accent/40' : 'text-muted hover:text-ink'}`}
            >
              {y || '全部年份'}
            </button>
          ))}
        </div>
        <label className="sr-only" htmlFor="tl-type">事件類型</label>
        <select id="tl-type" className={selectCls} value={type} onChange={(e) => setType(e.target.value)}>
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
            <select id="tl-product" className={selectCls} value={product} onChange={(e) => setProduct(e.target.value)}>
              <option value="">全部產品</option>
              {products.map((p) => (
                <option key={p!.id} value={p!.id}>
                  {p!.name}
                </option>
              ))}
            </select>
          </>
        )}
        <span className="ml-auto text-xs text-faint">{list.length} 則事件</span>
      </div>

      <ol className="relative ml-2 border-l border-line sm:ml-24">
        {list.map((e) => {
          const date = e.event_date ?? e.published_date
          const y = date.slice(0, 4)
          const showYear = y !== lastYear
          lastYear = y
          const fam = FAMILY_STYLE[EVENT_FAMILY[e.event_type]]
          const isOpen = open.has(e.id)
          const partners = e.company_ids.filter((c) => c !== companyId)
          const roleOf = (cid: string) => e.company_roles?.find((r) => r.company_id === cid)?.role
          const amount = fmtAmount(e.amount, e.currency)
          return (
            <li key={e.id} className="relative pb-6 pl-6 last:pb-0">
              {showYear && (
                <div className="mb-2 -ml-6 pl-6 font-mono text-sm font-semibold text-accent sm:absolute sm:top-0 sm:-left-24 sm:mb-0 sm:ml-0 sm:w-20 sm:pl-0 sm:text-right">
                  {y}
                </div>
              )}
              <span className={`absolute top-1.5 -left-[7px] h-3.5 w-3.5 rounded-full ring-4 ring-bg ${fam.dot}`} aria-hidden />
              <article className="rounded-xl border border-line bg-surface p-4">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <time className="font-mono text-muted" dateTime={date}>
                    {fmtDate(date)}
                  </time>
                  <EventTypeBadge type={e.event_type} />
                  <StatusBadge status={e.status} />
                  {amount && <span className="font-mono text-muted">{amount}</span>}
                </div>
                <h3 className="mt-2 font-semibold leading-snug">
                  <Link to={`/events/${e.id}`} className="hover:text-accent">
                    {e.title}
                  </Link>
                </h3>
                {partners.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {partners.map((cid) => {
                      const r = roleOf(cid)
                      return <CompanyChip key={cid} company={idx.company.get(cid)} role={r ? ROLE_LABEL[r] : undefined} />
                    })}
                  </div>
                )}
                <p className="mt-2 text-sm leading-relaxed text-ink/85">{e.summary}</p>
                {(e.product_ids?.length ?? 0) > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
                    <span className="text-faint">產品：</span>
                    {e.product_ids!.map((pid) => {
                      const p = idx.product.get(pid)
                      return p ? (
                        <Link key={pid} to={`/products/${pid}`} className="text-accent hover:underline">
                          {p.name}
                        </Link>
                      ) : null
                    })}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => toggle(e.id)}
                  aria-expanded={isOpen}
                  className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-accent"
                >
                  <ChevronDown size={14} className={`transition-transform ${isOpen ? 'rotate-180' : ''}`} aria-hidden />
                  {isOpen ? '收合' : '展開產品、技術與策略內容'}
                </button>
                {isOpen && (
                  <div className="mt-3 space-y-3 border-t border-line pt-3 text-sm">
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
                      <div className="mb-1 text-xs font-semibold text-faint">原始資料來源</div>
                      <SourceList sources={e.sources} />
                    </div>
                    <Link to={`/events/${e.id}`} className="inline-flex items-center gap-1 text-xs text-accent hover:underline">
                      完整事件頁 <ExternalLink size={12} aria-hidden />
                    </Link>
                  </div>
                )}
              </article>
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
      <div className="mb-0.5 text-xs font-semibold text-faint">{title}</div>
      <p className="prose-text leading-relaxed text-ink/90">{children}</p>
    </div>
  )
}
