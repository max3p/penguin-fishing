import { describe, expect, it } from 'vitest'
import { findCatch } from './collision'
import type { FishState } from './types'

const fish = (over: Partial<FishState>): FishState => ({
  id: 1,
  species: 'herring',
  x: 0,
  y: 0,
  prevX: 0,
  prevY: 0,
  dir: -1,
  speedPx: 40,
  lengthPx: 40,
  weightKg: 0.5,
  value: 4,
  bobPhase: 0,
  hitboxW: 40,
  hitboxH: 16,
  scaredMs: 0,
  ...over,
})

describe('findCatch', () => {
  const hook = { x: 100, y: 100, sizePx: 10 }

  it('detects AABB overlap using the fish hitbox, not a square frame', () => {
    // Horizontal reach: (10 + 40) / 2 = 25; vertical reach: (10 + 16) / 2 = 13.
    expect(findCatch(hook, [fish({ x: 124, y: 100 })])?.id).toBe(1)
    expect(findCatch(hook, [fish({ x: 125.5, y: 100 })])).toBeNull()
    expect(findCatch(hook, [fish({ x: 100, y: 112 })])?.id).toBe(1)
    expect(findCatch(hook, [fish({ x: 100, y: 114 })])).toBeNull()
  })

  it('returns the closest overlapping fish', () => {
    const far = fish({ id: 1, x: 120, y: 100 })
    const near = fish({ id: 2, x: 95, y: 102 })
    const outside = fish({ id: 3, x: 300, y: 100 })
    expect(findCatch(hook, [far, near, outside])?.id).toBe(2)
    expect(findCatch(hook, new Map([[1, far]]).values())?.id).toBe(1)
  })

  it('skips scared fish', () => {
    const scared = fish({ id: 1, x: 100, y: 100, scaredMs: 100 })
    const other = fish({ id: 2, x: 115, y: 100 })
    expect(findCatch(hook, [scared])).toBeNull()
    expect(findCatch(hook, [scared, other])?.id).toBe(2)
  })

  it('returns null for no fish', () => {
    expect(findCatch(hook, [])).toBeNull()
  })
})
