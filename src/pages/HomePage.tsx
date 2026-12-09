import { lazy, Suspense } from 'react'
import { Link } from 'react-router-dom'
import { StatsBar } from '../components/StatsBar'
import { DailyRail } from '../features/daily/DailyRail'
import { useData } from '../lib/db'
import { site } from '../lib/site'
import { EmptyState, SectionTitle } from '../components/ui'
import { fmtDate } from '../lib/format'
import { companiesInScope, groupNo, scopeCats } from '../lib/chain'

// Map geometry (~250 KB) is split into its own chunk.
const MapExplorer = lazy(() => import('../features/map/MapExplorer').then((m) => ({ default: m.MapExplorer })))

export function HomePage() {
  const idx = useData()
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 border-b border-line pb-3">
        <div className="flex flex-wrap items-baseline gap-x-3">
          <h1 className="text-xl font-semibold">情報大廳</h1>
          <p className="text-sm text-muted">{site.tagline}</p>
        </div>
        <StatsBar />
      </div>
      <div className="grid grid-cols-1 gap-8 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0">
          {idx.db.companies.length === 0 ? (
            <EmptyState title="資料庫尚無企業資料">依照 DATA_GUIDE.md 匯入企業 JSON 後，地圖會自動顯示企業分布。</EmptyState>
          ) : (
            <Suspense fallback={<div className="grid h-[640px] place-items-center border border-line text-sm text-faint">載入地圖中…</div>}>
              <MapExplorer />
            </Suspense>
          )}
        </div>
        <aside className="min-w-0 xl:sticky xl:top-[4.5rem] xl:h-[calc(100dvh-5.5rem)]">
          <DailyRail />
        </aside>
      </div>
      <ChainEntry />
      <RecentEvents />
    </div>
  )
}

/** Entry to the industry-chain map: the 8 groups with unique company counts. */
function ChainEntry() {
  const { chain } = useData()
  if (!chain.groups.length) return null
  return (
    <section aria-labelledby="chain-entry-title">
      <SectionTitle
        id="chain-entry-title"
        aside={
          <Link to="/industry-chain" className="link text-sm">
            產業鏈地圖 →
          </Link>
        }
      >
        依產業鏈瀏覽
      </SectionTitle>
      <ol className="grid grid-cols-1 border-t border-line-soft sm:grid-cols-2 lg:grid-cols-4">
        {chain.groups.map((g) => {
          const n = companiesInScope(chain, scopeCats(chain, g.id)).size
          return (
            <li key={g.id} className="border-b border-line-soft">
              <Link to={`/industry-chain/${g.id}`} className="group flex items-baseline gap-3 py-2.5 pr-4 text-sm">
                <span className="num text-xs text-accent">{groupNo(g)}</span>
                <span className="min-w-0 flex-1 truncate group-hover:text-accent">{g.name_zh}</span>
                <span className="num text-xs text-faint">{n} 家</span>
              </Link>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

function RecentEvents() {
  const idx = useData()
  const recent = idx.db.events.slice(0, 8)
  if (!recent.length) return null
  return (
    <section aria-labelledby="recent-title">
      <SectionTitle id="recent-title">最新產業事件</SectionTitle>
      <ul className="grid grid-cols-1 gap-x-8 md:grid-cols-2">
        {recent.map((e) => (
          <li key={e.id} className="flex min-w-0 items-baseline gap-3 border-b border-line-soft py-2 text-sm">
            <time className="num shrink-0 text-xs text-faint">{fmtDate(e.event_date ?? e.published_date)}</time>
            <Link to={`/events/${e.id}`} className="min-w-0 truncate hover:text-accent">
              {e.title}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
