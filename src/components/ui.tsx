import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, ChevronDown } from 'lucide-react'
import type { Company, EventType, Source, Status } from '../types/data'
import { EVENT_FAMILY, EVENT_TYPE_LABEL, FAMILY_STYLE, SOURCE_TYPE_LABEL, STATUS_LABEL } from '../lib/labels'
import { companyDisplayName, fmtDate, hostOf, safeUrl } from '../lib/format'

/** External link that only renders for http(s) URLs and never leaks the opener/referrer. */
export function SafeLink({ href, children, className }: { href: string | null | undefined; children: ReactNode; className?: string }) {
  const url = safeUrl(href)
  if (!url) return <span className={className}>{children}</span>
  return (
    <a href={url} target="_blank" rel="noopener noreferrer nofollow" referrerPolicy="no-referrer" className={className}>
      {children}
    </a>
  )
}

/** Low-key bordered label (replaces pill badges). */
export function Pill({ children, className = '', title }: { children: ReactNode; className?: string; title?: string }) {
  return (
    <span title={title} className={`inline-flex items-center gap-1 rounded-sm border border-line px-1.5 py-px text-xs whitespace-nowrap text-muted ${className}`}>
      {children}
    </span>
  )
}

/** Event type: small square marker in the family colour + text. */
export function EventTypeBadge({ type }: { type: EventType }) {
  const s = FAMILY_STYLE[EVENT_FAMILY[type]]
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap" style={{ color: s.color }}>
      <span className="h-2 w-2 rounded-[1px]" style={{ background: s.color }} aria-hidden />
      {EVENT_TYPE_LABEL[type]}
    </span>
  )
}

const STATUS_TONE: Partial<Record<Status, string>> = {
  rumor: 'text-warn border-warn/50',
  terminated: 'text-danger border-danger/50',
  cancelled: 'text-danger border-danger/50',
}
export function StatusBadge({ status }: { status: Status }) {
  return <Pill className={STATUS_TONE[status] ?? ''}>{STATUS_LABEL[status]}</Pill>
}

export function Tag({ children }: { children: ReactNode }) {
  return <span className="inline-flex rounded-sm bg-surface-2 px-1.5 py-px text-xs text-muted">{children}</span>
}

export function CompanyChip({ company, role }: { company: Company | undefined; role?: string }) {
  if (!company) return null
  return (
    <Link to={`/companies/${company.id}`} className="inline-flex items-baseline gap-1 text-sm text-ink underline decoration-line underline-offset-4 hover:text-accent hover:decoration-accent">
      {companyDisplayName(company)}
      {role && <span className="text-xs text-faint no-underline">（{role}）</span>}
    </Link>
  )
}

/** Section heading: small kicker label with a hairline rule. */
export function SectionTitle({ children, id, aside, count }: { children: ReactNode; id?: string; aside?: ReactNode; count?: number }) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line pb-2">
      <h2 id={id} className="scroll-mt-20 text-[15px] font-semibold tracking-wide">
        {children}
        {count != null && <span className="num ml-2 text-sm font-normal text-faint">{count}</span>}
      </h2>
      {aside && <div className="ml-auto">{aside}</div>}
    </div>
  )
}

/** Clearly marks analysis/opinion so it is never confused with verified facts. */
export function AnalysisBlock({ title = '分析', children }: { title?: string; children: ReactNode }) {
  return (
    <div className="border-l-2 border-analysis/70 py-1 pl-4">
      <div className="mb-1 flex items-baseline gap-2 text-xs">
        <span className="font-semibold tracking-wider text-analysis">分析</span>
        <span className="font-medium text-muted">{title !== '分析' ? title : ''}</span>
        <span className="text-faint">綜合判讀，非已證實事實</span>
      </div>
      <div className="prose-text text-sm leading-relaxed text-ink/90">{children}</div>
    </div>
  )
}

export function Field({ label, children, unknown }: { label: string; children?: ReactNode; unknown?: boolean }) {
  return (
    <div className="min-w-0 border-t border-line-soft pt-2">
      <dt className="text-xs text-faint">{label}</dt>
      <dd className="mt-0.5 text-sm text-ink">{unknown ? <span className="text-faint">未公開／尚未核實</span> : children}</dd>
    </div>
  )
}

export function SourceList({ sources }: { sources: Source[] }) {
  if (!sources.length) return <p className="text-sm text-faint">尚無來源</p>
  return (
    <ol className="space-y-2">
      {sources.map((s, i) => (
        <li key={i} className="flex gap-3 text-sm">
          <span className="num w-5 shrink-0 text-right text-xs leading-6 text-faint">{i + 1}</span>
          <div className="min-w-0">
            <SafeLink href={s.url} className="link inline-flex items-baseline gap-1">
              {s.title}
              <ArrowUpRight size={12} className="shrink-0 self-center" aria-hidden />
            </SafeLink>
            <div className="text-xs text-faint">
              {[s.publisher, SOURCE_TYPE_LABEL[s.source_type], s.published_date && fmtDate(s.published_date), hostOf(s.url)].filter(Boolean).join(' · ')}
            </div>
          </div>
        </li>
      ))}
    </ol>
  )
}

export function Collapsible({ summary, children, defaultOpen = false }: { summary: ReactNode; children: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center gap-1.5 text-left text-sm font-medium text-accent">
        <ChevronDown size={16} className={`transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
        {summary}
      </button>
      {open && <div className="mt-3">{children}</div>}
    </div>
  )
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="border border-dashed border-line px-6 py-8 text-center">
      <p className="text-sm font-medium text-muted">{title}</p>
      {children && <div className="mt-1 text-sm text-faint">{children}</div>}
    </div>
  )
}

export function DemoBanner() {
  return (
    <div role="note" className="border-b border-warn/40 bg-warn/10 px-4 py-1 text-center text-xs text-warn">
      示範資料模式：目前顯示的企業、事件與新聞皆為虛構的 DEMO 內容，僅供開發測試。
    </div>
  )
}

/** Page title row: compact heading + one-line description, hairline underneath. */
export function PageHeader({ title, children, aside }: { title: ReactNode; children?: ReactNode; aside?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-3">
      <div className="min-w-0">
        <h1 className="text-xl leading-tight font-semibold">{title}</h1>
        {children && <p className="mt-1 text-sm text-muted">{children}</p>}
      </div>
      {aside && <div className="flex flex-wrap items-center gap-2">{aside}</div>}
    </header>
  )
}

/** Text-tab filter chips (selected = underline-free filled, others plain). */
export function FilterChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`h-7 rounded-sm border px-2.5 text-xs ${active ? 'border-accent/60 bg-accent-soft text-ink' : 'border-line text-muted hover:border-faint hover:text-ink'}`}
    >
      {children}
    </button>
  )
}
