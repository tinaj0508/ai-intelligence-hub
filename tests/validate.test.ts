import { describe, expect, it } from 'vitest'
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { ROOT, loadRepo, validateRepo } from '../scripts/lib/repo'

const copyDemo = () => {
  const dir = mkdtempSync(join(tmpdir(), 'aih-'))
  cpSync(join(ROOT, 'data-demo'), dir, { recursive: true })
  return dir
}
const errorsOf = (dir: string, allowDemo: boolean) =>
  validateRepo(loadRepo(dir), { allowDemo, today: '2026-12-31' })
    .filter((i) => i.level === 'error')
    .map((i) => i.message)

describe('validateRepo', () => {
  it('accepts the demo dataset in demo mode', () => {
    expect(errorsOf(join(ROOT, 'data-demo'), true)).toEqual([])
  })
  it('accepts the (possibly empty) production dataset', () => {
    expect(errorsOf(join(ROOT, 'data'), false)).toEqual([])
  })
  it('rejects demo records in production mode', () => {
    expect(errorsOf(join(ROOT, 'data-demo'), false).some((m) => m.includes('demo'))).toBe(true)
  })
  it('rejects broken references, HTML and wrong file locations', () => {
    const dir = copyDemo()
    const f = join(dir, 'events/2025/20250115-demo-lantern-askdb.json')
    const e = JSON.parse(readFileSync(f, 'utf8'))
    e.company_ids.push('no-such-company')
    e.summary = '<script>alert(1)</script> injected summary'
    writeFileSync(f, JSON.stringify(e))
    const moved = join(dir, 'events/2024/20250318-demo-harbor-lc-rack.json')
    cpSync(join(dir, 'events/2025/20250318-demo-harbor-lc-rack.json'), moved)
    const errs = errorsOf(dir, true)
    expect(errs.some((m) => m.includes('no-such-company'))).toBe(true)
    expect(errs.some((m) => m.includes('HTML'))).toBe(true)
    expect(errs.some((m) => m.includes('檔案位置'))).toBe(true)
    expect(errs.some((m) => m.includes('重複'))).toBe(true)
  })
  it('requires investor_kind on investments and rejects unknown Taiwan counties', () => {
    const dir = copyDemo()
    const rf = join(dir, 'relationships/demo-cloudbay-telecom-investment-demo-lantern-software.json')
    const r = JSON.parse(readFileSync(rf, 'utf8'))
    r.investor_kind = null
    writeFileSync(rf, JSON.stringify(r))
    const cf = join(dir, 'companies/demo-orchid-robotics.json')
    const c = JSON.parse(readFileSync(cf, 'utf8'))
    c.headquarters.admin_area = '台中縣'
    writeFileSync(cf, JSON.stringify(c))
    const errs = errorsOf(dir, true)
    expect(errs.some((m) => m.includes('investor_kind'))).toBe(true)
    expect(errs.some((m) => m.includes('台中縣'))).toBe(true)
  })
})
