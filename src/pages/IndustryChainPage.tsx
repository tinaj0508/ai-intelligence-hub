import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown } from 'lucide-react'
import { useData, type DataIndex } from '../lib/db'
import { companiesInScope, groupNo, productsInScope, scopeCats } from '../lib/chain'
import { companyDisplayName } from '../lib/format'
import type { ChainGroup } from '../types/data'
import { EmptyState, PageHeader } from '../components/ui'

const REPRESENTATIVES = 4

interface GroupSummary {
  group: ChainGroup
  companies: number
  products: number
  subs: { id: string; name: string; companies: number; products: number }[]
  reps: { id: string; name: string }[]
}

function summarize(idx: DataIndex): GroupSummary[] {
  const { chain } = idx
  return chain.groups.map((group) => {
    const cats = scopeCats(chain, group.id)
    const companyIds = companiesInScope(chain, cats)
    // representative: companies that tag themselves first, then by recorded events
    const reps = [...companyIds]
      .map((id) => idx.company.get(id)!)
      .filter(Boolean)
      .sort((a, b) => {
        const da = cats.some((c) => chain.directCompaniesByCat.get(c)?.has(a.id)) ? 1 : 0
        const db_ = cats.some((c) => chain.directCompaniesByCat.get(c)?.has(b.id)) ? 1 : 0
        return (
          db_ - da ||
          (idx.eventsByCompany.get(b.id)?.length ?? 0) - (idx.eventsByCompany.get(a.id)?.length ?? 0) ||
          companyDisplayName(a).localeCompare(companyDisplayName(b), 'zh-Hant')
        )
      })
      .slice(0, REPRESENTATIVES)
      .map((c) => ({ id: c.id, name: companyDisplayName(c) }))
    return {
      group,
      companies: companyIds.size,
      products: productsInScope(chain, cats).size,
      subs: (chain.catsByGroup.get(group.id) ?? []).map((c) => ({
        id: c.id,
        name: c.name_zh,
        companies: chain.companiesByCat.get(c.id)?.size ?? 0,
        products: chain.productsByCat.get(c.id)?.size ?? 0,
      })),
      reps,
    }
  })
}

export function IndustryChainPage() {
  const idx = useData()
  const { chain } = idx
  const groups = useMemo(() => summarize(idx), [idx])
  const totalCompanies = idx.db.companies.length
  const totalProducts = idx.db.products.length
  const classifiedCompanies = totalCompanies - chain.unclassifiedCompanies.length
  const classifiedProducts = totalProducts - chain.unclassifiedProducts.length

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI 產業鏈地圖"
        aside={
          <dl className="flex gap-5 text-sm">
            <Stat label="已分類企業" value={classifiedCompanies} total={totalCompanies} />
            <Stat label="已分類產品" value={classifiedProducts} total={totalProducts} />
          </dl>
        }
      >
        依產業角色與技術領域瀏覽企業、產品與產業事件。此為產業知識架構，不代表 AI 系統須依序經過各階段。
      </PageHeader>

      {chain.groups.length === 0 ? (
        <EmptyState title="尚未定義產業鏈分類">請於 data/categories.json 新增 industry_chain_groups 與 industry_chain_categories。</EmptyState>
      ) : (
        <ol className="-mt-6" aria-label="產業鏈大分類">
          {groups.map((g) => (
            <GroupRow key={g.group.id} g={g} />
          ))}
        </ol>
      )}

      <p className="text-xs text-faint">
        同一家企業可同時屬於多個分類，因此各分類的企業數不可相加；全站企業總數依不重複企業計算（共 <span className="num">{totalCompanies}</span> 家）。
        企業被歸入某分類的依據為：企業本身標記該分類，或其旗下產品標記該分類。
      </p>

      <Unclassified />
    </div>
  )
}

function Stat({ label, value, total }: { label: string; value: number; total: number }) {
  return (
    <div className="flex items-baseline gap-1.5">
      <dt className="text-xs text-faint">{label}</dt>
      <dd className="num">
        <span className="text-ink">{value}</span>
        <span className="text-faint"> / {total}</span>
      </dd>
    </div>
  )
}

