import { useEffect, useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, ExternalLink } from 'lucide-react'
import { useData, type DataIndex } from '../lib/db'
import { companyDisplayName, fmtDate, hostOf, safeUrl } from '../lib/format'
import { DEPLOYMENT_LABEL, LIFECYCLE_LABEL, MODEL_ORIGIN_LABEL, STATUS_LABEL } from '../lib/labels'
import { EventTypeBadge, SafeLink, SectionTitle, SourceList } from '../components/ui'
import { NotFound } from './NotFound'
import { ChainTags } from '../components/ChainTags'
import { WorkflowDiagram } from '../components/WorkflowDiagram'
import {
  PRINCIPLE_BASIS_LABEL,
  SPEC_LABEL,
  featuresOf,
  overviewOf,
  principleOf,
  productSections,
  specBuckets,
  useCasesOf,
  workflowOf,
  type ProductSection,
  type SpecKey,
} from '../lib/product'
import type { Product } from '../types/data'

const list = (xs?: string[] | null) => (xs && xs.length ? xs.join('、') : null)
const byDateDesc = (a: string | null | undefined, b: string | null | undefined) => (b ?? '').localeCompare(a ?? '')

export function ProductPage() {
  const { id = '' } = useParams()
  const idx = useData()
  const p = idx.product.get(id)
  if (!p) return <NotFound what="產品" />
  const co = idx.company.get(p.company_id)
  const events = [...(idx.eventsByProduct.get(p.id) ?? [])].sort((a, b) => byDateDesc(a.event_date ?? a.published_date, b.event_date ?? b.published_date))
  const sections = productSections(p)
  const has = (sid: string) => sections.some((s) => s.id === sid)
  const overview = overviewOf(p)
  const features = featuresOf(p)
  const principle = principleOf(p)
  const workflow = workflowOf(p)
  const useCases = useCasesOf(p)
  const specs = specBuckets(p)
  const lifecycle = p.lifecycle && p.lifecycle !== 'undisclosed' ? LIFECYCLE_LABEL[p.lifecycle] : null

  return (
    <div className="mx-auto max-w-6xl">
      <Link to="/products" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft size={14} /> AI 產品圖鑑
      </Link>

      {/* 4.1 頁首 */}
      <header className="mt-4 border-b border-line pb-5">
        {co && (
          <Link to={`/companies/${co.id}`} className="text-sm text-accent hover:underline">
            {companyDisplayName(co)}
          </Link>
        )}
        <h1 className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-2xl font-semibold">
          {p.name}
          {lifecycle && (
            <span className={`rounded-sm border px-1.5 py-px text-xs font-normal ${p.lifecycle === 'discontinued' ? 'border-line text-faint' : 'border-accent/50 text-accent'}`}>
              {lifecycle}
            </span>
          )}
        </h1>
        <div className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-2 text-sm">
          <span className="kicker">產品分類</span>
          <span className="flex flex-wrap gap-1.5">
            {p.category_ids.map((c) => (
              <Link key={c} to={`/products?category=${c}`} className="rounded-sm border border-line px-1.5 py-px text-xs text-muted hover:border-accent hover:text-ink">
                {idx.productCategory.get(c)?.name_zh ?? c}
              </Link>
            ))}
          </span>
        </div>
        <p className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
          <span className="kicker">產業鏈定位</span>
          <ChainTags ids={p.chain_category_ids ?? []} />
        </p>
        {p.official_url && (
          <SafeLink href={p.official_url} className="mt-3 inline-flex items-center gap-1 text-sm text-accent hover:underline">
            官方產品頁 · {hostOf(p.official_url)} <ExternalLink size={13} aria-hidden />
          </SafeLink>
        )}
      </header>

      <Toc sections={sections} variant="inline" />

      <div className="mt-6 lg:grid lg:grid-cols-[minmax(0,1fr)_168px] lg:gap-12">
        <div className="min-w-0 space-y-10">
          {/* 4.2 產品介紹 */}
          <Section id="overview" title="產品介紹">
            {overview.text ? (
              <p className="prose-text max-w-[68ch] text-[15px] leading-[1.9] text-ink/90">{overview.text}</p>
            ) : (
              <p className="text-sm text-faint">尚無產品說明。</p>
            )}
          </Section>

          {/* 4.3 核心功能 */}
          {has('features') && (
            <Section id="features" title="核心功能" count={features.items.length}>
              {features.detailed ? (
                <ul className="grid gap-3 md:grid-cols-2">
                  {features.items.map((f) => (
                    <li key={f.name} className="rounded-md border border-line bg-surface p-4">
                      <h3 className="text-sm font-semibold">{f.name}</h3>
                      <p className="prose-text mt-1.5 text-sm leading-relaxed text-muted">{f.description}</p>
                    </li>
                  ))}
                </ul>
              ) : (
                <>
                  <ul className="flex max-w-[68ch] flex-wrap gap-1.5">
                    {features.items.map((f) => (
                      <li key={f.name} className="rounded-sm border border-line px-2 py-0.5 text-sm">
                        {f.name}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2 text-xs text-faint">功能解說尚未補充，目前僅列出功能名稱。</p>
                </>
              )}
            </Section>
          )}

          {/* 4.4 技術原理 */}
          {has('principle') && (
            <Section id="principle" title="技術原理">
              {principle.text ? (
                <div className="max-w-[68ch] rounded-md border border-line border-l-2 border-l-accent bg-surface px-5 py-4">
                  {p.technical_principle_basis && (
                    <p className={`mb-3 text-xs ${p.technical_principle_basis === 'general' ? 'text-[var(--fam-capital)]' : 'text-faint'}`}>
                      {PRINCIPLE_BASIS_LABEL[p.technical_principle_basis]}
                    </p>
                  )}
                  <p className="prose-text text-[15px] leading-[1.9] text-ink/90">{principle.text}</p>
                </div>
              ) : (
                <p className="text-sm text-faint">
                  尚未整理此產品的技術原理解說。
                  {p.architecture && (
                    <>
                      可先參考「<JumpLink to="specs">深入技術架構</JumpLink>」。
                    </>
                  )}
                </p>
              )}
            </Section>
          )}

          {/* 4.5 運作流程圖 */}
          {workflow.length > 0 && (
            <Section id="workflow" title="運作流程">
              <WorkflowDiagram steps={workflow} />
            </Section>
          )}

          {/* 4.6 應用情境 */}
          {has('use-cases') && (
            <Section id="use-cases" title="應用情境">
              {useCases.examples.length > 0 ? (
                <>
                  <p className="mb-3 text-xs text-faint">以下為說明產品用途的情境示例，並非真實客戶導入案例；有來源的真實導入請見「發展時間軸」。</p>
                  <ul className="grid gap-3 md:grid-cols-2">
                    {useCases.examples.map((u) => (
                      <li key={u.title} className="flex flex-col rounded-md border border-line bg-surface p-4">
                        <div className="flex items-baseline justify-between gap-2">
                          <h3 className="text-sm font-semibold">{u.title}</h3>
                          <span className="shrink-0 rounded-sm border border-line px-1.5 py-px text-[11px] text-faint">情境示例</span>
                        </div>
                        <dl className="mt-2 space-y-2 text-sm">
                          <UseCaseRow label="需求情境">{u.scenario}</UseCaseRow>
                          <UseCaseRow label="產品如何應用">{u.application}</UseCaseRow>
                          {u.expected_outcome && <UseCaseRow label="預期產出">{u.expected_outcome}</UseCaseRow>}
                        </dl>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <ul className="max-w-[68ch] list-disc space-y-1 pl-5 text-sm marker:text-faint">
                  {useCases.plain.map((u) => (
                    <li key={u}>{u}</li>
                  ))}
                </ul>
              )}
            </Section>
          )}

          {/* 4.7 產品規格與深入技術架構 */}
          <Section id="specs" title="產品規格與深入技術架構">
            {specs.value.filter((k) => k !== 'architecture').length > 0 && (
              <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2 xl:grid-cols-3">
                {specs.value
                  .filter((k) => k !== 'architecture')
                  .map((k) => (
                    <div key={k} className="min-w-0 border-t border-line-soft pt-2">
                      <dt className="text-xs text-faint">{SPEC_LABEL[k]}</dt>
                      <dd className="mt-0.5 text-sm text-ink">
                        <SpecValue k={k} p={p} idx={idx} />
                      </dd>
                    </div>
                  ))}
              </dl>
            )}
            {p.architecture && (
              <div className="mt-6 max-w-[68ch]">
                <h3 className="mb-1.5 text-xs font-semibold text-faint">深入技術架構</h3>
                <p className="prose-text border-l-2 border-line pl-4 text-sm leading-[1.85]">{p.architecture}</p>
              </div>
            )}
            {(specs.na.length > 0 || specs.unknown.length > 0) && (
              <dl className="mt-5 space-y-1.5 border-t border-line-soft pt-3 text-xs">
                {specs.na.length > 0 && (
                  <div className="flex flex-wrap gap-x-2">
                    <dt className="shrink-0 font-semibold text-muted">不適用於此產品</dt>
                    <dd className="text-muted">{specs.na.map((k) => SPEC_LABEL[k]).join('、')}</dd>
                  </div>
                )}
                {specs.unknown.length > 0 && (
                  <div className="flex flex-wrap gap-x-2">
                    <dt className="shrink-0 font-semibold text-faint">未公開／尚未核實</dt>
                    <dd className="text-faint">{specs.unknown.map((k) => SPEC_LABEL[k]).join('、')}</dd>
                  </div>
                )}
              </dl>
            )}
          </Section>

          {(p.images?.length ?? 0) > 0 && (
            <div className="grid gap-3 sm:grid-cols-2">
              {p.images!.filter((img) => safeUrl(img.url)).map((img) => (
                <figure key={img.url} className="m-0 overflow-hidden border border-line">
                  <img src={img.url} alt={img.alt} loading="lazy" referrerPolicy="no-referrer" className="w-full bg-surface-2 object-contain" />
                  <figcaption className="px-3 py-2 text-xs text-faint">
                    {img.alt} · 來源：<SafeLink href={img.source_url} className="text-accent">{img.credit}</SafeLink>
                  </figcaption>
                </figure>
              ))}
            </div>
          )}

          {/* 4.8 產品發展時間軸 */}
          <Section id="timeline" title="產品發展時間軸" count={events.length}>
            {events.length === 0 ? (
              <p className="text-sm text-faint">尚無與此產品直接相關的事件。</p>
            ) : (
              <ol className="relative ml-1 border-l border-line">
                {events.map((e) => (
                  <li key={e.id} className="relative pb-5 pl-5 last:pb-0">
                    <span className="absolute top-[7px] -left-[4.5px] h-2 w-2 rounded-full border border-line bg-surface-2" aria-hidden />
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <time className="font-mono text-xs text-faint">{fmtDate(e.event_date ?? e.published_date)}</time>
                      <EventTypeBadge type={e.event_type} />
                      {e.status && <span className="text-xs text-faint">{STATUS_LABEL[e.status]}</span>}
                    </div>
                    <Link to={`/events/${e.id}`} className="mt-1 block text-sm hover:text-accent">
                      {e.title}
                    </Link>
                  </li>
                ))}
              </ol>
            )}
          </Section>

          {/* 4.9 資料來源 */}
          <Section id="sources" title="資料來源">
            <SourceList sources={p.sources} />
            <p className="mt-4 text-xs text-faint">
              最後更新 {fmtDate(p.updated_at)} · ID <code className="font-mono">{p.id}</code>
            </p>
          </Section>
        </div>

        <aside className="hidden lg:block">
          <Toc sections={sections} variant="side" />
        </aside>
      </div>
    </div>
  )
}

function Section({ id, title, count, children }: { id: string; title: string; count?: number; children: ReactNode }) {
  return (
    <section id={`p-${id}`} aria-labelledby={`p-${id}-h`} className="scroll-mt-20">
      <SectionTitle id={`p-${id}-h`} count={count}>
        {title}
      </SectionTitle>
      {children}
    </section>
  )
}

function UseCaseRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-faint">{label}</dt>
      <dd className="prose-text mt-0.5 leading-relaxed text-ink/85">{children}</dd>
    </div>
  )
}

function SpecValue({ k, p, idx }: { k: SpecKey; p: Product; idx: DataIndex }) {
  switch (k) {
    case 'problems_solved':
      return <>{list(p.problems_solved)}</>
    case 'model_origin':
      return <>{MODEL_ORIGIN_LABEL[p.model_origin!]}</>
    case 'models':
      return (
        <>
          {p.models!.map((m, i) => (
            <span key={i}>
              {i > 0 && '、'}
              {m.provider_company_id && idx.company.get(m.provider_company_id) ? (
                <Link to={`/companies/${m.provider_company_id}`} className="text-accent hover:underline">
                  {m.name}
                </Link>
              ) : (
                m.name
              )}
              <span className="text-faint">
                （{MODEL_ORIGIN_LABEL[m.origin]}
                {m.provider_name ? ` · ${m.provider_name}` : ''}）
              </span>
            </span>
          ))}
        </>
      )
    case 'deployment':
      return <>{p.deployment!.filter((d) => d !== 'undisclosed').map((d) => DEPLOYMENT_LABEL[d]).join('、')}</>
    case 'target_customers':
      return <>{list(p.target_customers)}</>
    case 'launch_date':
      return <>{fmtDate(p.launch_date)}</>
    case 'lifecycle':
      return <>{LIFECYCLE_LABEL[p.lifecycle!]}</>
    case 'competitors':
      return (
        <>
          {[
            ...(p.competitor_product_ids ?? []).map((cid) => (
              <Link key={cid} to={`/products/${cid}`} className="text-accent hover:underline">
                {idx.product.get(cid)?.name ?? cid}
              </Link>
            )),
            ...(p.competitors ?? []).map((n) => <span key={n}>{n}</span>),
          ].map((el, i) => (
            <span key={i}>
              {i > 0 && '、'}
              {el}
            </span>
          ))}
        </>
      )
    case 'hardware_requirements':
      return <span className="prose-text">{p.hardware_requirements}</span>
    case 'business_model':
      return <span className="prose-text">{p.business_model}</span>
    default:
      return null
  }
}

/** Scroll without touching the URL hash (HashRouter owns it). */
function jump(id: string) {
  const el = document.getElementById(`p-${id}`)
  if (!el) return
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
}

function JumpLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <button type="button" onClick={() => jump(to)} className="text-accent hover:underline">
      {children}
    </button>
  )
}

function useActiveSection(ids: string[]) {
  const [active, setActive] = useState(ids[0])
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return
    const els = ids.map((id) => document.getElementById(`p-${id}`)).filter(Boolean) as HTMLElement[]
    const io = new IntersectionObserver(
      (entries) => {
        const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (vis[0]) setActive(vis[0].target.id.slice(2))
      },
      { rootMargin: '-80px 0px -60% 0px' },
    )
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [ids.join('|')]) // eslint-disable-line react-hooks/exhaustive-deps
  return active
}

function Toc({ sections, variant }: { sections: ProductSection[]; variant: 'side' | 'inline' }) {
  if (variant === 'side') return <SideToc sections={sections} />
  return (
      <nav aria-label="頁內目錄" className="-mx-4 mt-3 overflow-x-auto px-4 lg:hidden">
        <ul className="flex gap-1.5 whitespace-nowrap">
          {sections.map((s) => (
            <li key={s.id}>
              <button type="button" onClick={() => jump(s.id)} className="rounded-sm border border-line px-2 py-1 text-xs text-muted hover:border-accent hover:text-ink">
                {s.label}
              </button>
            </li>
          ))}
        </ul>
      </nav>
  )
}

function SideToc({ sections }: { sections: ProductSection[] }) {
  const active = useActiveSection(sections.map((s) => s.id))
  return (
    <nav aria-label="頁內目錄（側欄）" className="sticky top-20">
      <p className="kicker mb-2">本頁內容</p>
      <ul className="space-y-0.5 border-l border-line">
        {sections.map((s) => (
          <li key={s.id}>
            <button
              type="button"
              onClick={() => jump(s.id)}
              aria-current={active === s.id ? 'location' : undefined}
              className={`-ml-px block w-full border-l py-1 pl-3 text-left text-sm ${active === s.id ? 'border-accent text-ink' : 'border-transparent text-muted hover:text-ink'}`}
            >
              {s.label}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  )
}
