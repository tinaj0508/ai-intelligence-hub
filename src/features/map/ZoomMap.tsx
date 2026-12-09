import { useMemo, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Minus, Plus, RotateCcw } from 'lucide-react'
import type { Company } from '../../types/data'
import { clusterPoints } from '../../utils/cluster'
import { companyDisplayName } from '../../lib/format'
import { PRECISION_LABEL, type Precision } from './geo'
import { useZoom } from './useZoom'

export interface Region {
  key: string
  d: string
  label: string
  count: number
  selected: boolean
}
export interface MapPoint {
  company: Company
  x: number
  y: number
  precision: Precision
}

interface Props {
  w: number
  h: number
  ariaLabel: string
  regions: Region[]
  points: MapPoint[]
  colorOf: (c: Company) => string
  onRegion: (key: string) => void
  onCompany: (c: Company) => void
  onGroup: (companies: Company[]) => void
  scaleExtent?: [number, number]
  /** extra svg drawn in map coordinates (e.g. inset frames) */
  overlay?: ReactNode
  className?: string
}

const keyActivate = (fn: () => void) => (e: KeyboardEvent) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    fn()
  }
}

export function ZoomMap({ w, h, ariaLabel, regions, points, colorOf, onRegion, onCompany, onGroup, scaleExtent = [1, 12], overlay, className }: Props) {
  const { ref, transform: t, controls } = useZoom(scaleExtent, { w, h })
  const [hover, setHover] = useState<string | null>(null)
  const maxCount = Math.max(1, ...regions.map((r) => r.count))

  const clusters = useMemo(() => {
    const scaled = points.map((p) => ({ x: p.x * t.k, y: p.y * t.k, item: p }))
    return clusterPoints(scaled, 22).map((c) => ({ ...c, x: c.x / t.k, y: c.y / t.k }))
  }, [points, t.k])

  const activate = (items: MapPoint[], coincident: boolean, x: number, y: number) => {
    if (items.length === 1) return onCompany(items[0].company)
    if (coincident || t.k >= scaleExtent[1] * 0.8) return onGroup(items.map((i) => i.company))
    controls.focus(x, y, Math.min(scaleExtent[1], t.k * 2.6))
  }

  const sw = 0.6 / t.k

  return (
    <div className={`relative h-full w-full ${className ?? ''}`}>
      <svg
        ref={ref}
        viewBox={`0 0 ${w} ${h}`}
        className="map-svg block h-full w-full cursor-grab active:cursor-grabbing"
        role="group"
        aria-label={ariaLabel}
      >
        <rect width={w} height={h} fill="var(--map-ocean)" />
        <g transform={t.toString()}>
          {regions.map((r) => {
            const has = r.count > 0
            const fill = r.selected
              ? 'var(--map-active)'
              : has
                ? 'var(--accent)'
                : hover === `r:${r.key}`
                  ? 'var(--map-land-hover)'
                  : 'var(--map-land)'
            const fillOpacity = r.selected ? 0.55 : has ? 0.16 + 0.34 * (r.count / maxCount) : 1
            return (
              <path
                key={r.key}
                d={r.d}
                className="map-country"
                fill={fill}
                fillOpacity={fillOpacity}
                stroke="var(--map-stroke)"
                strokeWidth={r.selected ? sw * 2.5 : sw}
                strokeLinejoin="round"
                onClick={() => onRegion(r.key)}
                onMouseEnter={() => setHover(`r:${r.key}`)}
                onMouseLeave={() => setHover(null)}
                tabIndex={has ? 0 : -1}
                role={has ? 'button' : undefined}
                aria-label={has ? `${r.label}：${r.count} 家企業` : undefined}
                aria-pressed={has ? r.selected : undefined}
                onKeyDown={has ? keyActivate(() => onRegion(r.key)) : undefined}
                style={{ cursor: 'pointer', outline: 'none' }}
              >
                <title>{has ? `${r.label}（${r.count} 家企業）` : r.label}</title>
              </path>
            )
          })}
          {overlay}
          {clusters.map((c) => {
            const items = c.items
            const n = items.length
            const key = items.map((i) => i.company.id).join('|')
            const r = (n === 1 ? 5.5 : 8 + Math.min(10, Math.log2(n) * 3)) / t.k
            const color = n === 1 ? colorOf(items[0].company) : 'var(--accent)'
            const first = items[0]
            const label =
              n === 1
                ? `${companyDisplayName(first.company)}（${PRECISION_LABEL[first.precision]}）`
                : `${n} 家企業：${items
                    .slice(0, 5)
                    .map((i) => companyDisplayName(i.company))
                    .join('、')}${n > 5 ? '…' : ''}`
            const isHover = hover === key
            return (
              <g
                key={key}
                transform={`translate(${c.x},${c.y})`}
                role="button"
                tabIndex={0}
                aria-label={n === 1 ? `開啟 ${label}` : `${label}，按下放大或列出`}
                onClick={(e) => {
                  e.stopPropagation()
                  activate(items, c.coincident, c.x, c.y)
                }}
                onKeyDown={keyActivate(() => activate(items, c.coincident, c.x, c.y))}
                onMouseEnter={() => setHover(key)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(key)}
                onBlur={() => setHover(null)}
                style={{ cursor: 'pointer', outline: 'none' }}
              >
                {n === 1 && first.precision !== 'exact' && (
                  <circle r={r * 1.9} fill="none" stroke={color} strokeOpacity={0.45} strokeWidth={1 / t.k} strokeDasharray={`${2 / t.k} ${2 / t.k}`} />
                )}
                <circle r={r * (isHover ? 1.25 : 1)} fill={color} fillOpacity={n === 1 ? 0.95 : 0.85} stroke="var(--surface)" strokeWidth={1.5 / t.k} />
                {n > 1 && (
                  <text textAnchor="middle" dy="0.35em" fontSize={10 / t.k} fontWeight={700} fill="var(--bg)" pointerEvents="none">
                    {n}
                  </text>
                )}
                {isHover && (
                  <g pointerEvents="none" transform={`translate(${r + 6 / t.k},${-r - 4 / t.k}) scale(${1 / t.k})`}>
                    <rect x={-4} y={-14} rx={4} width={Math.min(260, label.length * 12.5 + 8)} height={20} fill="var(--surface)" stroke="var(--border)" />
                    <text x={2} y={0} fontSize={12} fill="var(--text)">
                      {label.length > 22 ? `${label.slice(0, 21)}…` : label}
                    </text>
                  </g>
                )}
              </g>
            )
          })}
        </g>
      </svg>
      <div className="absolute right-2 bottom-2 flex flex-col overflow-hidden rounded-lg border border-line bg-surface/90 shadow backdrop-blur">
        <button type="button" className="p-1.5 text-muted hover:text-ink" onClick={controls.zoomIn} aria-label="放大地圖">
          <Plus size={16} />
        </button>
        <button type="button" className="border-t border-line p-1.5 text-muted hover:text-ink" onClick={controls.zoomOut} aria-label="縮小地圖">
          <Minus size={16} />
        </button>
        <button type="button" className="border-t border-line p-1.5 text-muted hover:text-ink" onClick={controls.reset} aria-label="重設地圖">
          <RotateCcw size={14} />
        </button>
      </div>
    </div>
  )
}
