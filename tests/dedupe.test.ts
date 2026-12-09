import { describe, expect, it } from 'vitest'
import { canonicalUrl, findCompanyNameCollisions, findDuplicateEvents, normalizeCompanyName, similarity } from '../src/utils/dedupe'
import type { Company, IndustryEvent } from '../src/types/data'

const ev = (over: Partial<IndustryEvent>): IndustryEvent => ({
  id: 'e1',
  title: '群聯發表 aiDAPTIV+ 方案',
  event_date: '2024-06-04',
  published_date: '2024-06-04',
  event_type: 'product_launch',
  company_ids: ['phison'],
  summary: 'summary text here',
  status: 'announced',
  sources: [{ title: 't', url: 'https://example.com/a?utm_source=x', source_type: 'news' }],
  created_at: '2024-06-04',
  updated_at: '2024-06-04',
  ...over,
})

const co = (over: Partial<Company>): Company => ({
  id: 'phison',
  name_zh: '群聯電子',
  name_en: 'Phison Electronics Corp.',
  stock_code: '8299',
  headquarters: { country_code: 'TW', admin_area: '苗栗縣', city: null, coordinates: null },
  company_type: 'public_company',
  industry_ids: ['semiconductor'],
  sources: [],
  created_at: '2026-01-01',
  updated_at: '2026-01-01',
  ...over,
})

describe('text normalisation', () => {
  it('treats 臺 and 台 the same and ignores punctuation', () => {
    expect(similarity('臺灣大哥大', '台灣大哥大')).toBe(1)
    expect(similarity('aiDAPTIV+', 'aidaptiv')).toBe(1)
  })
  it('strips company suffixes', () => {
    expect(normalizeCompanyName('Phison Electronics Corp.')).toBe(normalizeCompanyName('phison electronics'))
    expect(normalizeCompanyName('群聯電子股份有限公司')).toBe('群聯電子')
  })
  it('canonicalises URLs', () => {
    expect(canonicalUrl('https://www.example.com/a/?utm_source=x#top')).toBe(canonicalUrl('http://example.com/a'))
  })
})

describe('findDuplicateEvents', () => {
  it('flags a shared source URL', () => {
    const hits = findDuplicateEvents(ev({ id: 'new', title: 'totally different' }), [ev({ sources: [{ title: 't', url: 'https://example.com/a', source_type: 'news' }] })])
    expect(hits[0]?.existing_id).toBe('e1')
  })
  it('flags similar title + same company + close date', () => {
    const hits = findDuplicateEvents(
      ev({ id: 'new', title: '群聯正式發表 aiDAPTIV+ 方案', event_date: '2024-06-06', sources: [{ title: 'x', url: 'https://other.example/b', source_type: 'news' }] }),
      [ev({})],
    )
    expect(hits).toHaveLength(1)
  })
  it('ignores events of other companies or far apart in time', () => {
    const other = { sources: [{ title: 'x', url: 'https://other.example/b', source_type: 'news' as const }] }
    expect(findDuplicateEvents(ev({ id: 'n1', company_ids: ['tsmc'], ...other }), [ev({})])).toHaveLength(0)
    expect(findDuplicateEvents(ev({ id: 'n2', event_date: '2025-06-04', published_date: '2025-06-04', ...other }), [ev({})])).toHaveLength(0)
  })
})

describe('findCompanyNameCollisions', () => {
  it('detects alias / stock-code collisions', () => {
    expect(findCompanyNameCollisions(co({ id: 'phison-2', name_en: 'PHISON', name_zh: null, stock_code: null }), [co({ aliases: ['Phison'] })])).toHaveLength(1)
    expect(findCompanyNameCollisions(co({ id: 'x', name_en: 'X', name_zh: 'X 公司', stock_code: '8299' }), [co({})])).toHaveLength(1)
    expect(findCompanyNameCollisions(co({ id: 'tsmc', name_en: 'TSMC', name_zh: '台積電', stock_code: '2330' }), [co({})])).toHaveLength(0)
  })
})
