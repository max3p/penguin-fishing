import { describe, expect, it } from 'vitest'
import { hashSeed, mulberry32, pickWeighted, randRange } from './rng'
import { fbm1D, latticeValue, valueNoise1D } from './noise'

describe('mulberry32', () => {
  it('is deterministic for a seed and returns floats in [0, 1)', () => {
    const a = mulberry32(42)
    const b = mulberry32(42)
    for (let i = 0; i < 1000; i++) {
      const v = a()
      expect(v).toBe(b())
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThan(1)
    }
  })

  it('produces different sequences for different seeds', () => {
    const a = mulberry32(1)
    const b = mulberry32(2)
    const sa = Array.from({ length: 8 }, () => a())
    const sb = Array.from({ length: 8 }, () => b())
    expect(sa).not.toEqual(sb)
  })

  it('has a roughly uniform mean', () => {
    const r = mulberry32(7)
    let sum = 0
    const n = 20000
    for (let i = 0; i < n; i++) sum += r()
    expect(sum / n).toBeGreaterThan(0.48)
    expect(sum / n).toBeLessThan(0.52)
  })
})

describe('hashSeed', () => {
  it('is deterministic and returns an unsigned 32-bit int', () => {
    expect(hashSeed(1, 2, 3)).toBe(hashSeed(1, 2, 3))
    const h = hashSeed(123, -5)
    expect(Number.isInteger(h)).toBe(true)
    expect(h).toBeGreaterThanOrEqual(0)
    expect(h).toBeLessThan(2 ** 32)
  })

  it('mixes order, arity and adjacent values', () => {
    expect(hashSeed(1, 2)).not.toBe(hashSeed(2, 1))
    expect(hashSeed(1)).not.toBe(hashSeed(1, 0))
    const seen = new Set<number>()
    for (let i = 0; i < 1000; i++) seen.add(hashSeed(99, i))
    expect(seen.size).toBe(1000)
  })

  it('spreads adjacent inputs over the whole range (avalanche)', () => {
    let low = 0
    for (let i = 0; i < 1000; i++) if (hashSeed(5, i) < 2 ** 31) low++
    expect(low).toBeGreaterThan(430)
    expect(low).toBeLessThan(570)
  })
})

describe('randRange', () => {
  it('stays within [min, max)', () => {
    const r = mulberry32(3)
    for (let i = 0; i < 1000; i++) {
      const v = randRange(r, -2, 5)
      expect(v).toBeGreaterThanOrEqual(-2)
      expect(v).toBeLessThan(5)
    }
  })
})

describe('pickWeighted', () => {
  it('returns undefined for empty lists and all-zero weights', () => {
    const r = mulberry32(1)
    expect(pickWeighted(r, [], () => 1)).toBeUndefined()
    expect(pickWeighted(r, ['a', 'b'], () => 0)).toBeUndefined()
  })

  it('never picks zero-weight items', () => {
    const r = mulberry32(1)
    for (let i = 0; i < 500; i++)
      expect(pickWeighted(r, ['a', 'b', 'c'], (x) => (x === 'b' ? 1 : 0))).toBe('b')
  })

  it('picks roughly in proportion to the weights', () => {
    const items = [
      { id: 'a', w: 6 },
      { id: 'b', w: 3 },
      { id: 'c', w: 1 },
    ]
    const r = mulberry32(2024)
    const counts: Record<string, number> = { a: 0, b: 0, c: 0 }
    const n = 50000
    for (let i = 0; i < n; i++) counts[pickWeighted(r, items, (x) => x.w)!.id]++
    expect(counts.a / n).toBeCloseTo(0.6, 1)
    expect(counts.b / n).toBeCloseTo(0.3, 1)
    expect(counts.c / n).toBeCloseTo(0.1, 1)
    expect(Math.abs(counts.a / n - 0.6)).toBeLessThan(0.015)
    expect(Math.abs(counts.c / n - 0.1)).toBeLessThan(0.015)
  })
})

describe('value noise', () => {
  it('is deterministic, in [0, 1], and hits the lattice at integers', () => {
    for (let i = -50; i < 50; i++) {
      const x = i * 0.37
      const v = valueNoise1D(11, x)
      expect(v).toBe(valueNoise1D(11, x))
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThanOrEqual(1)
    }
    expect(valueNoise1D(11, 4)).toBeCloseTo(latticeValue(11, 4), 12)
    expect(valueNoise1D(11, -3)).toBeCloseTo(latticeValue(11, -3), 12)
  })

  it('is continuous (quintic interpolation, max slope 1.875 per unit)', () => {
    const dx = 0.01
    for (let x = -20; x < 20; x += dx) {
      expect(Math.abs(valueNoise1D(5, x + dx) - valueNoise1D(5, x))).toBeLessThanOrEqual(1.875 * dx + 1e-9)
    }
  })

  it('fbm stays in [0, 1] and depends on the seed', () => {
    let diff = 0
    for (let x = 0; x < 100; x += 0.5) {
      const v = fbm1D(1, x, { octaves: 5 })
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThanOrEqual(1)
      diff += Math.abs(v - fbm1D(2, x, { octaves: 5 }))
    }
    expect(diff).toBeGreaterThan(1)
  })
})
