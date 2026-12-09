import { useMemo } from 'react'
import { geoMercator, geoNaturalEarth1, geoPath } from 'd3-geo'
import type { Company } from '../../types/data'
import { countryName } from '../../lib/format'
import { featureAlpha2, normalizeCounty, placeCompany, twCounties, twForFit, worldCountries, worldForFit, OFFSHORE_COUNTIES } from './geo'
import { ZoomMap, type MapPoint, type Region } from './ZoomMap'

interface MapProps {
  companies: Company[]
  selected: string | null
  onRegion: (key: string) => void
  onCompany: (c: Company) => void
  onGroup: (companies: Company[]) => void
  colorOf: (c: Company) => string
}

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

export function WorldMap({ companies, selected, onRegion, onCompany, onGroup, colorOf }: MapProps) {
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
      ariaLabel="全球 AI 企業分布地圖。可拖曳、縮放，點擊國家查看企業清單。"
      regions={regions}
      points={points}
      colorOf={colorOf}
      onRegion={onRegion}
      onCompany={onCompany}
      onGroup={onGroup}
      scaleExtent={[1, 14]}
    />
  )
}

const TW = 460
const TH = 640
const twProjection = geoMercator().fitExtent(
  [
    [16, 16],
    [TW - 16, TH - 16],
  ],
  twForFit,
)
const twPath = geoPath(twProjection)
const twShapes = twCounties
  .filter((f) => !OFFSHORE_COUNTIES.has(f.properties.COUNTYNAME))
  .map((f) => ({ name: f.properties.COUNTYNAME, d: twPath(f) ?? '' }))

export function TaiwanMap({ companies, selected, onRegion, onCompany, onGroup, colorOf }: MapProps) {
  const tw = useMemo(() => companies.filter((c) => c.headquarters.country_code === 'TW'), [companies])
  const counts = useMemo(() => {
    const m = new Map<string, number>()
    for (const c of tw) {
      const k = normalizeCounty(c.headquarters.admin_area ?? '')
      m.set(k, (m.get(k) ?? 0) + 1)
    }
    return m
  }, [tw])
  const regions: Region[] = useMemo(
    () => twShapes.map((s) => ({ key: s.name, d: s.d, label: s.name, count: counts.get(s.name) ?? 0, selected: s.name === selected })),
    [counts, selected],
  )
  const points: MapPoint[] = useMemo(
    () =>
      tw.flatMap((c) => {
        const p = placeCompany(c, 'taiwan')
        if (!p) return []
        const xy = twProjection(p.lngLat)
        return xy ? [{ company: c, x: xy[0], y: xy[1], precision: p.precision }] : []
      }),
    [tw],
  )
  return (
    <ZoomMap
      w={TW}
      h={TH}
      ariaLabel="台灣 AI 企業地圖（獨立放大圖，非世界地圖比例）。點擊縣市查看企業清單。"
      regions={regions}
      points={points}
      colorOf={colorOf}
      onRegion={onRegion}
      onCompany={onCompany}
      onGroup={onGroup}
      scaleExtent={[1, 10]}
    />
  )
}
