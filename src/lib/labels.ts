import type { CompanyRole, CompanyType, Deployment, EventType, ModelOrigin, RelationshipType, SourceType, Status } from '../types/data'

export const EVENT_TYPE_LABEL: Record<EventType, string> = {
  product_launch: 'AI 產品發布',
  product_update: '產品更新',
  acquisition: '企業收購',
  merger: '企業合併',
  strategic_investment: '策略投資',
  funding: '新創募資',
  strategic_partnership: '策略合作',
  technology_partnership: '技術合作',
  distribution: '代理經銷',
  hardware_software_integration: '軟硬體整合',
  enterprise_adoption: '企業導入',
  ai_infrastructure: 'AI 基礎設施布局',
  research_milestone: '研發里程碑',
  other: '其他',
}

export type EventFamily = 'product' | 'capital' | 'partnership' | 'deployment' | 'other'
export const EVENT_FAMILY: Record<EventType, EventFamily> = {
  product_launch: 'product',
  product_update: 'product',
  research_milestone: 'product',
  acquisition: 'capital',
  merger: 'capital',
  strategic_investment: 'capital',
  funding: 'capital',
  strategic_partnership: 'partnership',
  technology_partnership: 'partnership',
  distribution: 'partnership',
  hardware_software_integration: 'partnership',
  enterprise_adoption: 'deployment',
  ai_infrastructure: 'deployment',
  other: 'other',
}
/** Tailwind classes per family (works in both themes). */
export const FAMILY_STYLE: Record<EventFamily, { dot: string; badge: string; label: string }> = {
  product: { dot: 'bg-cyan-400', badge: 'bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 ring-cyan-500/30', label: '產品' },
  capital: { dot: 'bg-amber-400', badge: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 ring-amber-500/30', label: '資本' },
  partnership: { dot: 'bg-violet-400', badge: 'bg-violet-500/10 text-violet-700 dark:text-violet-300 ring-violet-500/30', label: '合作' },
  deployment: { dot: 'bg-emerald-400', badge: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 ring-emerald-500/30', label: '導入／基礎設施' },
  other: { dot: 'bg-slate-400', badge: 'bg-slate-500/10 text-slate-700 dark:text-slate-300 ring-slate-500/30', label: '其他' },
}

export const STATUS_LABEL: Record<Status, string> = {
  rumor: '傳聞',
  announced: '已宣布',
  mou_signed: '簽署 MOU',
  agreement_signed: '簽署正式協議',
  deal_completed: '交易完成',
  product_released: '產品發布',
  commercially_available: '正式商用',
  terminated: '已終止',
  cancelled: '已取消',
}

export const COMPANY_TYPE_LABEL: Record<CompanyType, string> = {
  public_company: '上市櫃公司',
  private_company: '未上市公司',
  startup: '新創',
  subsidiary: '子公司',
  government: '政府機構',
  research_institute: '研究機構',
  nonprofit: '非營利組織',
  other: '其他',
}

export const ROLE_LABEL: Record<CompanyRole, string> = {
  primary: '主要公司',
  acquirer: '收購方',
  acquired: '被收購方',
  investor: '投資方',
  investee: '被投資方',
  partner: '合作方',
  customer: '客戶',
  supplier: '供應商',
  distributor: '代理商',
  other: '其他',
}

/** Label of a directed relationship, from the point of view of each side. */
export const RELATIONSHIP_LABEL: Record<RelationshipType, { name: string; asSource: string; asTarget: string }> = {
  investment: { name: '投資', asSource: '被投資方', asTarget: '投資方' },
  acquisition: { name: '收購', asSource: '被收購方', asTarget: '收購方' },
  merger: { name: '合併', asSource: '合併對象', asTarget: '合併對象' },
  parent_subsidiary: { name: '母子公司', asSource: '子公司', asTarget: '母公司' },
  joint_venture: { name: '合資', asSource: '合資夥伴', asTarget: '合資夥伴' },
  strategic_partnership: { name: '策略合作', asSource: '策略合作夥伴', asTarget: '策略合作夥伴' },
  technology_partnership: { name: '技術合作', asSource: '技術合作夥伴', asTarget: '技術合作夥伴' },
  supplier: { name: '供應關係', asSource: '客戶', asTarget: '技術供應商' },
  model_provider: { name: '模型供應', asSource: '模型使用方', asTarget: '模型供應商' },
  integration_partner: { name: '軟硬體整合', asSource: '整合夥伴', asTarget: '整合夥伴' },
  distribution: { name: '代理經銷', asSource: '原廠', asTarget: '代理商' },
  customer: { name: '客戶關係', asSource: '供應商', asTarget: '客戶' },
}

export const SOURCE_TYPE_LABEL: Record<SourceType, string> = {
  official: '官方資料',
  press_release: '新聞稿',
  news: '新聞報導',
  regulatory_filing: '公開資訊／申報',
  analyst_report: '研究報告',
  other: '其他',
}

export const DEPLOYMENT_LABEL: Record<Deployment, string> = {
  cloud: '雲端',
  saas: 'SaaS',
  on_premise: '地端',
  hybrid: '混合雲',
  edge: '邊緣',
  appliance: '一體機',
  device: '終端裝置',
  undisclosed: '未公開',
}

export const MODEL_ORIGIN_LABEL: Record<ModelOrigin | 'hybrid', string> = {
  in_house: '自研模型',
  third_party: '第三方模型',
  open_source: '開源模型',
  hybrid: '自研＋第三方',
  undisclosed: '未公開',
}

export const LIFECYCLE_LABEL: Record<string, string> = {
  announced: '已宣布',
  preview: '預覽',
  beta: 'Beta',
  ga: '正式上市',
  discontinued: '已停止',
  undisclosed: '未公開',
}
