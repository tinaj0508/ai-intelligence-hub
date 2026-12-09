import type { Company } from '../types/data'
import type { DataIndex } from './db'

export interface CompanyFilters {
  industry: string // industry id or ''
  country: string // alpha-2 or ''
  tech: string // product category id or ''
  type: string // company_type or ''
}
export const EMPTY_FILTERS: CompanyFilters = { industry: '', country: '', tech: '', type: '' }

export function filterCompanies(list: Company[], f: CompanyFilters, idx: DataIndex): Company[] {
  return list.filter(
    (c) =>
      (!f.industry || c.industry_ids.includes(f.industry)) &&
      (!f.country || c.headquarters.country_code === f.country) &&
      (!f.type || c.company_type === f.type) &&
      (!f.tech || idx.techByCompany.get(c.id)?.has(f.tech) === true),
  )
}

export const hasFilters = (f: CompanyFilters) => Object.values(f).some(Boolean)
