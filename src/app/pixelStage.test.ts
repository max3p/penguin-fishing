import { describe, expect, it } from 'vitest'
import { computeStageLayout } from './pixelStage'

describe('computeStageLayout', () => {
  it('uses the largest whole scale that fits and centres on whole pixels', () => {
    // 1920x1080 @1x: 1080 / 300 = 3.6 -> 3
    expect(computeStageLayout(1920, 1080, 1)).toEqual({ px: 3, exact: true, left: 360, top: 90 })
  })

  it('counts whole DEVICE pixels on high-DPI screens', () => {
    // 1280x720 CSS @1.5: 720*1.5/300 = 3.6 -> 3 device px = 2 CSS px per art px
    const layout = computeStageLayout(1280, 720, 1.5)
    expect(layout.px).toBe(2)
    expect(layout.exact).toBe(true)
    expect((layout.left * 1.5) % 1).toBe(0)
    expect((layout.top * 1.5) % 1).toBe(0)
  })

  it('allows scales that are fractional in CSS px but whole in device px', () => {
    // 800x600 @1.25: 1.25*2 = 2.5 -> 2 device px = 1.6 CSS px
    expect(computeStageLayout(800, 600, 1.25).px).toBeCloseTo(1.6, 10)
  })

  it('falls back to a fractional fit when the viewport is smaller than the art', () => {
    const layout = computeStageLayout(300, 200, 1)
    expect(layout.exact).toBe(false)
    expect(layout.px).toBeCloseTo(0.6667, 3)
  })
})
