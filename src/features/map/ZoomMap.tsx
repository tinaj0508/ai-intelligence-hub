import {
  useEffect,
  useMemo,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { Minus, Plus, RotateCcw } from "lucide-react";
import type { Company } from "../../types/data";
import { clusterPoints } from "../../utils/cluster";
import { companyDisplayName } from "../../lib/format";
import { PRECISION_LABEL, type Precision } from "./geo";
import { useZoom } from "./useZoom";

export interface Region {
  key: string;
  d: string;
  label: string;
  count: number;
  selected: boolean;
}
export interface MapPoint {
  company: Company;
  x: number;
  y: number;
  precision: Precision;
}
export interface MapLabel {
  key: string;
  x: number;
  y: number;
  text: string;
  /** higher wins when labels collide */
  priority: number;
  /** screen-pixel vertical offset (e.g. to sit below a marker) */
  offset?: number;
}
export interface MapPreset {
  id: string;
  label: string;
  /** [[x0,y0],[x1,y1]] in un-zoomed svg coordinates */
  bounds: [[number, number], [number, number]];
}

interface Props {
  w: number;
  h: number;
  ariaLabel: string;
  regions: Region[];
  points: MapPoint[];
  labels?: MapLabel[];
  presets?: MapPreset[];
  selectedId?: string | null;
  colorOf: (c: Company) => string;
  onRegion: (key: string) => void;
  onCompany: (c: Company) => void;
  scaleExtent?: [number, number];
  /** drawn in fixed (un-zoomed) coordinates on top of the map, e.g. island insets */
  fixedLayer?: ReactNode;
  className?: string;
}

const keyActivate = (fn: () => void) => (e: KeyboardEvent) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    fn();
  }
};

const LABEL_PX = 11;

