import { lazy, Suspense } from 'react'
import { Link } from 'react-router-dom'
import { StatsBar } from '../components/StatsBar'
import { DailyRail } from '../features/daily/DailyRail'
import { useData } from '../lib/db'
import { site } from '../lib/site'
import { EmptyState } from '../components/ui'

// Map geometry (~250 KB) is split into its own chunk.
const MapExplorer = lazy(() => import('../features/map/MapExplorer').then((m) => ({ default: m.MapExplorer })))

export function HomePage() {
  const idx = useData()
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">產業情報大廳</h1>
          <p className="text-sm text-muted">{site.tagline}</p>
        </div>
      </div>
      <StatsBar />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0">
          {idx.db.companies.length === 0 ? (
            <div className="card p-6">
              <EmptyState title="資料庫尚無企業資料">
                依照 DATA_GUIDE.md 匯入企業 JSON 後，地圖會自動顯示企業分布。
              </EmptyState>
            </div>
          ) : (
            <Suspense fallback={<div className="card grid h-[640px] place-items-center text-sm text-faint">載入地圖中…</div>}>
              <MapExplorer />
            </Suspense>
          )}
        </div>
        <aside className="min-w-0 xl:sticky xl:top-[4.5rem] xl:h-[calc(100dvh-5.5rem)]">
          <DailyRail />
        </aside>
      </div>
      <RecentEvents />
    </div>
  )
}

function RecentEvents() {
  const idx = useData()
  const recent = idx.db.events.slice(0, 6)
  if (!recent.length) return null
  return (
    <section className="card p-4" aria-labelledby="recent-title">
      <h2 id="recent-title" className="mb-3 font-semibold">
        最新產業事件
      </h2>
      <ul className="grid grid-cols-1 gap-x-6 gap-y-2 md:grid-cols-2">
        {recent.map((e) => (
          <li key={e.id} className="flex min-w-0 items-baseline gap-3 text-sm">
            <time className="shrink-0 font-mono text-xs text-faint">{(e.event_date ?? e.published_date).replace(/-/g, '/')}</time>
            <Link to={`/events/${e.id}`} className="truncate hover:text-accent">
              {e.title}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
