import { useMemo } from 'react'
import { geoMercator, geoNaturalEarth1, geoPath } from 'd3-geo'
import type { Company } from '../../types/data'
import { countryName } from '../../lib/format'
import {
  OFFSHORE_COUNTIES,
  TW_REGIONS,
  countyAnchor,
  featureAlpha2,
  mainPolygonFeature,
  normalizeCounty,
  placeCompany,
  twCounties,
  twCounty,
  twForFit,
  worldCountries,
  worldForFit,
} from './geo'
import { ZoomMap, type MapLabel, type MapPoint, type MapPreset, type Region } from './ZoomMap'

interface MapProps {
  companies: Company[]
  selected: string | null
  selectedId: string | null
  onRegion: (key: string) => void
  onCompany: (c: Company) => void
  colorOf: (c: Company) => string
}

// ---------------------------------------------------------------- world

const WW = 960
const WH = 470
const worldProjection = geoNaturalEarth1().fitExtent(
  [
    [8, 8],
    [WW - 8, WH - 8],
  ],
  worldForFit,
)
const worldPath = geoPath(worldProjection)
const worldShapes = worldCountries.map((f) => ({ a2: featureAlpha2(f), name: f.properties.name, d: worldPath(f) ?? '' }))

export function WorldMap({ companies, selected, selectedId, onRegion, onCompany, colorOf }: MapProps) {
  const counts = useMemo(() => {
    const m = new Map<string, number>()
    for (const c of companies) m.set(c.headquarters.country_code, (m.get(c.headquarters.country_code) ?? 0) + 1)
    return m
  }, [companies])
  const regions: Region[] = useMemo(
    () =>
      worldShapes
        .filter((s) => s.d)
        .map((s, i) => ({
          key: s.a2 ?? `x${i}`,
          d: s.d,
          label: s.a2 ? countryName(s.a2) : s.name,
          count: s.a2 ? (counts.get(s.a2) ?? 0) : 0,
          selected: !!s.a2 && s.a2 === selected,
        })),
    [counts, selected],
  )
  const points: MapPoint[] = useMemo(
    () =>
      companies.flatMap((c) => {
        const p = placeCompany(c, 'world')
        if (!p) return []
        const xy = worldProjection(p.lngLat)
        return xy ? [{ company: c, x: xy[0], y: xy[1], precision: p.precision }] : []
      }),
    [companies],
  )
  return (
    <ZoomMap
      w={WW}
      h={WH}
      ariaLabel="全球 AI 企業分布地圖。可拖曳、縮放，點擊國家查看企業清單，點擊標記預覽企業時間軸。"
      regions={regions}
      points={points}
      selectedId={selectedId}
      colorOf={colorOf}
      onRegion={onRegion}
      onCompany={onCompany}
      scaleExtent={[1, 14]}
    />
  )
}

// ---------------------------------------------------------------- Taiwan

const TW = 460
const TH = 640
const twProjection = geoMercator().fitExtent(
  [
    [30, 18],
    [TW - 14, TH - 14],
  ],
  twForFit,
)
const twPath = geoPath(twProjection)
const mainCounties = twCounties.filter((f) => !OFFSHORE_COUNTIES.has(f.properties.COUNTYNAME))
const twShapes = mainCounties.map((f) => ({ name: normalizeCounty(f.properties.COUNTYNAME), d: twPath(f) ?? '' }))

const MUNICIPALITIES = new Set(['台北市', '新北市', '桃園市', '台中市', '台南市', '高雄市'])
/** County label positions = centroid of the main polygon (Kaohsiung's South China Sea islands ignored). */
const twLabelBase = mainCounties.map((f) => {
  const name = normalizeCounty(f.properties.COUNTYNAME)
  const main = mainPolygonFeature(f)
  const [x, y] = twPath.centroid(main)
  const area = twPath.area(main)
  return { name, display: f.properties.COUNTYNAME, x, y, area }
})

const twPresets: MapPreset[] = TW_REGIONS.map((r) => {
  const feats = mainCounties.filter((f) => r.counties.includes(normalizeCounty(f.properties.COUNTYNAME))).map(mainPolygonFeature)
  const b = feats.map((f) => twPath.bounds(f))
  return {
    id: r.id,
    label: r.label,
    bounds: [
      [Math.min(...b.map((x) => x[0][0])), Math.min(...b.map((x) => x[0][1]))],
      [Math.max(...b.map((x) => x[1][0])), Math.max(...b.map((x) => x[1][1]))],
    ],
  }
})

