// Types mirror schemas/*.schema.json. The JSON Schemas are the source of truth;
// keep these in sync when a schema changes.

export type ISODate = string // YYYY-MM-DD

export type SourceType = 'official' | 'press_release' | 'news' | 'regulatory_filing' | 'analyst_report' | 'other'

export interface Source {
  title: string
  publisher?: string | null
  url: string
  published_date?: ISODate | null
  accessed_date?: ISODate | null
  source_type: SourceType
  language?: string | null
}

export interface ImageRef {
  url: string
  alt: string
  credit: string
  source_url: string
  license?: string | null
}

export type Status =
  | 'rumor'
  | 'announced'
  | 'mou_signed'
  | 'agreement_signed'
  | 'deal_completed'
  | 'product_released'
  | 'commercially_available'
  | 'terminated'
  | 'cancelled'

export interface Coordinates {
  lat: number
  lng: number
}

export type CompanyType =
  | 'public_company'
  | 'private_company'
  | 'startup'
  | 'subsidiary'
  | 'government'
  | 'research_institute'
  | 'nonprofit'
  | 'other'

export interface Company {
  id: string
  name_zh: string | null
  name_en: string
  aliases?: string[]
  stock_code?: string | null
  exchange?: string | null
  headquarters: {
    country_code: string
    admin_area: string | null
    city: string | null
    address?: string | null
    coordinates: Coordinates | null
  }
  founded_year?: number | null
  company_type: CompanyType
  industry_ids: string[]
  /** industry-chain sub-category ids (optional; empty/missing = 待分類) */
  chain_category_ids?: string[]
  description?: string | null
  core_business?: string[]
  representative_products?: string[]
  target_customers?: string[]
  website?: string | null
  ai_positioning?: string | null
  strategy_analysis?: string | null
  logo?: ImageRef | null
  sources: Source[]
  demo?: boolean
  created_at: ISODate
  updated_at: ISODate
}

export type ModelOrigin = 'in_house' | 'third_party' | 'open_source' | 'undisclosed'
export type Deployment = 'cloud' | 'saas' | 'on_premise' | 'hybrid' | 'edge' | 'appliance' | 'device' | 'undisclosed'

export interface Product {
  id: string
  company_id: string
  name: string
  aliases?: string[]
  category_ids: string[]
  /** industry-chain sub-category ids describing this product's own role (optional) */
  chain_category_ids?: string[]
  description?: string | null
  /** full introduction (150–300 chars); falls back to description */
  product_overview?: string | null
  problems_solved?: string[]
  features?: string[]
  /** core features with explanations; preferred over `features` */
  feature_details?: FeatureDetail[]
  models?: { name: string; provider_company_id?: string | null; provider_name?: string | null; origin: ModelOrigin }[]
  model_origin?: 'in_house' | 'third_party' | 'hybrid' | 'undisclosed' | null
  architecture?: string | null
  /** beginner-level explanation of how it works (architecture = deeper) */
  technical_principle?: string | null
  technical_principle_basis?: PrincipleBasis | null
  /** simplified, sourced workflow; rendered as a flow diagram when ≥ 2 steps */
  workflow_steps?: WorkflowStep[]
  deployment?: Deployment[]
  hardware_requirements?: string | null
  target_customers?: string[]
  use_cases?: string[]
  /** hypothetical usage scenarios (always labelled 情境示例, never customer cases) */
  use_case_examples?: UseCaseExample[]
  business_model?: string | null
  competitor_product_ids?: string[]
  competitors?: string[]
  launch_date?: ISODate | null
  lifecycle?: 'announced' | 'preview' | 'beta' | 'ga' | 'discontinued' | 'undisclosed' | null
  official_url?: string | null
  images?: ImageRef[]
  /** spec fields that do not apply to this kind of product (≠ undisclosed) */
  not_applicable_fields?: NotApplicableField[]
  sources: Source[]
  demo?: boolean
  created_at: ISODate
  updated_at: ISODate
}
export interface FeatureDetail {
  name: string
  description: string
}
export interface WorkflowStep {
  title: string
  description: string
}
export interface UseCaseExample {
  title: string
  scenario: string
  application: string
  expected_outcome?: string | null
}
export type PrincipleBasis = 'official' | 'mixed' | 'general'
export type NotApplicableField =
  | 'problems_solved'
  | 'model_origin'
  | 'models'
  | 'deployment'
  | 'hardware_requirements'
  | 'target_customers'
  | 'business_model'
  | 'launch_date'
  | 'competitors'
  | 'architecture'
  | 'technical_principle'
  | 'workflow_steps'

