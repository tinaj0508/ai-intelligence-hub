import { describe, expect, it } from 'vitest'
import { cpSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { ROOT, loadRepo, validateRepo } from '../scripts/lib/repo'
import {
  featuresOf,
  fieldState,
  overviewOf,
  principleOf,
  productSearchText,
  productSections,
  specBuckets,
  useCasesOf,
  workflowOf,
} from '../src/lib/product'
import type { Product } from '../src/types/data'

const base: Product = {
  id: 'x-legacy',
  company_id: 'x',
  name: 'Legacy',
  category_ids: ['rag'],
  description: '舊格式產品說明',
  features: ['檢索', '摘要'],
  use_cases: ['客服'],
  sources: [],
  created_at: '2026-01-01',
  updated_at: '2026-01-01',
}

const copyDemo = () => {
  const dir = mkdtempSync(join(tmpdir(), 'aih-product-'))
  cpSync(join(ROOT, 'data-demo'), dir, { recursive: true })
  return dir
}
const issuesOf = (dir: string) => validateRepo(loadRepo(dir), { allowDemo: true, today: '2026-12-31' })
const edit = (file: string, fn: (o: Record<string, unknown>) => void) => {
  const o = JSON.parse(readFileSync(file, 'utf8'))
  fn(o)
  writeFileSync(file, JSON.stringify(o))
}

describe('product page helpers — legacy products (no new fields)', () => {
  it('falls back to description, features and use_cases', () => {
    expect(overviewOf(base)).toEqual({ text: '舊格式產品說明', isFallback: true })
    expect(featuresOf(base)).toEqual({ items: [{ name: '檢索', description: null }, { name: '摘要', description: null }], detailed: false })
    expect(useCasesOf(base)).toEqual({ examples: [], plain: ['客服'] })
    expect(workflowOf(base)).toEqual([])
  })

  it('keeps the principle section as a one-line placeholder and lists unknown specs', () => {
    expect(principleOf(base)).toEqual({ text: null, hidden: false })
    expect(productSections(base).map((s) => s.id)).toEqual(['overview', 'features', 'principle', 'use-cases', 'specs', 'timeline', 'sources'])
    const b = specBuckets(base)
    expect(b.value).toEqual([])
    expect(b.na).toEqual([])
    expect(b.unknown).toContain('model_origin')
  })

  it('hides empty sections instead of rendering blanks', () => {
    const bare: Product = { ...base, description: null, features: [], use_cases: [] }
    expect(productSections(bare).map((s) => s.id)).toEqual(['overview', 'principle', 'specs', 'timeline', 'sources'])
  })
})

describe('product page helpers — new fields', () => {
  const rich: Product = {
    ...base,
    product_overview: '完整介紹',
    feature_details: [{ name: '檢索', description: '說明' }],
    technical_principle: '原理',
    technical_principle_basis: 'official',
    workflow_steps: [
      { title: 'A', description: 'a' },
      { title: 'B', description: 'b' },
    ],
    use_case_examples: [{ title: '情境', scenario: '需求', application: '應用', expected_outcome: null }],
  }

  it('prefers the new fields over the legacy ones', () => {
    expect(overviewOf(rich)).toEqual({ text: '完整介紹', isFallback: false })
    expect(featuresOf(rich).detailed).toBe(true)
    expect(useCasesOf(rich).plain).toEqual([])
    expect(productSections(rich).map((s) => s.id)).toContain('workflow')
  })

  it('needs at least two workflow steps to draw a diagram', () => {
    expect(workflowOf({ ...rich, workflow_steps: [{ title: 'A', description: 'a' }] })).toEqual([])
  })

  it('separates 不適用 from 未公開', () => {
    const hw: Product = { ...base, not_applicable_fields: ['model_origin', 'models', 'technical_principle'] }
    expect(fieldState(hw, 'model_origin')).toBe('na')
    expect(fieldState(hw, 'hardware_requirements')).toBe('unknown')
    expect(fieldState({ ...base, model_origin: 'undisclosed' }, 'model_origin')).toBe('unknown')
    expect(fieldState({ ...base, model_origin: 'in_house' }, 'model_origin')).toBe('value')
    expect(principleOf(hw).hidden).toBe(true)
    expect(productSections(hw).map((s) => s.id)).not.toContain('principle')
  })

  it('indexes the explanation fields for search', () => {
    const t = productSearchText({ ...rich, feature_details: [{ name: '語意層', description: '指標定義' }] })
    for (const w of ['完整介紹', '語意層', '指標定義', '原理', '需求', '應用']) expect(t).toContain(w)
  })
})

describe('schema & validation', () => {
  it('accepts the production data (all legacy-format products) and the demo examples', () => {
    for (const dir of [join(ROOT, 'data'), join(ROOT, 'data-demo')]) {
      const errs = validateRepo(loadRepo(dir), { allowDemo: dir.endsWith('data-demo'), today: '2026-12-31' }).filter((i) => i.level === 'error')
      expect(errs).toEqual([])
    }
  })

  it('accepts a product without any of the new fields', () => {
    const dir = copyDemo()
    for (const f of readdirSync(join(dir, 'products')))
      edit(join(dir, 'products', f), (o) => {
        for (const k of ['product_overview', 'feature_details', 'technical_principle', 'technical_principle_basis', 'workflow_steps', 'use_case_examples', 'not_applicable_fields']) delete o[k]
      })
    expect(issuesOf(dir).filter((i) => i.level === 'error')).toEqual([])
  })

  it('rejects malformed objects, 不適用 fields that still hold data and duplicate feature names', () => {
    const dir = copyDemo()
    const f = join(dir, 'products/demo-lantern-askdb.json')
    edit(f, (o) => {
      ;(o.workflow_steps as unknown[]).push({ title: 'only title' })
      ;(o.feature_details as { name: string; description: string }[]).push({ name: '自然語言轉 SQL', description: 'dup' })
      o.use_case_examples = [{ title: 't', scenario: 's' }]
      o.technical_principle_basis = 'guess'
      o.not_applicable_fields = ['models']
    })
    const errs = issuesOf(dir).filter((i) => i.level === 'error').map((i) => i.message)
    expect(errs.some((m) => m.includes('workflow_steps'))).toBe(true)
    expect(errs.some((m) => m.includes('use_case_examples'))).toBe(true)
    expect(errs.some((m) => m.includes('technical_principle_basis'))).toBe(true)
    expect(errs.some((m) => m.includes('not_applicable_fields'))).toBe(true)
    expect(errs.some((m) => m.includes('重複的功能名稱'))).toBe(true)
  })

  it('warns about a principle without basis and a one-step workflow', () => {
    const dir = copyDemo()
    edit(join(dir, 'products/demo-harbor-lc-rack.json'), (o) => {
      o.technical_principle_basis = null
      o.workflow_steps = [{ title: 'a', description: 'b' }]
    })
    const warns = issuesOf(dir).filter((i) => i.level === 'warning').map((i) => i.message)
    expect(warns.some((m) => m.includes('technical_principle_basis'))).toBe(true)
    expect(warns.some((m) => m.includes('只有 1 步'))).toBe(true)
  })
})
