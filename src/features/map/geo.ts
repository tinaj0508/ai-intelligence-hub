import { feature } from 'topojson-client'
import { geoArea, geoCentroid } from 'd3-geo'
import type { Feature, FeatureCollection, Geometry, MultiPolygon, Polygon } from 'geojson'
import type { Topology, GeometryCollection } from 'topojson-specification'
import countries from 'i18n-iso-countries'
import worldTopo from 'world-atlas/countries-110m.json'
import twTopo from 'taiwan-atlas/counties-10t.json'
import type { Company } from '../../types/data'

type CountryFeature = Feature<Geometry, { name: string }> & { id?: string | number }
type CountyFeature = Feature<Geometry, { COUNTYNAME: string; COUNTYENG: string; COUNTYID: string }>

const world = worldTopo as unknown as Topology<{ countries: GeometryCollection<{ name: string }> }>
const tw = twTopo as unknown as Topology<{ counties: GeometryCollection<{ COUNTYNAME: string; COUNTYENG: string; COUNTYID: string }> }>

export const worldCountries = (feature(world, world.objects.countries) as FeatureCollection<Geometry, { name: string }>)
  .features as CountryFeature[]
/** World map without Antarctica, used for fitting the projection. */
export const worldForFit: FeatureCollection = {
  type: 'FeatureCollection',
  features: worldCountries.filter((f) => String(f.id) !== '010'),
}

export const twCounties = (
  feature(tw, tw.objects.counties) as FeatureCollection<Geometry, { COUNTYNAME: string; COUNTYENG: string; COUNTYID: string }>
).features as CountyFeature[]
/** Main island + Penghu; Kinmen and Lienchiang are far off the coast and would shrink the map. */
export const OFFSHORE_COUNTIES = new Set(['金門縣', '連江縣'])
export const twForFit: FeatureCollection = {
  type: 'FeatureCollection',
  features: twCounties.filter((f) => !OFFSHORE_COUNTIES.has(f.properties.COUNTYNAME)),
}

export const normalizeCounty = (s: string) => s.trim().replace(/臺/g, '台')

/** alpha-2 for a world-atlas feature (numeric ISO id). */
export function featureAlpha2(f: CountryFeature): string | null {
  if (f.id == null) return null
  return countries.numericToAlpha2(String(f.id).padStart(3, '0')) ?? null
}

const byAlpha2 = new Map<string, CountryFeature>()
for (const f of worldCountries) {
  const a2 = featureAlpha2(f)
  if (a2) byAlpha2.set(a2, f)
}
export const countryFeature = (alpha2: string) => byAlpha2.get(alpha2) ?? null

const countyByName = new Map(twCounties.map((f) => [normalizeCounty(f.properties.COUNTYNAME), f]))
export const countyFeature = (name: string) => countyByName.get(normalizeCounty(name)) ?? null

/** Centroid of the largest polygon (avoids centroids drifting to overseas territories / islands). */
function mainCentroid(f: Feature<Geometry>): [number, number] | null {
  const g = f.geometry
  if (!g) return null
  if (g.type === 'Polygon') return geoCentroid(f)
  if (g.type === 'MultiPolygon') {
    let best: Polygon | null = null
    let bestA = -1
    for (const coords of (g as MultiPolygon).coordinates) {
      const p: Polygon = { type: 'Polygon', coordinates: coords }
      const a = geoArea(p)
      if (a > bestA) {
        bestA = a
        best = p
      }
    }
    return best ? geoCentroid(best) : null
  }
  return geoCentroid(f)
}

const anchorCache = new Map<string, [number, number] | null>()
export function countryAnchor(alpha2: string) {
  const k = `c:${alpha2}`
  if (!anchorCache.has(k)) {
    const f = countryFeature(alpha2)
    anchorCache.set(k, f ? mainCentroid(f) : null)
  }
  return anchorCache.get(k)!
}
export function countyAnchor(name: string) {
  const k = `t:${normalizeCounty(name)}`
  if (!anchorCache.has(k)) {
    const f = countyFeature(name)
    anchorCache.set(k, f ? mainCentroid(f) : null)
  }
  return anchorCache.get(k)!
}

export type Precision = 'exact' | 'admin' | 'country'
export interface Placement {
  lngLat: [number, number]
  precision: Precision
}

export const PRECISION_LABEL: Record<Precision, string> = {
  exact: '總公司位置（已查證座標）',
  admin: '概略位置（縣市代表點）',
  country: '概略位置（國家代表點）',
}

/** Is this company's HQ in Taiwan with a recognised county/city? */
export function twCounty(c: Company): string | null {
  const hq = c.headquarters
  if (hq.country_code !== 'TW' || !hq.admin_area) return null
  return countyFeature(hq.admin_area) ? normalizeCounty(hq.admin_area) : null
}

/**
 * Where to draw a company. Never invents coordinates.
 *  1. verified HQ coordinates → exact position
 *  2. Taiwan county only     → county representative point (approximate)
 *  3. country only           → Taiwan map: not drawn (listed as "location unconfirmed");
 *                              world map: country representative point (approximate)
 */
export function placeCompany(c: Company, map: 'world' | 'taiwan'): Placement | null {
  const hq = c.headquarters
  if (hq.coordinates) return { lngLat: [hq.coordinates.lng, hq.coordinates.lat], precision: 'exact' }
  const county = twCounty(c)
  if (county) {
    const a = countyAnchor(county)
    if (a) return { lngLat: a, precision: 'admin' }
  }
  if (map === 'taiwan') return null
  const a = countryAnchor(hq.country_code)
  return a ? { lngLat: a, precision: 'country' } : null
}

export { hqLabel } from '../../lib/format'

/** Main-polygon feature (drops far-off islands) — used for label points and region bounds. */
export function mainPolygonFeature(f: Feature<Geometry>): Feature<Geometry> {
  const g = f.geometry
  if (g?.type !== 'MultiPolygon') return f
  let best: Polygon | null = null
  let bestA = -1
  for (const coords of (g as MultiPolygon).coordinates) {
    const p: Polygon = { type: 'Polygon', coordinates: coords }
    const a = geoArea(p)
    if (a > bestA) {
      bestA = a
      best = p
    }
  }
  return best ? { ...f, geometry: best } : f
}

/** Region presets for quick zoom on the Taiwan map. */
export const TW_REGIONS: { id: string; label: string; counties: string[] }[] = [
  { id: 'north', label: '北北基桃', counties: ['台北市', '新北市', '基隆市', '桃園市'] },
  { id: 'hsinchu', label: '竹竹苗', counties: ['新竹市', '新竹縣', '苗栗縣'] },
  { id: 'central', label: '中彰投', counties: ['台中市', '彰化縣', '南投縣'] },
  { id: 'yunchianan', label: '雲嘉南', counties: ['雲林縣', '嘉義市', '嘉義縣', '台南市'] },
  { id: 'kaoping', label: '高屏', counties: ['高雄市', '屏東縣'] },
  { id: 'east', label: '宜花東', counties: ['宜蘭縣', '花蓮縣', '台東縣'] },
]
