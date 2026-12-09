import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Search } from 'lucide-react'
import { KIND_LABEL, useSearchIndex, type SearchKind } from '../features/search/useSearch'
import { fmtDate } from '../lib/format'
import { EmptyState } from '../components/ui'

const KINDS: SearchKind[] = ['company', 'product', 'event']

export function SearchPage() {
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const kind = (params.get('type') as SearchKind | null) ?? null
  const { search } = useSearchIndex()
  const results = useMemo(() => search(q, 200), [search, q])
  const shown = kind ? results.filter((r) => r.kind === kind) : results
  const count = (k: SearchKind) => results.filter((r) => r.kind === k).length
  const update = (next: Record<string, string>) => {
    const p = new URLSearchParams(params)
    for (const [k, v] of Object.entries(next)) v ? p.set(k, v) : p.delete(k)
    setParams(p, { replace: true })
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">全站搜尋</h1>
      <form role="search" onSubmit={(e) => e.preventDefault()} className="relative">
        <label htmlFor="search-page-input" className="sr-only">搜尋關鍵字</label>
        <Search size={18} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-faint" aria-hidden />
        <input
          id="search-page-input"
          type="search"
          autoFocus
          value={q}
          onChange={(e) => update({ q: e.target.value })}
          placeholder="公司名稱、股票代號、產品、技術、新聞關鍵字"
          className="h-12 w-full rounded-xl border border-line bg-surface pr-4 pl-11 text-base focus:border-accent focus:outline-none"
        />
      </form>
      {q.trim() && (
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="結果類型">
          <button type="button" onClick={() => update({ type: '' })} aria-pressed={!kind} className={`rounded-lg px-2.5 py-1 text-sm ${!kind ? 'bg-accent-soft text-accent' : 'text-muted'}`}>
            全部 {results.length}
          </button>
          {KINDS.map((k) => (
            <button key={k} type="button" onClick={() => update({ type: k })} aria-pressed={kind === k} className={`rounded-lg px-2.5 py-1 text-sm ${kind === k ? 'bg-accent-soft text-accent' : 'text-muted'}`}>
              {KIND_LABEL[k]} {count(k)}
            </button>
          ))}
        </div>
      )}
      {!q.trim() && <p className="text-sm text-faint">搜尋在瀏覽器端執行，不會將關鍵字傳送到任何伺服器。</p>}
      {q.trim() && shown.length === 0 && <EmptyState title={`找不到符合「${q}」的資料`}>試試英文名稱、股票代號或技術關鍵字。</EmptyState>}
      <ul className="space-y-2">
        {shown.map((r) => (
          <li key={`${r.kind}:${r.id}`}>
            <Link to={r.href} className="block rounded-xl border border-line bg-surface p-3.5 hover:border-accent/60">
              <div className="flex items-center gap-2 text-xs text-faint">
                <span className="rounded bg-surface-2 px-1.5 py-0.5">{KIND_LABEL[r.kind]}</span>
                {r.date && r.kind === 'event' && <span className="font-mono">{fmtDate(r.date)}</span>}
                <span className="truncate">{r.subtitle}</span>
              </div>
              <div className="mt-1 font-medium">{r.title}</div>
              {r.text && <p className="mt-0.5 line-clamp-2 text-sm text-muted">{r.text}</p>}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