function GroupRow({ g }: { g: GroupSummary }) {
  const [open, setOpen] = useState(false)
  const href = `/industry-chain/${g.group.id}`
  const bodyId = `chain-${g.group.id}`
  const counts = (
    <span className="num text-xs text-muted">
      企業 <span className="text-ink">{g.companies}</span> · 產品 <span className="text-ink">{g.products}</span>
    </span>
  )

  return (
    <li className="border-b border-line">
      {/* mobile: collapsible header */}
      <button
        type="button"
        className="flex w-full items-center gap-3 py-3 text-left lg:hidden"
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={() => setOpen(!open)}
      >
        <span className="num w-7 shrink-0 text-sm text-accent">{groupNo(g.group)}</span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{g.group.name_zh}</span>
          <span className="block text-xs text-faint">{g.group.name_en}</span>
        </span>
        {counts}
        <ChevronDown size={16} className={`shrink-0 text-faint transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>

      <div
        id={bodyId}
        className={`${open ? 'block' : 'hidden'} pb-4 pl-10 lg:grid lg:grid-cols-[56px_minmax(0,1fr)_minmax(0,1.5fr)_128px] lg:gap-6 lg:py-5 lg:pl-0`}
      >
        <div className="num hidden pt-0.5 text-lg text-accent lg:block" aria-hidden>
          {groupNo(g.group)}
        </div>
        <div className="min-w-0">
          <h2 className="hidden lg:block">
            <Link to={href} className="text-lg font-semibold hover:text-accent">
              {g.group.name_zh}
            </Link>
            <span className="ml-2 text-sm text-faint">{g.group.name_en}</span>
          </h2>
          {g.group.description && <p className="text-sm leading-relaxed text-muted lg:mt-1">{g.group.description}</p>}
        </div>
        <div className="mt-3 min-w-0 lg:mt-0">
          <ul className="flex flex-wrap gap-1.5" aria-label={`${g.group.name_zh}細分類`}>
            {g.subs.map((s) => (
              <li key={s.id}>
                <Link
                  to={`${href}/${s.id}`}
                  className={`inline-flex h-7 items-center gap-1.5 rounded-sm border px-2 text-xs hover:border-accent hover:text-ink ${s.companies || s.products ? 'border-line text-ink' : 'border-line-soft text-faint'}`}
                >
                  {s.name}
                  <span className="num text-faint">{s.companies}</span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-faint">
            {g.reps.length ? (
              <>
                代表企業：
                {g.reps.map((r, i) => (
                  <span key={r.id}>
                    {i > 0 && '、'}
                    <Link to={`/companies/${r.id}`} className="text-muted hover:text-accent">
                      {r.name}
                    </Link>
                  </span>
                ))}
              </>
            ) : (
              '尚無已標記的企業'
            )}
          </p>
        </div>
        <div className="mt-3 flex items-center justify-between gap-3 lg:mt-0 lg:flex-col lg:items-end lg:justify-start">
          <span className="hidden lg:inline">{counts}</span>
          <Link to={href} className="link text-sm whitespace-nowrap" aria-label={`瀏覽${g.group.name_zh}`}>
            瀏覽分類 →
          </Link>
        </div>
      </div>
    </li>
  )
}

function Unclassified() {
  const idx = useData()
  const { unclassifiedCompanies: cos, unclassifiedProducts: prods } = idx.chain
  if (!cos.length && !prods.length) return null
  return (
    <section aria-labelledby="unclassified-title" className="border-t border-line pt-4">
      <h2 id="unclassified-title" className="kicker">
        待分類
      </h2>
      <p className="mt-1 text-sm text-muted">
        <span className="num text-ink">{cos.length}</span> 家企業、<span className="num text-ink">{prods.length}</span> 項產品尚未完成產業鏈標記。
        未標記的資料不會被自動歸類，仍可在企業知識庫與 AI 產品頁正常瀏覽。
      </p>
      {cos.length > 0 && (
        <details className="mt-2 text-sm">
          <summary className="cursor-pointer text-muted hover:text-ink">顯示待分類企業</summary>
          <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
            {[...cos]
              .sort((a, b) => companyDisplayName(a).localeCompare(companyDisplayName(b), 'zh-Hant'))
              .map((c) => (
                <li key={c.id}>
                  <Link to={`/companies/${c.id}`} className="text-muted hover:text-accent">
                    {companyDisplayName(c)}
                  </Link>
                </li>
              ))}
          </ul>
        </details>
      )}
    </section>
  )
}