/** Kinmen & Lienchiang are drawn as fixed insets (top-left) so the main island stays large. */
const INSET_W = 84
const INSET_H = 64
const insets = [...OFFSHORE_COUNTIES].map((name, i) => {
  const f = twCounties.find((x) => x.properties.COUNTYNAME === name)!
  const box: [[number, number], [number, number]] = [
    [8, 8 + i * (INSET_H + 22)],
    [8 + INSET_W, 8 + i * (INSET_H + 22) + INSET_H],
  ]
  const proj = geoMercator().fitExtent(
    [
      [box[0][0] + 6, box[0][1] + 6],
      [box[1][0] - 6, box[1][1] - 6],
    ],
    f,
  )
  return { name: normalizeCounty(name), display: name, box, d: geoPath(proj)(f) ?? '', proj }
})

export function TaiwanMap({ companies, selected, selectedId, onRegion, onCompany, colorOf }: MapProps) {
  const tw = useMemo(() => companies.filter((c) => twCounty(c) || (c.headquarters.country_code === 'TW' && c.headquarters.coordinates)), [companies])
  const counts = useMemo(() => {
    const m = new Map<string, number>()
    for (const c of tw) {
      const k = twCounty(c)
      if (k) m.set(k, (m.get(k) ?? 0) + 1)
    }
    return m
  }, [tw])
  const regions: Region[] = useMemo(
    () => twShapes.map((s) => ({ key: s.name, d: s.d, label: s.name, count: counts.get(s.name) ?? 0, selected: s.name === selected })),
    [counts, selected],
  )
  const labels: MapLabel[] = useMemo(
    () =>
      twLabelBase.map((l) => ({
        key: l.name,
        x: l.x,
        y: l.y,
        text: l.display,
        priority: (counts.get(l.name) ? 1e9 : 0) + (MUNICIPALITIES.has(l.name) ? 1e8 : 0) + l.area,
        offset: counts.get(l.name) ? 17 : 0,
      })),
    [counts],
  )
  const offshore = (c: Company) => OFFSHORE_COUNTIES.has(c.headquarters.admin_area?.replace(/臺/g, '台') ?? '')
  const points: MapPoint[] = useMemo(
    () =>
      tw.flatMap((c) => {
        if (offshore(c) && !c.headquarters.coordinates) return [] // drawn in the inset
        const p = placeCompany(c, 'taiwan')
        if (!p) return []
        const xy = twProjection(p.lngLat)
        return xy ? [{ company: c, x: xy[0], y: xy[1], precision: p.precision }] : []
      }),
    [tw],
  )

  const fixedLayer = (
    <g>
      {insets.map((ins) => {
        const inCounty = tw.filter((c) => twCounty(c) === ins.name && !c.headquarters.coordinates)
        const anchor = countyAnchor(ins.name)
        const xy = anchor ? ins.proj(anchor) : null
        const isSel = selected === ins.name
        return (
          <g key={ins.name}>
            <rect
              x={ins.box[0][0]}
              y={ins.box[0][1]}
              width={INSET_W}
              height={INSET_H}
              fill="var(--map-ocean)"
              stroke="var(--border)"
              strokeDasharray="3 2"
            />
            <path
              d={ins.d}
              fill={isSel ? 'var(--map-active)' : inCounty.length ? 'var(--accent)' : 'var(--map-land)'}
              fillOpacity={isSel ? 0.42 : inCounty.length ? 0.3 : 1}
              stroke="var(--map-stroke)"
              strokeWidth={0.6}
              style={{ cursor: 'pointer' }}
              onClick={() => onRegion(ins.name)}
            />
            <text x={ins.box[0][0]} y={ins.box[1][1] + 13} fontSize={11} fill="var(--map-label)">
              {ins.display}（插圖）
            </text>
            {xy && inCounty.length > 0 && (
              <g
                transform={`translate(${xy[0]},${xy[1]})`}
                role="button"
                tabIndex={0}
                aria-label={`${ins.display} ${inCounty.length} 家企業`}
                style={{ cursor: 'pointer' }}
                onClick={() => (inCounty.length === 1 ? onCompany(inCounty[0]) : onRegion(ins.name))}
              >
                <circle r={7} fill={inCounty.length === 1 ? colorOf(inCounty[0]) : 'var(--surface-3)'} stroke="var(--accent)" strokeWidth={1} />
                {inCounty.length > 1 && (
                  <text textAnchor="middle" dy="0.35em" fontSize={9} fill="var(--text)">
                    {inCounty.length}
                  </text>
                )}
              </g>
            )}
          </g>
        )
      })}
    </g>
  )

  return (
    <ZoomMap
      w={TW}
      h={TH}
      ariaLabel="台灣縣市 AI 企業地圖（獨立放大圖，非世界地圖比例）。點擊縣市查看企業清單，點擊標記預覽企業時間軸。"
      regions={regions}
      points={points}
      labels={labels}
      presets={twPresets}
      selectedId={selectedId}
      colorOf={colorOf}
      onRegion={onRegion}
      onCompany={onCompany}
      scaleExtent={[1, 12]}
      fixedLayer={fixedLayer}
    />
  )
}
