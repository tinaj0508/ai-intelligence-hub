import type { FeatureDetail, NotApplicableField, Product, UseCaseExample, WorkflowStep } from '../types/data'

/**
 * Pure helpers for the product encyclopedia page. Everything here only *reads*
 * what the JSON says: nothing is inferred from product type or category.
 */

const txt = (s?: string | null) => (s && s.trim() ? s.trim() : null)

/** 產品介紹：product_overview, falling back to description. */
export function overviewOf(p: Product): { text: string | null; isFallback: boolean } {
  const o = txt(p.product_overview)
  if (o) return { text: o, isFallback: false }
  return { text: txt(p.description), isFallback: true }
}

/** 核心功能：feature_details, falling back to the plain features list (names only). */
export function featuresOf(p: Product): { items: (FeatureDetail | { name: string; description: null })[]; detailed: boolean } {
  const d = (p.feature_details ?? []).filter((f) => txt(f.name))
  if (d.length) return { items: d, detailed: true }
  return { items: (p.features ?? []).filter((f) => txt(f)).map((name) => ({ name, description: null })), detailed: false }
}

/** 運作流程：only shown with at least two steps. */
export const workflowOf = (p: Product): WorkflowStep[] => ((p.workflow_steps?.length ?? 0) >= 2 ? p.workflow_steps! : [])

/** 應用情境：use_case_examples, falling back to the plain use_cases list. */
export function useCasesOf(p: Product): { examples: UseCaseExample[]; plain: string[] } {
  const examples = p.use_case_examples ?? []
  return { examples, plain: examples.length ? [] : (p.use_cases ?? []).filter((u) => txt(u)) }
}

export const isNotApplicable = (p: Product, f: NotApplicableField) => p.not_applicable_fields?.includes(f) === true

/** value = has data · na = marked 不適用 in data · unknown = 未公開／尚未核實 */
export type FieldState = 'value' | 'na' | 'unknown'

export type SpecKey =
  | 'problems_solved'
  | 'model_origin'
  | 'models'
  | 'deployment'
  | 'hardware_requirements'
  | 'target_customers'
  | 'business_model'
  | 'launch_date'
  | 'lifecycle'
  | 'competitors'
  | 'architecture'

export const SPEC_LABEL: Record<SpecKey, string> = {
  problems_solved: '解決的企業問題',
  model_origin: '自研或第三方模型',
  models: '底層模型',
  deployment: '部署方式',
  hardware_requirements: '軟硬體需求',
  target_customers: '主要客群',
  business_model: '商業模式',
  launch_date: '發布日期',
  lifecycle: '產品狀態',
  competitors: '競爭產品',
  architecture: '深入技術架構',
}
export const SPEC_ORDER = Object.keys(SPEC_LABEL) as SpecKey[]

function hasValue(p: Product, k: SpecKey): boolean {
  switch (k) {
    case 'problems_solved':
      return (p.problems_solved?.length ?? 0) > 0
    case 'model_origin':
      return !!p.model_origin && p.model_origin !== 'undisclosed'
    case 'models':
      return (p.models?.length ?? 0) > 0
    case 'deployment':
      return (p.deployment ?? []).some((d) => d !== 'undisclosed')
    case 'target_customers':
      return (p.target_customers?.length ?? 0) > 0
    case 'launch_date':
      return !!p.launch_date
    case 'lifecycle':
      return !!p.lifecycle && p.lifecycle !== 'undisclosed'
    case 'competitors':
      return (p.competitor_product_ids?.length ?? 0) + (p.competitors?.length ?? 0) > 0
    default:
      return !!txt(p[k])
  }
}

export function fieldState(p: Product, k: SpecKey): FieldState {
  if (hasValue(p, k)) return 'value'
  if (k !== 'lifecycle' && isNotApplicable(p, k)) return 'na'
  return 'unknown'
}

/** Spec fields grouped by state, in display order. */
export function specBuckets(p: Product): Record<FieldState, SpecKey[]> {
  const out: Record<FieldState, SpecKey[]> = { value: [], na: [], unknown: [] }
  for (const k of SPEC_ORDER) out[fieldState(p, k)].push(k)
  return out
}

/** Technical principle section: text, or a one-line placeholder unless marked 不適用. */
export function principleOf(p: Product): { text: string | null; hidden: boolean } {
  const text = txt(p.technical_principle)
  return { text, hidden: !text && isNotApplicable(p, 'technical_principle') }
}

export const PRINCIPLE_BASIS_LABEL = {
  official: '依原廠公開技術資料整理',
  mixed: '原廠公開資料＋同類技術通用原理（文中已標明）',
  general: '原廠未公開實作細節，以下為同類技術的通用原理，不代表此產品已確認的實作',
} as const

export interface ProductSection {
  id: string
  label: string
}

/** Sections present on the page, in order; drives the in-page table of contents. */
export function productSections(p: Product): ProductSection[] {
  const s: ProductSection[] = [{ id: 'overview', label: '產品介紹' }]
  if (featuresOf(p).items.length) s.push({ id: 'features', label: '核心功能' })
  if (!principleOf(p).hidden) s.push({ id: 'principle', label: '技術原理' })
  if (workflowOf(p).length) s.push({ id: 'workflow', label: '運作流程' })
  const uc = useCasesOf(p)
  if (uc.examples.length || uc.plain.length) s.push({ id: 'use-cases', label: '應用情境' })
  s.push({ id: 'specs', label: '規格與架構' }, { id: 'timeline', label: '發展時間軸' }, { id: 'sources', label: '資料來源' })
  return s
}

/** Extra full-text for search (new explanation fields). */
export function productSearchText(p: Product): string {
  return [
    p.product_overview,
    p.description,
    ...(p.features ?? []),
    ...(p.feature_details ?? []).flatMap((f) => [f.name, f.description]),
    p.technical_principle,
    ...(p.workflow_steps ?? []).flatMap((w) => [w.title, w.description]),
    ...(p.use_cases ?? []),
    ...(p.use_case_examples ?? []).flatMap((u) => [u.title, u.scenario, u.application, u.expected_outcome]),
    ...(p.problems_solved ?? []),
    p.architecture,
    ...(p.models ?? []).map((m) => m.name),
  ]
    .filter(Boolean)
    .join(' ')
}
