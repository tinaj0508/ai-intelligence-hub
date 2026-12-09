// Greedy grid-hash clustering of screen-space points. Pure and framework-free (unit tested).
export interface Pt<T> {
  x: number
  y: number
  item: T
}
export interface Cluster<T> {
  x: number
  y: number
  items: T[]
  /** true when every item sits at exactly the same point (zooming cannot separate them) */
  coincident: boolean
}

export function clusterPoints<T>(pts: Pt<T>[], radius: number): Cluster<T>[] {
  if (radius <= 0) return pts.map((p) => ({ x: p.x, y: p.y, items: [p.item], coincident: true }))
  const clusters: (Cluster<T> & { sx: number; sy: number; fx: number; fy: number })[] = []
  const grid = new Map<string, number[]>()
  const cellKey = (cx: number, cy: number) => `${cx},${cy}`
  for (const p of pts) {
    const cx = Math.floor(p.x / radius)
    const cy = Math.floor(p.y / radius)
    let best = -1
    let bestD = radius * radius
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++)
        for (const idx of grid.get(cellKey(cx + dx, cy + dy)) ?? []) {
          const c = clusters[idx]
          const d = (c.x - p.x) ** 2 + (c.y - p.y) ** 2
          if (d <= bestD) {
            bestD = d
            best = idx
          }
        }
    if (best >= 0) {
      const c = clusters[best]
      c.items.push(p.item)
      c.sx += p.x
      c.sy += p.y
      c.x = c.sx / c.items.length
      c.y = c.sy / c.items.length
      if (p.x !== c.fx || p.y !== c.fy) c.coincident = false
    } else {
      clusters.push({ x: p.x, y: p.y, sx: p.x, sy: p.y, fx: p.x, fy: p.y, items: [p.item], coincident: true })
      const k = cellKey(cx, cy)
      grid.set(k, [...(grid.get(k) ?? []), clusters.length - 1])
    }
  }
  return clusters.map(({ x, y, items, coincident }) => ({ x, y, items, coincident }))
}
