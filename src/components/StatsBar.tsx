import { Link } from 'react-router-dom'
import { useData } from '../lib/db'
import { fmtDate, todayLocal } from '../lib/format'

/** Headline numbers as a thin strip, always computed from the loaded data (never hard-coded). */
export function StatsBar() {
  const idx = useData()
  const { counts, data_updated_at } = idx.db.manifest
  const today = todayLocal()
  const todayBrief = idx.daily.get(today)
  const latest = idx.db.daily[0]
  const newsCount = todayBrief ? todayBrief.event_ids.length : (latest?.event_ids.length ?? 0)
  const newsLabel = todayBrief ? '今日新聞' : latest ? `最新一期（${fmtDate(latest.date).slice(5)}）` : '今日新聞'

  const stats: { label: string; value: string | number; to?: string }[] = [
    { label: '企業', value: counts.companies, to: '/companies' },
    { label: 'AI 產品', value: counts.products, to: '/products' },
    { label: '產業事件', value: counts.events },
    { label: '企業關係', value: counts.relationships },
    { label: newsLabel, value: newsCount, to: '/daily' },
  ]
  return (
    <dl className="flex flex-wrap items-baseline gap-x-6 gap-y-1 text-sm">
      {stats.map((s) => {
        const inner = (
          <>
            <dd className="num order-1 text-base font-semibold text-ink">{s.value}</dd>
            <dt className="order-2 text-xs text-muted">{s.label}</dt>
          </>
        )
        return s.to ? (
          <Link key={s.label} to={s.to} className="flex items-baseline gap-1.5 hover:[&_dt]:text-accent">
            {inner}
          </Link>
        ) : (
          <div key={s.label} className="flex items-baseline gap-1.5">
            {inner}
          </div>
        )
      })}
      <div className="flex items-baseline gap-1.5 text-xs text-faint">
        <dt>資料更新</dt>
        <dd className="num">{data_updated_at ? fmtDate(data_updated_at) : '—'}</dd>
      </div>
    </dl>
  )
}
