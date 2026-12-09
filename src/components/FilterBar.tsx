import { X } from 'lucide-react'
import { useMemo, type ChangeEvent } from "react"
import { useData } from '../lib/db'
import { COMPANY_TYPE_LABEL } from '../lib/labels'
import { countryName } from '../lib/format'
import { EMPTY_FILTERS, hasFilters, type CompanyFilters } from '../lib/filters'
import type { CompanyType } from '../types/data'

const selectCls =
  'h-9 min-w-0 rounded-lg border border-line bg-surface-2 px-2.5 text-sm text-ink focus:border-accent focus:outline-none'

export function FilterBar({ value, onChange, compact }: { value: CompanyFilters; onChange: (f: CompanyFilters) => void; compact?: boolean }) {
  const idx = useData()
  const countries = useMemo(
    () =>
      [...new Set(idx.db.companies.map((c) => c.headquarters.country_code))].sort((a, b) =>
        a === 'TW' ? -1 : b === 'TW' ? 1 : countryName(a).localeCompare(countryName(b), 'zh-Hant'),
      ),
    [idx],
  )
  const types = useMemo(() => [...new Set(idx.db.companies.map((c) => c.company_type))], [idx])
  const techs = useMemo(() => {
    const used = new Set(idx.db.products.flatMap((p) => p.category_ids))
    return idx.db.categories.product_categories.filter((c) => used.has(c.id))
  }, [idx])
  const set = (k: keyof CompanyFilters) => (e: ChangeEvent<HTMLSelectElement>) => onChange({ ...value, [k]: e.target.value })

  return (
    <div className={`grid gap-2 ${compact ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-2 md:grid-cols-4'} items-center`} role="group" aria-label="篩選企業">
      <label className="sr-only" htmlFor="f-industry">產業</label>
      <select id="f-industry" className={selectCls} value={value.industry} onChange={set('industry')}>
        <option value="">全部產業</option>
        {idx.db.categories.industry_groups.map((g) => (
          <optgroup key={g.id} label={g.name_zh}>
            {idx.db.categories.industries
              .filter((i) => i.group_id === g.id)
              .map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name_zh}
                </option>
              ))}
          </optgroup>
        ))}
      </select>
      <label className="sr-only" htmlFor="f-country">國家／地區</label>
      <select id="f-country" className={selectCls} value={value.country} onChange={set('country')}>
        <option value="">全部國家／地區</option>
        {countries.map((c) => (
          <option key={c} value={c}>
            {countryName(c)}
          </option>
        ))}
      </select>
      <label className="sr-only" htmlFor="f-tech">技術／產品類別</label>
      <select id="f-tech" className={selectCls} value={value.tech} onChange={set('tech')}>
        <option value="">全部技術</option>
        {techs.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name_zh}
          </option>
        ))}
      </select>
      <div className="flex min-w-0 gap-2">
        <label className="sr-only" htmlFor="f-type">公司類型</label>
        <select id="f-type" className={`${selectCls} flex-1`} value={value.type} onChange={set('type')}>
          <option value="">全部類型</option>
          {types.map((t) => (
            <option key={t} value={t}>
              {COMPANY_TYPE_LABEL[t as CompanyType]}
            </option>
          ))}
        </select>
        {hasFilters(value) && (
          <button
            type="button"
            onClick={() => onChange(EMPTY_FILTERS)}
            className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg border border-line px-2.5 text-sm text-muted hover:text-ink"
            aria-label="清除篩選"
          >
            <X size={14} />
          </button>
        )}
      </div>
    </div>
  )
}
