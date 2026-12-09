import { useEffect, useMemo, useRef, useState } from 'react'
import { select } from 'd3-selection'
import { zoom, zoomIdentity, type ZoomTransform, type ZoomBehavior } from 'd3-zoom'

/** d3-zoom bound to an <svg>; returns the current transform and button controls. */
export function useZoom(scaleExtent: [number, number], size: { w: number; h: number }) {
  const ref = useRef<SVGSVGElement | null>(null)
  const [t, setT] = useState<ZoomTransform>(zoomIdentity)
  const behavior = useMemo<ZoomBehavior<SVGSVGElement, unknown>>(
    () =>
      zoom<SVGSVGElement, unknown>()
        .scaleExtent(scaleExtent)
        .translateExtent([
          [-size.w * 0.1, -size.h * 0.1],
          [size.w * 1.1, size.h * 1.1],
        ])
        .on('zoom', (e) => setT(e.transform)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scaleExtent[0], scaleExtent[1], size.w, size.h],
  )
  useEffect(() => {
    if (!ref.current) return
    const sel = select(ref.current)
    sel.call(behavior).on('dblclick.zoom', null)
    return () => {
      sel.on('.zoom', null)
    }
  }, [behavior])

  const controls = useMemo(
    () => ({
      zoomIn: () => ref.current && select(ref.current).call(behavior.scaleBy, 1.6),
      zoomOut: () => ref.current && select(ref.current).call(behavior.scaleBy, 1 / 1.6),
      reset: () => ref.current && select(ref.current).call(behavior.transform, zoomIdentity),
      /** centre point (x,y in un-zoomed svg coords) at scale k */
      focus: (x: number, y: number, k: number) =>
        ref.current &&
        select(ref.current).call(
          behavior.transform,
          zoomIdentity.translate(size.w / 2, size.h / 2).scale(k).translate(-x, -y),
        ),
    }),
    [behavior, size.w, size.h],
  )
  return { ref, transform: t, controls }
}
