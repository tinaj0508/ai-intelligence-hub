import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Globe2, List, MapPin, X } from 'lucide-react'
import type { Company } from '../../types/data'
import { useData } from '../../lib/db'
import { EMPTY_FILTERS, filterCompanies, type CompanyFilters } from '../../lib/filters'
import { companyDisplayName, countryName } from '../../lib/format'
import { FilterBar } from '../../components/FilterBar'
import { TaiwanMap, WorldMap } from './Maps'
import { normalizeCounty, placeCompany, PRECISION_LABEL } from './geo'

type Selection =
  | { kind: 'country'; key: string }
  | { kind: 'county'; key: string }
  | { kind: 'group'; ids: string[] }
  | null

export function MapExplorer() {
  const idx = useData()
  const navigate = useNavigate()
  const [filters, setFilters] = useState<CompanyFilters>(EMPTY_FILTERS)
  const [sel, setSel] = useState<Selection>(null)
  const [mobileMap, setMobileMap] = useState<'taiwan' | 'world'>('taiwan')

  const companies = useMemo(() => filterCompanies(idx.db.companies, filters, idx), [idx, filters])

  const selected: { title: string; list: Company[] } = useMemo(() => {
    if (!sel) {
      const tw = companies.filter((c) => c.headquarters.country_code === 'TW')
      return { title: `台灣企業（${tw.length}）`, list: tw }
    }
    if (sel.kind === 'country') {
      const list = companies.filter((c) => c.headquarters.country_code === sel.key)
      return { title: `${countryName(sel.key)}（${list.length}）`, list }
    }
    if (sel.kind === 'county') {
      const list = companies.filter((c) => c.headquarters.country_code === 'TW' && normalizeCounty(c.headquarters.admin_area ?? '') === sel.key)
      return { title: `台灣 · ${sel.key}（${list.length}）`, list }
    }
    const list = sel.ids.map((id) => idx.company.get(id)!).filter(Boolean)
    return { title: `此位置的企業（${list.length}）`, list }
  }, [sel, companies, idx])

  const open = (c: Company) => navigate(`/companies/${c.id}`)
  const common = {
    companies,
    onCompany: open,
    onGroup: (cs: Company[]) => setSel({ kind: 'group', ids: cs.map((c) => c.id) }),
    colorOf: idx.companyColor,
  }

  const countryIndex = useMemo(() => {
    const m = new Map<string, number>()
    for (const c of companies) m.set(c.headquarters.country_code, (m.get(c.headquarters.country_code) ?? 0) + 1)
    return [...m].sort((a, b) => b[1] - a[1])
  }, [companies])

  const unplaced = companies.filter((c) => !placeCompany(c, 'world'))

  return (
    <section aria-labelledby="map-title" className="card p-3 sm:p-4">
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <h2 id="map-title" className="flex items-center gap-2 font-semibold">
          <MapPin size={18} className="text-accent" aria-hidden />
          產業地圖
        </h2>
        <span className="text-xs text-muted">顯示 {companies.length} 家企業 · 點擊縣市／國家查看清單，點擊標記開啟企業頁</span>
        <div className="flex rounded-lg border border-line p-0.5 text-sm lg:hidden" role="tablist" aria-label="切換地圖">
          {(['taiwan', 'world'] as const).map((m) => (
            <button
              key={m}
              role="tab"
              aria-selected={mobileMap === m}
              onClick={() => setMobileMap(m)}
              className={`rounded-md px-3 py-1 ${mobileMap === m ? 'bg-accent-soft text-accent' : 'text-muted'}`}
            >
              {m === 'taiwan' ? '台灣' : '全球'}
            </button>
          ))}
        </div>
      </div>
      <FilterBar value={filters} onChange={setFilters} />

      <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.25fr)]">
        {/* Taiwan: the primary research focus, largest visual weight */}
        <figure className={`relative m-0 overflow-hidden rounded-xl border border-line ${mobileMap === 'taiwan' ? '' : 'hidden lg:block'}`}>
          <figcaption className="pointer-events-none absolute top-2 left-3 z-10 text-xs">
            <span className="font-semibold text-ink">台灣</span>
            <span className="ml-1.5 rounded bg-surface/80 px-1.5 py-0.5 text-faint">獨立放大圖 · 非世界地圖比例</span>
          </figcaption>
          <div className="aspect-[460/640] max-h-[680px] w-full">
            <TaiwanMap {...common} selected={sel?.kind === 'county' ? sel.key : null} onRegion={(k) => setSel(sel?.kind === 'county' && sel.key === k ? null : { kind: 'county', key: k })} />
          </div>
        </figure>

        <div className={`flex min-w-0 flex-col gap-3 ${mobileMap === 'world' ? '' : 'max-lg:contents'}`}>
          <figure className={`relative m-0 overflow-hidden rounded-xl border border-line ${mobileMap === 'world' ? '' : 'hidden lg:block'}`}>
            <figcaption className="pointer-events-none absolute top-2 left-3 z-10 flex items-center gap-1.5 text-xs font-semibold">
              <Globe2 size={13} className="text-accent" aria-hidden />
              全球分布
            </figcaption>
            <div className="aspect-[960/470] w-full">
              <WorldMap {...common} selected={sel?.kind === 'country' ? sel.key : null} onRegion={(k) => setSel(sel?.kind === 'country' && sel.key === k ? null : { kind: 'country', key: k })} />
            </div>
          </figure>

          {/* Selection list — also the text alternative for the map */}
          <div className="flex min-h-[220px] flex-1 flex-col rounded-xl border border-line bg-surface-2/50">
            <div className="flex items-center gap-2 border-b border-line px-3 py-2">
              <List size={15} className="text-accent" aria-hidden />
              <h3 className="text-sm font-semibold" aria-live="polite">
                {selected.title}
              </h3>
              {sel && (
                <button type="button" onClick={() => setSel(null)} className="ml-auto inline-flex items-center gap-1 text-xs text-muted hover:text-ink">
                  <X size={13} /> 清除選取
                </button>
              )}
            </div>
            <ul className="scrollbar-thin max-h-[300px] flex-1 divide-y divide-line overflow-y-auto">
              {selected.list.length === 0 && <li className="p-4 text-sm text-faint">此區域目前沒有符合條件的企業。</li>}
              {selected.list.map((c) => {
                const p = placeCompany(c, c.headquarters.country_code === 'TW' ? 'taiwan' : 'world')
                return (
                  <li key={c.id}>
                    <Link to={`/companies/${c.id}`} className="flex items-center gap-2.5 px-3 py-2 hover:bg-surface-2">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: idx.companyColor(c) }} aria-hidden />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{companyDisplayName(c)}</span>
                        <span className="block truncate text-xs text-faint">
                          {c.name_zh ? `${c.name_en} · ` : ''}
                          {[c.headquarters.admin_area, c.headquarters.city].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(' ') || countryName(c.headquarters.country_code)}
                          {p && ` · ${PRECISION_LABEL[p.precision]}`}
                        </span>
                      </span>
                      <span className="text-xs text-faint">{idx.eventsByCompany.get(c.id)?.length ?? 0} 事件</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted">
        {idx.db.categories.industry_groups.map((g) => (
          <span key={g.id} className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: g.color }} aria-hidden />
            {g.name_zh}
          </span>
        ))}
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-full border border-dashed border-muted" aria-hidden />
          虛線外圈：縣市／國家層級位置（未取得精確座標）
        </span>
      </div>

      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-muted hover:text-ink">以文字瀏覽地區分布</summary>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {countryIndex.map(([cc, n]) => (
            <button
              key={cc}
              type="button"
              onClick={() => setSel({ kind: 'country', key: cc })}
              className="rounded-md border border-line px-2 py-1 text-xs hover:border-accent hover:text-accent"
            >
              {countryName(cc)} · {n}
            </button>
          ))}
        </div>
        {unplaced.length > 0 && (
          <p className="mt-2 text-xs text-faint">
            無法在地圖定位：{unplaced.map((c) => companyDisplayName(c)).join('、')}（國家未在地圖資料中，且無查證座標）
          </p>
        )}
      </details>
    </section>
  )
}