export type EventType =
  | 'product_launch'
  | 'product_update'
  | 'acquisition'
  | 'merger'
  | 'strategic_investment'
  | 'funding'
  | 'strategic_partnership'
  | 'technology_partnership'
  | 'distribution'
  | 'hardware_software_integration'
  | 'enterprise_adoption'
  | 'ai_infrastructure'
  | 'research_milestone'
  | 'other'

export type CompanyRole =
  | 'primary'
  | 'acquirer'
  | 'acquired'
  | 'investor'
  | 'investee'
  | 'partner'
  | 'customer'
  | 'supplier'
  | 'distributor'
  | 'other'

export interface IndustryEvent {
  id: string
  title: string
  event_date: ISODate | null
  published_date: ISODate
  event_type: EventType
  company_ids: string[]
  company_roles?: { company_id: string; role: CompanyRole }[]
  product_ids?: string[]
  relationship_ids?: string[]
  summary: string
  company_context?: string | null
  product_details?: string | null
  technical_details?: string | null
  business_details?: string | null
  strategic_analysis?: string | null
  industry_analysis?: string | null
  status: Status
  amount?: number | null
  currency?: string | null
  tags?: string[]
  images?: ImageRef[]
  sources: Source[]
  demo?: boolean
  created_at: ISODate
  updated_at: ISODate
}

export type RelationshipType =
  | 'investment'
  | 'acquisition'
  | 'merger'
  | 'parent_subsidiary'
  | 'joint_venture'
  | 'strategic_partnership'
  | 'technology_partnership'
  | 'supplier'
  | 'model_provider'
  | 'integration_partner'
  | 'distribution'
  | 'customer'

export interface Relationship {
  id: string
  source_company_id: string
  target_company_id: string
  relationship_type: RelationshipType
  investor_kind?: 'company' | 'executive_personal' | 'fund' | null
  individual_name?: string | null
  event_ids: string[]
  product_ids?: string[]
  start_date?: ISODate | null
  end_date?: ISODate | null
  status: Status
  amount?: number | null
  currency?: string | null
  ownership_percent?: number | null
  description?: string | null
  strategic_analysis?: string | null
  sources?: Source[]
  demo?: boolean
  created_at: ISODate
  updated_at: ISODate
}

export interface DailyBrief {
  date: ISODate
  title?: string | null
  summary: string
  event_ids: string[]
  industry_analysis?: string | null
  demo?: boolean
  created_at: ISODate
  updated_at: ISODate
}

export interface IndustryGroup {
  id: string
  name_zh: string
  name_en: string
  color: string
}
export interface Industry {
  id: string
  name_zh: string
  name_en: string
  group_id: string
}
export interface ProductCategory {
  id: string
  name_zh: string
  name_en: string
  description?: string | null
}
/** Industry-chain dimension (separate from industry_groups/industries). */
export interface ChainGroup {
  id: string
  name_zh: string
  name_en: string
  description?: string | null
  sort_order: number
}
export interface ChainCategory {
  id: string
  group_id: string
  name_zh: string
  name_en: string
  description?: string | null
  sort_order: number
}
export interface Categories {
  industry_groups: IndustryGroup[]
  industries: Industry[]
  product_categories: ProductCategory[]
  industry_chain_groups?: ChainGroup[]
  industry_chain_categories?: ChainCategory[]
}

/** Generated by scripts/build-data.ts into public/generated/manifest.json */
export interface DataManifest {
  schema_version: number
  generated_at: string
  data_updated_at: ISODate | null
  demo: boolean
  counts: {
    companies: number
    products: number
    events: number
    relationships: number
    daily_briefs: number
    countries: number
  }
  latest_daily: ISODate | null
}

/** Generated bundle public/generated/db.json */
export interface Database {
  manifest: DataManifest
  categories: Categories
  companies: Company[]
  products: Product[]
  events: IndustryEvent[]
  relationships: Relationship[]
  daily: DailyBrief[]
}
