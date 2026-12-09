import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, X } from "lucide-react";
import type { Company } from "../types/data";
import { useData } from "../lib/db";
import { companyDisplayName, countryName, fmtDate, hqLabel } from "../lib/format";
import { EventTypeBadge } from "./ui";

const INITIAL = 5;

export type PreviewPlacement = "map-left" | "map-right" | "page";

/**
 * Quick look at a company's AI timeline without leaving the current view
 * (geo map, industry-chain page).
 * Desktop: "map-*" floats inside the (relative) map area; "page" docks to the
 * right edge of the viewport. Mobile: bottom sheet.
 * The full profile opens in a new tab so zoom, pan and filters are untouched.
 * Kept free of map/atlas imports so non-map pages don't pull in geometry.
 */
export function CompanyPreview({
  company,
  onClose,
  placement,
  locationNote,
}: {
  company: Company;
  onClose: () => void;
  placement: PreviewPlacement;
  /** e.g. map precision ("概略位置（縣市代表點）"); omitted on non-map pages */
  locationNote?: string | null;
}) {
  const idx = useData();
  const [showAll, setShowAll] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const body = useRef<HTMLDivElement>(null);

  // reset when switching company; move focus to the heading for keyboard/screen-reader users
  useEffect(() => {
    setShowAll(false);
    body.current?.scrollTo({ top: 0 });
    heading.current?.focus({ preventScroll: true });
  }, [company.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const events = [...(idx.eventsByCompany.get(company.id) ?? [])].sort((a, b) =>
    (b.event_date ?? b.published_date).localeCompare(
      a.event_date ?? a.published_date,
    ),
  );
  const shown = showAll ? events : events.slice(0, INITIAL);
  const industries = company.industry_ids
    .map((i) => idx.industry.get(i)?.name_zh ?? i)
    .join("／");
  // Hash route of the current page → works on GitHub Pages under any sub-path.
  const profileHref = `${window.location.pathname}#/companies/${company.id}`;

  return (
    <>
      {/* mobile: dim the page behind the sheet; tap to close */}
      <div
        className="fixed inset-0 z-40 bg-black/40 lg:hidden"
        onClick={onClose}
        aria-hidden
      />
      <section
        aria-labelledby="preview-title"
        className={[
          "sheet-in z-50 flex flex-col overflow-hidden border border-line bg-surface",
          // mobile: bottom sheet above the bottom nav
          "fixed inset-x-0 bottom-[calc(56px+env(safe-area-inset-bottom))] max-h-[70dvh] rounded-t-lg border-b-0",
          placement === "page"
            ? // desktop: docked panel at the right edge, below the header
              "lg:z-30 lg:inset-x-auto lg:top-[4.25rem] lg:right-4 lg:bottom-4 lg:max-h-none lg:w-[420px] lg:rounded-md lg:border-b"
            : // desktop: floating panel inside the map area
              "lg:absolute lg:inset-x-auto lg:top-0 lg:bottom-0 lg:max-h-none lg:w-[min(420px,58%)] lg:rounded-md lg:border-b",
          placement === "map-right" ? "lg:right-0" : placement === "map-left" ? "lg:left-0" : "",
        ].join(" ")}
        style={{ boxShadow: "var(--shadow-pop)" }}
      >
        <div
          className="mx-auto mt-1.5 h-1 w-10 rounded-full bg-surface-3 lg:hidden"
          aria-hidden
        />
        <header className="flex items-start gap-3 border-b border-line px-4 pt-3 pb-3">
          <span
            className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-[1px]"
            style={{ background: idx.companyColor(company) }}
            aria-hidden
          />
          <div className="min-w-0 flex-1">
            <h3
              id="preview-title"
              ref={heading}
              tabIndex={-1}
              className="text-lg leading-tight font-semibold outline-none"
            >
              {companyDisplayName(company)}
            </h3>
            {company.name_zh && (
              <p className="text-sm text-muted">{company.name_en}</p>
            )}
            <dl className="mt-1.5 space-y-0.5 text-xs text-muted">
              <div className="flex gap-2">
                <dt className="w-12 shrink-0 text-faint">產業</dt>
                <dd>{industries}</dd>
              </div>
              <div className="flex gap-2">
                <dt className="w-12 shrink-0 text-faint">總公司</dt>
                <dd>
                  {hqLabel(company, countryName)}
                  {locationNote && (
                    <span className="ml-1.5 text-faint">{locationNote}</span>
                  )}
                </dd>
              </div>
            </dl>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="-mt-1 -mr-1 rounded-md p-1.5 text-muted hover:bg-surface-2 hover:text-ink"
            aria-label="關閉預覽（Esc）"
          >
            <X size={18} />
          </button>
        </header>

        <div
          ref={body}
          className="scrollbar-thin min-h-0 flex-1 overflow-y-auto px-4 py-3"
        >
          <div className="mb-3 flex items-baseline justify-between">
            <h4 className="kicker">AI 發展時間軸</h4>
            <span className="num text-xs text-faint">
              {events.length} 則事件
            </span>
          </div>
          {events.length === 0 ? (
            <p className="border border-dashed border-line px-3 py-6 text-center text-sm text-faint">
              尚無已收錄的 AI 布局事件
            </p>
          ) : (
            <ol className="relative">
              {shown.map((e, i) => {
                const d = e.event_date ?? e.published_date;
                return (
                  <li
                    key={e.id}
                    className="relative grid grid-cols-[64px_1fr] gap-3 pb-4 last:pb-0"
                  >
                    <time
                      className="num pt-px text-right text-xs text-muted"
                      dateTime={d}
                    >
                      {fmtDate(d).slice(0, 7).replace("/", ".")}
                    </time>
                    <div className="relative border-l border-line pl-4">
                      <span
                        className="absolute top-1.5 -left-[4.5px] h-2 w-2 rounded-full border border-surface bg-accent"
                        aria-hidden
                      />
                      {i === shown.length - 1 && (
                        <span
                          className="absolute top-3.5 -left-px h-full w-px bg-surface"
                          aria-hidden
                        />
                      )}
                      <EventTypeBadge type={e.event_type} />
                      <p className="mt-0.5 text-sm leading-snug font-medium">
                        {e.title}
                      </p>
                      <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-muted">
                        {e.summary}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
          {events.length > INITIAL && (
            <button
              type="button"
              onClick={() => setShowAll(!showAll)}
              className="mt-3 ml-[76px] text-xs font-medium text-accent hover:underline"
            >
              {showAll ? "收合" : `顯示全部 ${events.length} 則`}
            </button>
          )}
        </div>

        <footer className="flex items-center justify-end border-t border-line px-4 py-2.5">
          <a
            href={profileHref}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-primary"
          >
            查看完整企業檔案
            <ArrowUpRight size={15} aria-hidden />
            <span className="sr-only">（在新分頁開啟）</span>
          </a>
        </footer>
      </section>
    </>
  );
}
