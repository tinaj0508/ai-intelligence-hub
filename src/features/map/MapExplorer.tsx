import { useCallback, useMemo, useState } from 'react'
import { X } from 'lucide-react'
import type { Company } from '../../types/data'
import { useData } from '../../lib/db'
import { EMPTY_FILTERS, filterCompanies, type CompanyFilters } from '../../lib/filters'
import { companyDisplayName, countryName } from '../../lib/format'
import { FilterBar } from '../../components/FilterBar'
import { TaiwanMap, WorldMap } from './Maps'
import { PRECISION_LABEL, placeCompany, twCounty } from './geo'
import { CompanyPreview } from '../../components/CompanyPreview'

type Selection = { kind: 'country'; key: string } | { kind: 'county'; key: string } | null

export function MapExplorer() {
  const idx = useData()
  const [filters, setFilters] = useState<CompanyFilters>(EMPTY_FILTERS)
  const [sel, setSel] = useState<Selection>(null)
  const [mobileMap, setMobileMap] = useState<'taiwan' | 'world'>('taiwan')
  const [preview, setPreview] = useState<{ id: string; from: 'taiwan' | 'world' } | null>(null)

  const companies = useMemo(() => filterCompanies(idx.db.companies, filters, idx), [idx, filters])
  const previewCompany = preview ? idx.company.get(preview.id) : undefined
  const previewPlace = previewCompany ? placeCompany(previewCompany, previewCompany.headquarters.country_code === 'TW' ? 'taiwan' : 'world') : null
  const closePreview = useCallback(() => setPreview(null), [])

  const tw = useMemo(() => companies.filter((c) => c.headquarters.country_code === 'TW'), [companies])
  const twUnconfirmed = useMemo(() => tw.filter((c) => !twCounty(c) && !c.headquarters.coordinates), [tw])

  const list: { title: string; groups: { label?: string; items: Company[] }[] } = useMemo(() => {
    if (sel?.kind === 'country') {
      const items = companies.filter((c) => c.headquarters.country_code === sel.key)
      return { title: `${countryName(sel.key)} · ${items.length} 家`, groups: [{ items }] }
    }
    if (sel?.kind === 'county') {
      const items = tw.filter((c) => twCounty(c) === sel.key)
      return { title: `台灣 · ${sel.key} · ${items.length} 家`, groups: [{ items }] }
    }
    const located = tw.filter((c) => !twUnconfirmed.includes(c))
    return {
      title: `台灣企業 · ${tw.length} 家`,
      groups: [
        { label: '已標示於地圖', items: located },
        { label: '所在地尚未確認（未標示於台灣地圖）', items: twUnconfirmed },
      ].filter((g) => g.items.length),
    }
  }, [sel, companies, tw, twUnconfirmed])

  const common = { companies, selectedId: preview?.id ?? null, colorOf: idx.companyColor }
  const unplacedWorld = companies.filter((c) => !placeCompany(c, 'world'))
  const countryIndex = useMemo(() => {
    const m = new Map<string, number>()
    for (const c of companies) m.set(c.headquarters.country_code, (m.get(c.headquarters.country_code) ?? 0) + 1)
    return [...m].sort((a, b) => b[1] - a[1])
  }, [companies])

  return (
    <section aria-labelledby="map-title">
      <div className="mb-3 flex flex-wrap items-end gap-x-4 gap-y-2 border-b border-line pb-2">
        <h2 id="map-title" className="text-[15px] font-semibold tracking-wide">
          產業地圖
        </h2>
        <span className="text-xs text-muted">
          <span className="num">{companies.length}</span> 家企業 · 點擊標記預覽時間軸，點擊縣市／國家篩選清單
        </span>
        <div className="ml-auto flex border border-line text-xs lg:hidden" role="tablist" aria-label="切換地圖">
          {(['taiwan', 'world'] as const).map((m) => (
            <button
              key={m}
              role="tab"
              aria-selected={mobileMap === m}
              onClick={() => setMobileMap(m)}
              className={`px-3 py-1 ${mobileMap === m ? 'bg-surface-3 text-ink' : 'text-muted'}`}
            >
              {m === 'taiwan' ? '台灣' : '全球'}
            </button>
          ))}
        </div>
      </div>
      <FilterBar value={filters} onChange={setFilters} />

      <div className="relative mt-3 grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.2fr)]">
        <figure className={`relative m-0 overflow-hidden rounded-md border border-line bg-[var(--map-ocean)] ${mobileMap === 'taiwan' ? '' : 'hidden lg:block'}`}>
          <figcaption className="pointer-events-none absolute bottom-2 left-3 z-10 text-xs leading-relaxed">
            <span className="font-semibold text-ink">台灣 · 縣市</span>
            <span className="block text-faint">獨立放大圖，非世界地圖比例</span>
            {twUnconfirmed.length > 0 && <span className="block text-faint">另 {twUnconfirmed.length} 家所在地尚未確認，見清單</span>}
          </figcaption>
          <div className="aspect-[460/640] max-h-[720px] w-full">
            <TaiwanMap
              {...common}
              selected={sel?.kind === 'county' ? sel.key : null}
              onRegion={(k) => setSel(sel?.kind === 'county' && sel.key === k ? null : { kind: 'county', key: k })}
              onCompany={(c) => setPreview({ id: c.id, from: 'taiwan' })}
            />
          </div>
        </figure>

        <div className={`flex min-w-0 flex-col gap-3 ${mobileMap === 'world' ? '' : 'max-lg:contents'}`}>
          <figure className={`relative m-0 overflow-hidden rounded-md border border-line bg-[var(--map-ocean)] ${mobileMap === 'world' ? '' : 'hidden lg:block'}`}>
            <figcaption className="pointer-events-none absolute bottom-2 left-3 z-10 text-xs">
              <span className="font-semibold text-ink">全球</span>
              <span className="ml-2 text-faint">國家代表點為概略位置</span>
            </figcaption>
            <div className="aspect-[960/470] w-full">
              <WorldMap
                {...common}
                selected={sel?.kind === 'country' ? sel.key : null}
                onRegion={(k) => setSel(sel?.kind === 'country' && sel.key === k ? null : { kind: 'country', key: k })}
                onCompany={(c) => setPreview({ id: c.id, from: 'world' })}
              />
            </div>
          </figure>

          {/* Company list — also the text alternative for the maps */}
          <div className="flex min-h-[240px] flex-1 flex-col rounded-md border border-line">
            <div className="flex items-center gap-2 border-b border-line px-3 py-2">
              <h3 className="text-sm font-semibold" aria-live="polite">
                {list.title}
              </h3>
              {sel && (
                <button type="button" onClick={() => setSel(null)} className="ml-auto inline-flex items-center gap-1 text-xs text-muted hover:text-ink">
                  <X size={13} aria-hidden /> 清除選取
                </button>
              )}
            </div>
            <div className="scrollbar-thin max-h-[340px] flex-1 overflow-y-auto">
              {list.groups.every((g) => g.items.length === 0) && <p className="p-4 text-sm text-faint">此區域目前沒有符合條件的企業。</p>}
              {list.groups.map((g, gi) => (
                <div key={gi}>
                  {g.label && <div className="sticky top-0 border-b border-line-soft bg-surface px-3 py-1 text-[11px] font-medium tracking-wider text-faint">{g.label}</div>}
                  <ul className="divide-y divide-line-soft">
                    {g.items.map((c) => {
                      const p = placeCompany(c, c.headquarters.country_code === 'TW' ? 'taiwan' : 'world')
                      const active = preview?.id === c.id
                      const loc = [c.headquarters.admin_area, c.headquarters.city].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(' ')
                      return (
                        <li key={c.id}>
                          <button
                            type="button"
                            onClick={() => setPreview({ id: c.id, from: c.headquarters.country_code === 'TW' ? 'taiwan' : 'world' })}
                            aria-pressed={active}
                            className={`flex w-full items-center gap-2.5 px-3 py-2 text-left hover:bg-surface-2 ${active ? 'bg-accent-soft' : ''}`}
                          >
                            <span className="h-2 w-2 shrink-0 rounded-[1px]" style={{ background: idx.companyColor(c) }} aria-hidden />
                            <span className="min-w-0 flex-1">
                              <span className={`block truncate text-sm font-medium ${active ? 'text-accent' : ''}`}>{companyDisplayName(c)}</span>
                              <span className="block truncate text-xs text-faint">
                                {c.name_zh ? `${c.name_en} · ` : ''}
                                {loc || countryName(c.headquarters.country_code)}
                                {p ? ` · ${PRECISION_LABEL[p.precision]}` : ' · 所在地尚未確認'}
                              </span>
                            </span>
                            <span className="num shrink-0 text-xs text-faint">{idx.eventsByCompany.get(c.id)?.length ?? 0} 則</span>
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>

        {previewCompany && (
          <CompanyPreview
            company={previewCompany}
            onClose={closePreview}
            placement={preview?.from === 'taiwan' ? 'map-right' : 'map-left'}
            locationNote={previewPlace ? PRECISION_LABEL[previewPlace.precision] : '所在地尚未確認'}
          />
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted">
        {idx.db.categories.industry_groups.map((g) => (
          <span key={g.id} className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full" style={{ background: idx.groupColor(g.id) }} aria-hidden />
            {g.name_zh}
          </span>
        ))}
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-full border border-dashed border-muted" aria-hidden />
          虛線外圈：概略位置（縣市／國家代表點）
        </span>
      </div>

      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-xs text-muted hover:text-ink">以文字瀏覽國家分布</summary>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {countryIndex.map(([cc, n]) => (
            <button
              key={cc}
              type="button"
              onClick={() => setSel({ kind: 'country', key: cc })}
              className="rounded-sm border border-line px-2 py-0.5 text-xs text-muted hover:border-accent hover:text-ink"
            >
              {countryName(cc)} <span className="num">{n}</span>
            </button>
          ))}
        </div>
        {unplacedWorld.length > 0 && (
          <p className="mt-2 text-xs text-faint">無法在世界地圖定位：{unplacedWorld.map((c) => companyDisplayName(c)).join('、')}</p>
        )}
      </details>
    </section>
  )
}
