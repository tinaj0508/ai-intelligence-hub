import { ArrowDown, ArrowRight } from 'lucide-react'
import type { WorkflowStep } from '../types/data'

/**
 * Simplified product workflow, drawn only from `workflow_steps` in the JSON
 * (array order). Horizontal on wide screens when the steps fit, otherwise a
 * vertical flow; always vertical on phones.
 */
export function WorkflowDiagram({ steps }: { steps: WorkflowStep[] }) {
  if (steps.length < 2) return null
  const horizontal = steps.length <= 4
  return (
    <figure className="m-0">
      <ol
        aria-label="簡化運作流程步驟"
        className={horizontal ? 'flex flex-col gap-0 lg:flex-row lg:items-stretch' : 'flex flex-col gap-0'}
      >
        {steps.map((s, i) => {
          const last = i === steps.length - 1
          return (
            <li key={i} className={horizontal ? 'flex flex-col lg:min-w-0 lg:flex-1 lg:flex-row lg:items-center' : 'flex flex-col'}>
              <div className="flex min-w-0 flex-1 gap-3 rounded-md border border-line bg-surface p-3 lg:self-stretch">
                <span className="num flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-accent/60 text-xs text-accent" aria-hidden>
                  {i + 1}
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-semibold leading-6">
                    <span className="sr-only">步驟 {i + 1}：</span>
                    {s.title}
                  </div>
                  <p className="prose-text mt-0.5 text-sm leading-relaxed text-muted">{s.description}</p>
                </div>
              </div>
              {!last && (
                <span className={`flex justify-center py-1 text-faint ${horizontal ? 'lg:px-1.5 lg:py-0' : ''}`} aria-hidden>
                  <ArrowDown size={16} className={horizontal ? 'lg:hidden' : ''} />
                  {horizontal && <ArrowRight size={16} className="hidden lg:block" />}
                </span>
              )}
            </li>
          )
        })}
      </ol>
      <figcaption className="mt-2 text-xs text-faint">簡化運作流程：依公開資料整理的主要步驟，並非原廠完整架構圖。</figcaption>
    </figure>
  )
}
