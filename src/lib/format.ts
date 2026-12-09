import { site } from './site'

const countryNames = new Intl.DisplayNames(['zh-Hant-TW'], { type: 'region' })

export function countryName(code: string): string {
  try {
    return countryNames.of(code) ?? code
  } catch {
    return code
  }
}

/** YYYY-MM-DD → 2026/12/09 (no timezone shifting: dates are calendar dates). */
export function fmtDate(d: string | null | undefined): string {
  if (!d) return '日期未公開'
  return d.replace(/-/g, '/')
}

export function fmtDateLong(d: string | null | undefined): string {
  if (!d) return '日期未公開'
  const [y, m, day] = d.split('-').map(Number)
  const wd = new Date(Date.UTC(y, m - 1, day)).getUTCDay()
  return `${y} 年 ${m} 月 ${day} 日（${'日一二三四五六'[wd]}）`
}

export function fmtAmount(amount: number | null | undefined, currency: string | null | undefined): string | null {
  if (amount == null || !currency) return null
  const units: [number, string][] = [
    [1e12, ' 兆'],
    [1e8, ' 億'],
    [1e4, ' 萬'],
  ]
  for (const [v, u] of units) if (amount >= v) return `${currency} ${(amount / v).toLocaleString('zh-TW', { maximumFractionDigits: 2 })}${u}`
  return `${currency} ${amount.toLocaleString('zh-TW')}`
}

/** Today as YYYY-MM-DD in the site's timezone (Asia/Taipei). */
export function todayLocal(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: site.timezone }).format(new Date())
}

export function companyDisplayName(c: { name_zh: string | null; name_en: string }): string {
  return c.name_zh ?? c.name_en
}

export function year(d: string | null | undefined): string | null {
  return d ? d.slice(0, 4) : null
}

/** Only allow http(s) URLs to be rendered as links / images. */
export function safeUrl(url: string | null | undefined): string | null {
  if (!url) return null
  try {
    const u = new URL(url)
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : null
  } catch {
    return null
  }
}

export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

/** Human-readable HQ location, e.g. "台灣 · 臺北市". */
export function hqLabel(c: { headquarters: { country_code: string; admin_area?: string | null; city?: string | null } }, cn: (cc: string) => string = countryName): string {
  const hq = c.headquarters
  return [cn(hq.country_code), hq.admin_area, hq.city]
    .filter(Boolean)
    .filter((v, i, a) => a.indexOf(v) === i)
    .join(' · ')
}