export function ZoomMap({
  w,
  h,
  ariaLabel,
  regions,
  points,
  labels = [],
  presets,
  selectedId,
  colorOf,
  onRegion,
  onCompany,
  scaleExtent = [1, 12],
  fixedLayer,
  className,
}: Props) {
  const { ref, transform: t, controls } = useZoom(scaleExtent, { w, h });
  const [hover, setHover] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null); // spiderfied cluster key
  const maxCount = Math.max(1, ...regions.map((r) => r.count));
  const k = t.k;

  // collapse an expanded cluster whenever the zoom level changes
  useEffect(() => setExpanded(null), [k]);

  const clusters = useMemo(() => {
    const scaled = points.map((p) => ({ x: p.x * k, y: p.y * k, item: p }));
    return clusterPoints(scaled, 20).map((c) => ({
      ...c,
      x: c.x / k,
      y: c.y / k,
      key: c.items.map((i) => i.company.id).join("|"),
    }));
  }, [points, k]);

  // Greedy label placement in screen space: show as many as fit without overlapping.
  const visibleLabels = useMemo(() => {
    const placed: [number, number, number, number][] = [];
    const out: MapLabel[] = [];
    for (const l of [...labels].sort((a, b) => b.priority - a.priority)) {
      const lw = l.text.length * LABEL_PX + 6;
      const lh = LABEL_PX + 6;
      const x0 = l.x * k - lw / 2;
      const y0 = l.y * k + (l.offset ?? 0) - lh / 2;
      if (
        placed.some(
          ([a, b, c, d]) => x0 < c && x0 + lw > a && y0 < d && y0 + lh > b,
        )
      )
        continue;
      placed.push([x0, y0, x0 + lw, y0 + lh]);
      out.push(l);
    }
    return out;
  }, [labels, k]);

  const activate = (c: (typeof clusters)[number]) => {
    if (c.items.length === 1) return onCompany(c.items[0].company);
    if (c.coincident || k >= scaleExtent[1] * 0.8)
      return setExpanded(expanded === c.key ? null : c.key);
    controls.focus(c.x, c.y, Math.min(scaleExtent[1], k * 2.6));
  };

  const focusBounds = ([[x0, y0], [x1, y1]]: MapPreset["bounds"]) => {
    const s = Math.min(
      scaleExtent[1],
      0.82 / Math.max((x1 - x0) / w, (y1 - y0) / h),
    );
    controls.focus((x0 + x1) / 2, (y0 + y1) / 2, Math.max(1, s));
  };

  const sw = 0.6 / k;

  const marker = (p: MapPoint, x: number, y: number, key: string) => {
    const color = colorOf(p.company);
    const selected = p.company.id === selectedId;
    const isHover = hover === key;
    const r = 5.5 / k;
    const label = `${companyDisplayName(p.company)}｜${PRECISION_LABEL[p.precision]}`;
    return (
      <g
        key={key}
        transform={`translate(${x},${y})`}
        role="button"
        tabIndex={0}
        aria-label={`預覽 ${label}`}
        aria-pressed={selected}
        onClick={(e) => {
          e.stopPropagation();
          onCompany(p.company);
        }}
        onKeyDown={keyActivate(() => onCompany(p.company))}
        onMouseEnter={() => setHover(key)}
        onMouseLeave={() => setHover(null)}
        onFocus={() => setHover(key)}
        onBlur={() => setHover(null)}
        style={{ cursor: "pointer", outline: "none" }}
      >
        <circle r={r * 2.6} fill="transparent" />
        {p.precision !== "exact" && (
          <circle
            r={r * 1.9}
            fill="none"
            stroke={color}
            strokeOpacity={0.55}
            strokeWidth={1 / k}
            strokeDasharray={`${2 / k} ${2 / k}`}
          />
        )}
        {selected && (
          <circle
            r={r * 2.3}
            fill="none"
            stroke="var(--accent)"
            strokeWidth={2 / k}
          />
        )}
        <circle
          r={r * (isHover || selected ? 1.2 : 1)}
          fill={color}
          stroke="var(--bg)"
          strokeWidth={1.5 / k}
        />
        {isHover && <Tip k={k} r={r} text={label} />}
      </g>
    );
  };

  return (
    <div className={`flex h-full w-full flex-col ${className ?? ""}`}>
      {presets && presets.length > 0 && (
        <div
          className="flex shrink-0 flex-wrap items-center gap-1 border-b border-line bg-surface px-2 py-1.5"
          role="group"
          aria-label="快速定位區域"
        >
          <span className="mr-1 text-[11px] text-faint">快速定位</span>
          {presets.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => focusBounds(p.bounds)}
              className="rounded-sm border border-line px-1.5 py-px text-[11px] text-muted hover:border-accent hover:text-ink"
            >
              {p.label}
            </button>
          ))}
        </div>
      )}
      <div className="relative min-h-0 flex-1">
        <svg
          ref={ref}
          viewBox={`0 0 ${w} ${h}`}
          className="map-svg block h-full w-full cursor-grab active:cursor-grabbing"
          role="group"
          aria-label={ariaLabel}
        >
          <rect
            width={w}
            height={h}
            fill="var(--map-ocean)"
            onClick={() => setExpanded(null)}
          />
          <g transform={t.toString()}>
            {regions.map((r) => {
              const has = r.count > 0;
              const fill = r.selected
                ? "var(--map-active)"
                : has
                  ? "var(--accent)"
                  : hover === `r:${r.key}`
                    ? "var(--map-land-hover)"
                    : "var(--map-land)";
              const fillOpacity = r.selected
                ? 0.42
                : has
                  ? 0.14 + 0.26 * (r.count / maxCount)
                  : 1;
              return (
                <path
                  key={r.key}
                  d={r.d}
                  className="map-region"
                  fill={fill}
                  fillOpacity={fillOpacity}
                  stroke={r.selected ? "var(--accent)" : "var(--map-stroke)"}
                  strokeWidth={r.selected ? sw * 2.4 : sw}
                  strokeLinejoin="round"
                  onClick={() => {
                    setExpanded(null);
                    onRegion(r.key);
                  }}
                  onMouseEnter={() => setHover(`r:${r.key}`)}
                  onMouseLeave={() => setHover(null)}
                  tabIndex={has ? 0 : -1}
                  role={has ? "button" : undefined}
                  aria-label={has ? `${r.label}：${r.count} 家企業` : undefined}
                  aria-pressed={has ? r.selected : undefined}
                  onKeyDown={
                    has ? keyActivate(() => onRegion(r.key)) : undefined
                  }
                  style={{ cursor: "pointer", outline: "none" }}
                >
                  <title>
                    {has ? `${r.label}（${r.count} 家企業）` : r.label}
                  </title>
                </path>
              );
            })}
            {visibleLabels.map((l) => (
              <text
                key={l.key}
                x={l.x}
                y={l.y + (l.offset ?? 0) / k}
                textAnchor="middle"
                dy="0.35em"
                fontSize={LABEL_PX / k}
                fill="var(--map-label)"
                stroke="var(--map-ocean)"
                strokeOpacity={0.6}
                strokeWidth={2.5 / k}
                paintOrder="stroke"
                pointerEvents="none"
                letterSpacing={0.5 / k}
              >
                {l.text}
              </text>
            ))}
            {clusters.map((c) => {
              if (c.items.length === 1)
                return marker(c.items[0], c.x, c.y, c.key);
              const n = c.items.length;
              if (expanded === c.key) {
                // spiderfy: fan the companies out around the shared point
                const ring = (16 + n * 2.2) / k;
                return (
                  <g key={c.key}>
                    <circle
                      cx={c.x}
                      cy={c.y}
                      r={ring + 9 / k}
                      fill="var(--bg)"
                      fillOpacity={0.72}
                      stroke="var(--border)"
                      strokeWidth={1 / k}
                    />
                    {c.items.map((p, i) => {
                      const a = (i / n) * Math.PI * 2 - Math.PI / 2;
                      const x = c.x + Math.cos(a) * ring;
                      const y = c.y + Math.sin(a) * ring;
                      return (
                        <g key={p.company.id}>
                          <line
                            x1={c.x}
                            y1={c.y}
                            x2={x}
                            y2={y}
                            stroke="var(--faint)"
                            strokeWidth={0.8 / k}
                          />
                          {marker(p, x, y, `${c.key}#${p.company.id}`)}
                        </g>
                      );
                    })}
                    <circle cx={c.x} cy={c.y} r={2 / k} fill="var(--faint)" />
                  </g>
                );
              }
              const r = (8 + Math.min(9, Math.log2(n) * 3)) / k;
              const isHover = hover === c.key;
              const names =
                c.items
                  .slice(0, 4)
                  .map((i) => companyDisplayName(i.company))
                  .join("、") + (n > 4 ? "…" : "");
              const hasSelected = c.items.some(
                (i) => i.company.id === selectedId,
              );
              return (
                <g
                  key={c.key}
                  transform={`translate(${c.x},${c.y})`}
                  role="button"
                  tabIndex={0}
                  aria-label={`${n} 家企業：${names}。按下展開`}
                  onClick={(e) => {
                    e.stopPropagation();
                    activate(c);
                  }}
                  onKeyDown={keyActivate(() => activate(c))}
                  onMouseEnter={() => setHover(c.key)}
                  onMouseLeave={() => setHover(null)}
                  onFocus={() => setHover(c.key)}
                  onBlur={() => setHover(null)}
                  style={{ cursor: "pointer", outline: "none" }}
                >
                  {hasSelected && (
                    <circle
                      r={r + 4 / k}
                      fill="none"
                      stroke="var(--accent)"
                      strokeWidth={2 / k}
                    />
                  )}
                  <circle
                    r={r}
                    fill="var(--surface-3)"
                    stroke="var(--accent)"
                    strokeWidth={1.2 / k}
                  />
                  <text
                    textAnchor="middle"
                    dy="0.35em"
                    fontSize={10.5 / k}
                    fontWeight={700}
                    fill="var(--text)"
                    pointerEvents="none"
                    className="num"
                  >
                    {n}
                  </text>
                  {isHover && <Tip k={k} r={r} text={`${n} 家：${names}`} />}
                </g>
              );
            })}
          </g>
          {fixedLayer}
        </svg>

        <div className="absolute right-2 bottom-2 flex flex-col overflow-hidden rounded-md border border-line bg-bg/90">
          <button
            type="button"
            className="p-1.5 text-muted hover:text-ink"
            onClick={controls.zoomIn}
            aria-label="放大地圖"
          >
            <Plus size={15} />
          </button>
          <button
            type="button"
            className="border-t border-line p-1.5 text-muted hover:text-ink"
            onClick={controls.zoomOut}
            aria-label="縮小地圖"
          >
            <Minus size={15} />
          </button>
          <button
            type="button"
            className="border-t border-line p-1.5 text-muted hover:text-ink"
            onClick={() => {
              setExpanded(null);
              controls.reset();
            }}
            aria-label="重設地圖"
          >
            <RotateCcw size={13} />
          </button>
        </div>
      </div>
    </div>
  );
}

function Tip({ k, r, text }: { k: number; r: number; text: string }) {
  const t = text.length > 26 ? `${text.slice(0, 25)}…` : text;
  return (
    <g
      pointerEvents="none"
      transform={`translate(${r + 6 / k},${-r - 6 / k}) scale(${1 / k})`}
    >
      <rect
        x={-5}
        y={-15}
        rx={2}
        width={Math.min(330, t.length * 12 + 10)}
        height={21}
        fill="var(--surface)"
        stroke="var(--border)"
      />
      <text x={0} y={0} fontSize={12} fill="var(--text)">
        {t}
      </text>
    </g>
  );
}
