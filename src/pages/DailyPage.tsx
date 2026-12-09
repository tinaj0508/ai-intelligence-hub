import { Link, useParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useData } from '../lib/db'
import { fmtDate, fmtDateLong } from '../lib/format'
import { AnalysisBlock, EmptyState } from '../components/ui'
import { EventCard } from '../components/EventCard'
import { NotFound } from './NotFound'

export function DailyPage() {
  const { date } = useParams()
  const idx = useData()
  const all = idx.db.daily // sorted desc
  if (all.length === 0)
    return (
      <div className="mx-auto max-w-3xl py-10">
        <EmptyState title="尚未發布每日情報">每日情報由私人研究排程產生並經管理者匯入後顯示。</EmptyState>
      </div>
    )
  const brief = date ? idx.daily.get(date) : all[0]
  if (!brief) return <NotFound what="日報" />
  const i = all.indexOf(brief)
  const older = all[i + 1]
  const newer = all[i - 1]

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_260px]">
      <div className="min-w-0 space-y-4">
        <header className="border-b border-line pb-4">
          <p className="text-xs font-medium tracking-wide text-accent">每日情報 · {brief.event_ids.length} 則</p>
          <h1 className="mt-1 text-2xl font-semibold">{brief.title ?? `${fmtDateLong(brief.date)} AI 產業日報`}</h1>
          {brief.title && <p className="text-sm text-muted">{fmtDateLong(brief.date)}</p>}
          <p className="prose-text mt-3 leading-relaxed">{brief.summary}</p>
          <div className="mt-4 flex justify-between text-sm">
            {older ? (
              <Link to={`/daily/${older.date}`} className="inline-flex items-center gap-1 text-muted hover:text-ink">
                <ChevronLeft size={16} /> {fmtDate(older.date)}
              </Link>
            ) : <span />}
            {newer && (
              <Link to={`/daily/${newer.date}`} className="inline-flex items-center gap-1 text-muted hover:text-ink">
                {fmtDate(newer.date)} <ChevronRight size={16} />
              </Link>
            )}
          </div>
        </header>
        <ol className="grid gap-3 md:grid-cols-2">
          {brief.event_ids.map((id, n) => {
            const e = idx.event.get(id)
            return e ? (
              <li key={id}>
                <EventCard event={e} rank={n + 1} />
              </li>
            ) : null
          })}
        </ol>
        {brief.industry_analysis && <AnalysisBlock title="本期產業分析">{brief.industry_analysis}</AnalysisBlock>}
      </div>
      <aside aria-label="日報歷史" className="lg:sticky lg:top-[4.5rem] lg:self-start">
        <h2 className="mb-2 text-sm font-semibold text-muted">歷史回顧</h2>
        <ul className="scrollbar-thin max-h-[70vh] divide-y divide-line-soft overflow-y-auto border-y border-line">
          {all.map((d) => (
            <li key={d.date}>
              <Link
                to={`/daily/${d.date}`}
                aria-current={d.date === brief.date ? 'page' : undefined}
                className={`flex items-center justify-between px-3 py-2 text-sm ${d.date === brief.date ? 'bg-accent-soft text-ink' : 'text-muted hover:bg-surface-2 hover:text-ink'}`}
              >
                <span className="font-mono">{fmtDate(d.date)}</span>
                <span className="text-xs text-faint">{d.event_ids.length} 則</span>
              </Link>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  )
}
