import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, ExternalLink } from 'lucide-react'
import { useData } from '../lib/db'
import { companyDisplayName, fmtDate, hostOf, safeUrl } from '../lib/format'
import { DEPLOYMENT_LABEL, LIFECYCLE_LABEL, MODEL_ORIGIN_LABEL } from '../lib/labels'
import { EventTypeBadge, Field, SafeLink, SectionTitle, SourceList } from '../components/ui'
import { NotFound } from './NotFound'
import { ChainTags } from '../components/ChainTags'

const list = (xs?: string[] | null) => (xs && xs.length ? xs.join('、') : null)

export function ProductPage() {
  const { id = '' } = useParams()
  const idx = useData()
  const p = idx.product.get(id)
  if (!p) return <NotFound what="產品" />
  const co = idx.company.get(p.company_id)
  const events = idx.eventsByProduct.get(p.id) ?? []

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <Link to="/products" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft size={14} /> AI 產品圖鑑
      </Link>
      <header className="border-b border-line pb-5">
        {co && (
          <Link to={`/companies/${co.id}`} className="text-sm text-accent hover:underline">
            {companyDisplayName(co)}
          </Link>
        )}
        <h1 className="mt-1 text-2xl font-semibold">{p.name}</h1>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {p.category_ids.map((c) => (
            <Link key={c} to={`/products?category=${c}`} className="rounded-sm border border-line px-1.5 py-px text-xs text-muted hover:border-accent hover:text-ink">
              {idx.productCategory.get(c)?.name_zh ?? c}
            </Link>
          ))}
        </div>
        <p className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
          <span className="kicker">產業鏈定位</span>
          <ChainTags ids={p.chain_category_ids ?? []} />
        </p>
        {p.description ? <p className="prose-text mt-4 leading-relaxed">{p.description}</p> : <p className="mt-4 text-faint">尚無產品說明。</p>}
        {p.official_url && (
          <SafeLink href={p.official_url} className="mt-3 inline-flex items-center gap-1 text-sm text-accent hover:underline">
            官方產品頁 · {hostOf(p.official_url)} <ExternalLink size={13} aria-hidden />
          </SafeLink>
        )}
      </header>

      <section>
        <SectionTitle>產品規格與定位</SectionTitle>
        <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="解決的企業問題" unknown={!list(p.problems_solved)}>{list(p.problems_solved)}</Field>
          <Field label="核心功能" unknown={!list(p.features)}>{list(p.features)}</Field>
          <Field label="自研／第三方模型" unknown={!p.model_origin || p.model_origin === 'undisclosed'}>{p.model_origin && MODEL_ORIGIN_LABEL[p.model_origin]}</Field>
          <Field label="底層 AI 模型" unknown={!p.models?.length}>
            {p.models?.map((m, i) => (
              <span key={i}>
                {i > 0 && '、'}
                {m.provider_company_id && idx.company.get(m.provider_company_id) ? (
                  <Link to={`/companies/${m.provider_company_id}`} className="text-accent hover:underline">{m.name}</Link>
                ) : (
                  m.name
                )}
                <span className="text-faint">（{MODEL_ORIGIN_LABEL[m.origin]}{m.provider_name ? ` · ${m.provider_name}` : ''}）</span>
              </span>
            ))}
          </Field>
          <Field label="部署方式" unknown={!p.deployment?.length || p.deployment.every((d) => d === 'undisclosed')}>{p.deployment?.map((d) => DEPLOYMENT_LABEL[d]).join('、')}</Field>
          <Field label="軟硬體需求" unknown={!p.hardware_requirements}>{p.hardware_requirements}</Field>
          <Field label="主要客群" unknown={!list(p.target_customers)}>{list(p.target_customers)}</Field>
          <Field label="應用場景" unknown={!list(p.use_cases)}>{list(p.use_cases)}</Field>
          <Field label="商業模式" unknown={!p.business_model}>{p.business_model}</Field>
          <Field label="發布日期" unknown={!p.launch_date}>{fmtDate(p.launch_date)}</Field>
          <Field label="產品狀態" unknown={!p.lifecycle}>{p.lifecycle && LIFECYCLE_LABEL[p.lifecycle]}</Field>
          <Field label="競爭產品" unknown={!(p.competitor_product_ids?.length || p.competitors?.length)}>
            {[
              ...(p.competitor_product_ids ?? []).map((cid) => (
                <Link key={cid} to={`/products/${cid}`} className="text-accent hover:underline">{idx.product.get(cid)?.name ?? cid}</Link>
              )),
              ...(p.competitors ?? []).map((n) => <span key={n}>{n}</span>),
            ].map((el, i) => (
              <span key={i}>{i > 0 && '、'}{el}</span>
            ))}
          </Field>
        </dl>
        {p.architecture && (
          <div className="mt-5 border-l-2 border-line pl-4">
            <div className="mb-1 text-xs font-semibold text-faint">技術架構</div>
            <p className="prose-text text-sm leading-relaxed">{p.architecture}</p>
          </div>
        )}
      </section>

      {(p.images?.length ?? 0) > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
          {p.images!.filter((img) => safeUrl(img.url)).map((img) => (
            <figure key={img.url} className="m-0 overflow-hidden border border-line">
              <img src={img.url} alt={img.alt} loading="lazy" referrerPolicy="no-referrer" className="w-full bg-surface-2 object-contain" />
              <figcaption className="px-3 py-2 text-xs text-faint">{img.alt} · 來源：<SafeLink href={img.source_url} className="text-accent">{img.credit}</SafeLink></figcaption>
            </figure>
          ))}
        </div>
      )}

      <section>
        <SectionTitle>相關新聞與歷史事件</SectionTitle>
        {events.length === 0 ? (
          <p className="text-sm text-faint">尚無相關事件。</p>
        ) : (
          <ul className="divide-y divide-line">
            {events.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5">
                <time className="font-mono text-xs text-faint">{fmtDate(e.event_date ?? e.published_date)}</time>
                <EventTypeBadge type={e.event_type} />
                <Link to={`/events/${e.id}`} className="min-w-0 flex-1 text-sm hover:text-accent">{e.title}</Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <SectionTitle>資料來源</SectionTitle>
        <SourceList sources={p.sources} />
        <p className="mt-4 text-xs text-faint">最後更新 {fmtDate(p.updated_at)} · ID <code className="font-mono">{p.id}</code></p>
      </section>
    </div>
  )
}
