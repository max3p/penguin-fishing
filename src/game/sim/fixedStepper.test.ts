import { describe, expect, it } from 'vitest'
import { FixedStepper } from './fixedStepper'

const count = (s: FixedStepper, ms: number) => {
  let n = 0
  const alpha = s.advance(ms, () => n++)
  return { n, alpha }
}

describe('FixedStepper', () => {
  it('steps with dt = 1 / stepHz and returns the leftover as alpha', () => {
    const s = new FixedStepper(60, 100)
    const dts: number[] = []
    const alpha = s.advance(1000 / 60 + 1000 / 120, (dt) => dts.push(dt))
    expect(dts).toEqual([1 / 60])
    expect(alpha).toBeCloseTo(0.5, 9)
    expect(count(s, 1000 / 120)).toEqual({ n: 1, alpha: expect.closeTo(0, 6) as number })
  })

  it('accumulates small deltas', () => {
    const s = new FixedStepper(60, 100)
    expect(count(s, 5).n).toBe(0)
    expect(count(s, 5).n).toBe(0)
    const r = count(s, 10)
    expect(r.n).toBe(1)
    expect(r.alpha).toBeCloseTo((20 - 1000 / 60) / (1000 / 60), 9)
  })

  it('takes the exact number of steps for common refresh rates', () => {
    for (const fps of [30, 60, 75, 120, 144, 165, 240]) {
      const s = new FixedStepper(60, 100)
      let n = 0
      for (let i = 0; i < fps * 3; i++) s.advance(1000 / fps, () => n++)
      expect(n).toBe(180)
    }
  })

  it('alpha is always in [0, 1)', () => {
    const s = new FixedStepper(60, 100)
    for (let i = 0; i < 1000; i++) {
      const a = s.advance((i * 7.31) % 40, () => {})
      expect(a).toBeGreaterThanOrEqual(0)
      expect(a).toBeLessThan(1)
    }
  })

  it('clamps large frame deltas to maxFrameMs', () => {
    const s = new FixedStepper(60, 100)
    expect(count(s, 5000).n).toBe(6) // 100 ms = 6 steps
    expect(count(s, -50).n).toBe(0)
    expect(count(s, Number.NaN).n).toBe(0)
  })

  it('caps steps per advance and drops the backlog', () => {
    const s = new FixedStepper(240, 100) // 100 ms would be 24 steps
    expect(count(s, 100).n).toBe(8)
    expect(count(s, 0).n).toBe(0)
  })

  it('reset clears the accumulator', () => {
    const s = new FixedStepper(60, 100)
    s.advance(15, () => {})
    s.reset()
    expect(count(s, 5)).toEqual({ n: 0, alpha: 0.3 })
  })
})
