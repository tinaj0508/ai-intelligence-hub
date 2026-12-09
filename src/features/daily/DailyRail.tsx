import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useData } from '../../lib/db'
import { fmtDateLong } from '../../lib/format'
import { EventCard } from '../../components/EventCard'
import { EmptyState } from '../../components/ui'

/** Right-hand daily brief column. Defaults to the latest published brief. */
export function DailyRail() {
  const idx = useData()
  const dates = useMemo(() => idx.db.daily.map((d) => d.date), [idx]) // sorted desc
  const [i, setI] = useState(0)
  const brief = idx.db.daily[i]

  return (
    <section aria-labelledby="daily-title" className="flex h-full min-h-0 flex-col">
      <header className="border-b border-line pb-2">
        <div className="flex items-center gap-2">
          <h2 id="daily-title" className="text-[15px] font-semibold tracking-wide">
            每日情報
          </h2>
          <Link to={brief ? `/daily/${brief.date}` : '/daily'} className="link ml-auto text-xs">
            歷史回顧
          </Link>
        </div>
        {brief && (
          <div className="mt-2 flex items-center gap-1 border border-line">
            <button
              type="button"
              className="rounded-md p-1 text-muted hover:bg-surface-2 hover:text-ink disabled:opacity-30"
              onClick={() => setI(i + 1)}
              disabled={i >= dates.length - 1}
              aria-label="前一期"
            >
              <ChevronLeft size={18} />
            </button>
            <label className="relative flex flex-1 items-center justify-center gap-1.5 text-sm">
              <span className="sr-only">選擇日報日期</span>
              <select
                className="num cursor-pointer appearance-none bg-transparent py-1 text-center text-sm font-medium text-ink focus:outline-none"
                value={brief.date}
                onChange={(e) => setI(dates.indexOf(e.target.value))}
              >
                {dates.map((d) => (
                  <option key={d} value={d}>
                    {fmtDateLong(d)}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className="rounded-md p-1 text-muted hover:bg-surface-2 hover:text-ink disabled:opacity-30"
              onClick={() => setI(i - 1)}
              disabled={i <= 0}
              aria-label="下一期"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        )}
      </header>
      <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto">
        {!brief && <div className="pt-3"><EmptyState title="尚未發布每日情報">日報資料匯入後會自動顯示於此。</EmptyState></div>}
        {brief && (
          <>
            <p className="border-b border-line-soft py-3 text-sm leading-relaxed text-muted">{brief.summary}</p>
            <div className="divide-y divide-line-soft">
            {brief.event_ids.map((id, n) => {
              const e = idx.event.get(id)
              return e ? <EventCard key={id} event={e} rank={n + 1} /> : null
            })}
            </div>
          </>
        )}
      </div>
    </section>
  )
}
