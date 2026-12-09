import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import type { IndustryEvent } from '../types/data'
import { useData } from '../lib/db'
import { companyDisplayName, fmtDate } from '../lib/format'
import { EventTypeBadge, Tag } from './ui'

/** Compact news card used by the daily brief rail and lists. */
export function EventCard({ event, rank }: { event: IndustryEvent; rank?: number }) {
  const idx = useData()
  const companies = event.company_ids.map((id) => idx.company.get(id)).filter(Boolean)
  return (
    <article className="group relative rounded-xl border border-line bg-surface p-3.5 transition-colors hover:border-accent/60">
      <div className="mb-1.5 flex items-center gap-2 text-xs text-faint">
        {rank != null && <span className="font-mono text-accent">{String(rank).padStart(2, '0')}</span>}
        <time dateTime={event.event_date ?? event.published_date}>{fmtDate(event.event_date ?? event.published_date)}</time>
        <span className="ml-auto">
          <EventTypeBadge type={event.event_type} />
        </span>
      </div>
      <h3 className="text-[15px] leading-snug font-semibold">
        <Link to={`/events/${event.id}`} className="after:absolute after:inset-0 group-hover:text-accent">
          {event.title}
        </Link>
      </h3>
      <p className="mt-1 text-xs text-muted">
        {companies.map((c) => companyDisplayName(c!)).join('、')}
      </p>
      <p className="mt-1.5 line-clamp-3 text-sm leading-relaxed text-ink/80">{event.summary}</p>
      <div className="mt-2 flex flex-wrap items-center gap-1">
        {(event.tags ?? []).slice(0, 4).map((t) => (
          <Tag key={t}>{t}</Tag>
        ))}
        <span className="ml-auto inline-flex items-center gap-0.5 text-xs text-accent opacity-80 group-hover:opacity-100">
          詳細內容 <ArrowUpRight size={12} aria-hidden />
        </span>
      </div>
    </article>
  )
}
