import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, ExternalLink, FlaskConical, Info, Lightbulb } from 'lucide-react'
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

export function Pill({ children, className = '', title }: { children: ReactNode; className?: string; title?: string }) {
  return (
    <span title={title} className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset ${className}`}>
      {children}
    </span>
  )
}

export function EventTypeBadge({ type }: { type: EventType }) {
  const s = FAMILY_STYLE[EVENT_FAMILY[type]]
  return (
    <Pill className={s.badge}>
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} aria-hidden />
      {EVENT_TYPE_LABEL[type]}
    </Pill>
  )
}

const STATUS_TONE: Partial<Record<Status, string>> = {
  rumor: 'text-warn ring-warn/40',
  terminated: 'text-danger ring-danger/40',
  cancelled: 'text-danger ring-danger/40',
}
export function StatusBadge({ status }: { status: Status }) {
  return <Pill className={STATUS_TONE[status] ?? 'text-muted ring-line'}>{STATUS_LABEL[status]}</Pill>
}

export function Tag({ children }: { children: ReactNode }) {
  return <span className="inline-flex rounded-md bg-surface-2 px-1.5 py-0.5 text-xs text-muted">{children}</span>
}

export function CompanyChip({ company, role }: { company: Company | undefined; role?: string }) {
  if (!company) return null
  return (
    <Link
      to={`/companies/${company.id}`}
      className="inline-flex items-center gap-1 rounded-md border border-line bg-surface-2 px-2 py-0.5 text-xs text-ink transition-colors hover:border-accent hover:text-accent"
    >
      {companyDisplayName(company)}
      {role && <span className="text-faint">· {role}</span>}
    </Link>
  )
}

export function SectionTitle({ children, id, aside }: { children: ReactNode; id?: string; aside?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
      <h2 id={id} className="scroll-mt-24 text-lg font-semibold tracking-tight">
        {children}
      </h2>
      {aside}
    </div>
  )
}

/** Clearly marks analysis/opinion content so it is never confused with verified facts. */
export function AnalysisBlock({ title = '分析', children }: { title?: string; children: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-violet-500/40 bg-violet-500/5 p-4">
      <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold tracking-wide text-violet-600 dark:text-violet-300">
        <Lightbulb size={14} aria-hidden />
        {title}
        <span className="font-normal text-faint">｜綜合判讀，非已證實事實</span>
      </div>
      <div className="prose-text text-sm leading-relaxed text-ink/90">{children}</div>
    </div>
  )
}

export function Field({ label, children, unknown }: { label: string; children?: ReactNode; unknown?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-faint">{label}</dt>
      <dd className="mt-0.5 text-sm text-ink">{unknown ? <span className="text-faint italic">未公開／尚未核實</span> : children}</dd>
    </div>
  )
}

export function SourceList({ sources }: { sources: Source[] }) {
  if (!sources.length) return <p className="text-sm text-faint">尚無來源</p>
  return (
    <ul className="space-y-1.5">
      {sources.map((s, i) => (
        <li key={i} className="flex items-start gap-2 text-sm">
          <ExternalLink size={14} className="mt-1 shrink-0 text-faint" aria-hidden />
          <div className="min-w-0">
            <SafeLink href={s.url} className="text-accent hover:underline">
              {s.title}
            </SafeLink>
            <div className="text-xs text-faint">
              {[s.publisher, SOURCE_TYPE_LABEL[s.source_type], s.published_date && fmtDate(s.published_date), hostOf(s.url)].filter(Boolean).join(' · ')}
            </div>
          </div>
        </li>
      ))}
    </ul>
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
    <div className="rounded-xl border border-dashed border-line p-8 text-center">
      <Info className="mx-auto mb-2 text-faint" size={22} aria-hidden />
      <p className="font-medium">{title}</p>
      {children && <div className="mt-1 text-sm text-muted">{children}</div>}
    </div>
  )
}

export function DemoBanner() {
  return (
    <div role="note" className="border-b border-amber-500/30 bg-amber-500/10 px-4 py-1.5 text-center text-xs text-amber-800 dark:text-amber-200">
      <FlaskConical size={13} className="mr-1 inline -translate-y-px" aria-hidden />
      示範資料模式：目前顯示的企業、事件與新聞皆為虛構的 DEMO 內容，僅供開發測試，正式網站不會包含。
    </div>
  )
}
