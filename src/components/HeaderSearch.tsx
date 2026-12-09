import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search } from 'lucide-react'
import { KIND_LABEL, useSearchIndex } from '../features/search/useSearch'

export function HeaderSearch() {
  const { search } = useSearchIndex()
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const navigate = useNavigate()
  const box = useRef<HTMLDivElement>(null)
  const results = search(q, 8)

  useEffect(() => {
    const onDoc = (e: MouseEvent) => box.current && !box.current.contains(e.target as Node) && setOpen(false)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '/' && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement)) {
        e.preventDefault()
        box.current?.querySelector('input')?.focus()
      }
    }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [])

  const go = (href: string) => {
    setOpen(false)
    setQ('')
    navigate(href)
  }

  return (
    <div ref={box} className="relative w-full max-w-md">
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault()
          if (results[active] && open) go(results[active].href)
          else if (q.trim()) go(`/search?q=${encodeURIComponent(q.trim())}`)
        }}
      >
        <label htmlFor="global-search" className="sr-only">
          搜尋企業、產品、新聞
        </label>
        <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-faint" aria-hidden />
        <input
          id="global-search"
          type="search"
          autoComplete="off"
          value={q}
          placeholder="搜尋企業、產品、新聞…  /"
          onChange={(e) => {
            setQ(e.target.value)
            setOpen(true)
            setActive(0)
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault()
              setActive((a) => Math.min(a + 1, results.length - 1))
            } else if (e.key === 'ArrowUp') {
              e.preventDefault()
              setActive((a) => Math.max(a - 1, 0))
            } else if (e.key === 'Escape') setOpen(false)
          }}
          role="combobox"
          aria-expanded={open && results.length > 0}
          aria-controls="global-search-results"
          aria-activedescendant={open && results[active] ? `gsr-${active}` : undefined}
          className="h-9 w-full rounded-md border border-line bg-surface pr-3 pl-9 text-sm text-ink placeholder:text-faint focus:border-accent focus:outline-none"
        />
      </form>
      {open && q.trim() && (
        <ul id="global-search-results" role="listbox" style={{ boxShadow: 'var(--shadow-pop)' }} className="absolute inset-x-0 top-full z-50 mt-1 max-h-[60vh] overflow-y-auto rounded-md border border-line bg-surface p-1">
          {results.length === 0 && <li className="px-3 py-2.5 text-sm text-faint">找不到符合「{q}」的資料</li>}
          {results.map((r, i) => (
            <li
              key={`${r.kind}:${r.id}`}
              id={`gsr-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseEnter={() => setActive(i)}
              onMouseDown={(e) => {
                e.preventDefault()
                go(r.href)
              }}
              className={`flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 ${i === active ? 'bg-surface-2' : ''}`}
            >
              <span className="w-16 shrink-0 text-[11px] text-faint">{KIND_LABEL[r.kind]}</span>
              <span className="min-w-0">
                <span className="block truncate text-sm">{r.title}</span>
                {r.subtitle && <span className="block truncate text-xs text-faint">{r.subtitle}</span>}
              </span>
            </li>
          ))}
          {results.length > 0 && (
            <li
              role="option"
              aria-selected={false}
              onMouseDown={(e) => {
                e.preventDefault()
                go(`/search?q=${encodeURIComponent(q.trim())}`)
              }}
              className="cursor-pointer border-t border-line px-3 py-2 text-xs text-accent"
            >
              查看全部搜尋結果 →
            </li>
          )}
        </ul>
      )}
    </div>
  )
}
