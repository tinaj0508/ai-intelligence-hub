import { describe, expect, it } from 'vitest'
import { clusterPoints } from '../src/utils/cluster'

describe('clusterPoints', () => {
  it('merges nearby points and keeps distant ones apart', () => {
    const c = clusterPoints(
      [
        { x: 0, y: 0, item: 'a' },
        { x: 5, y: 5, item: 'b' },
        { x: 100, y: 100, item: 'c' },
      ],
      20,
    )
    expect(c).toHaveLength(2)
    expect(c.find((k) => k.items.length === 2)?.coincident).toBe(false)
  })
  it('marks identical positions as coincident', () => {
    const c = clusterPoints(
      [
        { x: 10, y: 10, item: 1 },
        { x: 10, y: 10, item: 2 },
      ],
      20,
    )
    expect(c).toHaveLength(1)
    expect(c[0].coincident).toBe(true)
  })
})
