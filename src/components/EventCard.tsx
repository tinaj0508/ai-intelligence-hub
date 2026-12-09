import { Link } from 'react-router-dom'
import type { IndustryEvent } from '../types/data'
import { useData } from '../lib/db'
import { companyDisplayName, fmtDate } from '../lib/format'
import { EventTypeBadge } from './ui'

/** Compact news item used by the daily brief rail and lists (rendered inside a divided list, no card). */
export function EventCard({ event, rank }: { event: IndustryEvent; rank?: number }) {
  const idx = useData()
  const companies = event.company_ids.map((id) => idx.company.get(id)).filter(Boolean)
  const date = event.event_date ?? event.published_date
  return (
    <article className="group relative grid grid-cols-[22px_1fr] gap-x-2 py-3">
      <span className="num pt-0.5 text-xs text-faint">{rank != null ? String(rank).padStart(2, '0') : ''}</span>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-faint">
          <EventTypeBadge type={event.event_type} />
          <time className="num" dateTime={date}>
            {fmtDate(date)}
          </time>
        </div>
        <h3 className="mt-1 text-[15px] leading-snug font-semibold">
          <Link to={`/events/${event.id}`} className="after:absolute after:inset-0 group-hover:text-accent">
            {event.title}
          </Link>
        </h3>
        <p className="mt-0.5 text-xs text-muted">{companies.map((c) => companyDisplayName(c!)).join('、')}</p>
        <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-ink/80">{event.summary}</p>
      </div>
    </article>
  )
}
