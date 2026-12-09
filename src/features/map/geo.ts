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
  exact: '已查證座標',
  admin: '縣市層級位置',
  country: '國家層級位置',
}

/**
 * Where to draw a company. Never invents coordinates: uses verified coordinates when present,
 * otherwise the centroid of its county (Taiwan map) or country.
 */
export function placeCompany(c: Company, map: 'world' | 'taiwan'): Placement | null {
  const hq = c.headquarters
  if (hq.coordinates) return { lngLat: [hq.coordinates.lng, hq.coordinates.lat], precision: 'exact' }
  if (map === 'taiwan' && hq.country_code === 'TW' && hq.admin_area) {
    const a = countyAnchor(hq.admin_area)
    if (a) return { lngLat: a, precision: 'admin' }
  }
  const a = countryAnchor(hq.country_code)
  return a ? { lngLat: a, precision: 'country' } : null
}
