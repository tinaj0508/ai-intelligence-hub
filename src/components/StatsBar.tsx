import { Link } from 'react-router-dom'
import { useData } from '../lib/db'
import { fmtDate, todayLocal } from '../lib/format'

/** Headline numbers, always computed from the loaded data (never hard-coded). */
export function StatsBar() {
  const idx = useData()
  const { counts, data_updated_at } = idx.db.manifest
  const today = todayLocal()
  const todayBrief = idx.daily.get(today)
  const latest = idx.db.daily[0]
  const newsCount = todayBrief ? todayBrief.event_ids.length : (latest?.event_ids.length ?? 0)
  const newsLabel = todayBrief ? '今日新聞' : latest ? `最新一期新聞（${fmtDate(latest.date).slice(5)}）` : '今日新聞'

  const stats: { label: string; value: string | number; to?: string }[] = [
    { label: '已研究企業', value: counts.companies, to: '/companies' },
    { label: 'AI 產品', value: counts.products, to: '/products' },
    { label: '產業事件', value: counts.events },
    { label: '企業關係', value: counts.relationships },
    { label: newsLabel, value: newsCount, to: '/daily' },
    { label: '最近更新', value: data_updated_at ? fmtDate(data_updated_at) : '—' },
  ]
  return (
    <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-6">
      {stats.map((s) => (
        <div key={s.label} className={`relative bg-surface px-3 py-2.5 sm:px-4 ${s.to ? 'transition-colors hover:bg-surface-2' : ''}`}>
          <dt className="truncate text-[11px] text-faint sm:text-xs">{s.label}</dt>
          <dd className={`mt-0.5 font-mono font-semibold tracking-tight ${typeof s.value === 'number' ? 'text-xl sm:text-2xl' : 'text-sm sm:text-base'}`}>{s.value}</dd>
          {s.to && <Link to={s.to} className="absolute inset-0" aria-label={`${s.label}：${s.value}，查看`} />}
        </div>
      ))}
    </dl>
  )
}
