import { Link } from 'react-router-dom'
import { useData } from '../lib/db'

/**
 * "大分類 › 細分類" links for a set of industry-chain sub-category ids,
 * grouped by their parent group. Renders 「待分類」 when empty.
 */
export function ChainTags({ ids, emptyText = '待分類' }: { ids: Iterable<string>; emptyText?: string }) {
  const { chain } = useData()
  const set = new Set(ids)
  const groups = chain.groups
    .map((g) => ({ g, cats: (chain.catsByGroup.get(g.id) ?? []).filter((c) => set.has(c.id)) }))
    .filter((x) => x.cats.length)
  if (!groups.length) return <span className="text-faint">{emptyText}</span>
  return (
    <span className="inline-flex flex-wrap gap-x-4 gap-y-1">
      {groups.map(({ g, cats }) => (
        <span key={g.id} className="inline-flex flex-wrap items-baseline gap-x-1">
          <Link to={`/industry-chain/${g.id}`} className="text-muted hover:text-accent">
            {g.name_zh}
          </Link>
          <span className="text-faint" aria-hidden>
            ›
          </span>
          {cats.map((c, i) => (
            <span key={c.id}>
              {i > 0 && <span className="text-faint">、</span>}
              <Link to={`/industry-chain/${g.id}/${c.id}`} className="hover:text-accent">
                {c.name_zh}
              </Link>
            </span>
          ))}
        </span>
      ))}
    </span>
  )
}
