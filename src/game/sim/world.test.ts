import { describe, expect, it } from 'vitest'
import { AREA_ORDER, AREAS } from '../config/areas'
import { TUNING } from '../config/tuning'
import { toPx, WATER_LEVEL_Y, WORLD_WIDTH } from '../units'
import { createWorld, MIN_PASSAGE_PX } from './world'

const STEP = TUNING.world.sampleStepPx
const SCAN_PX = 20000

describe('createWorld', () => {
  it('converts the depth limit to px', () => {
    expect(createWorld(AREAS.frostbite_bay, 150).depthLimitPx).toBe(toPx(150))
  })

  it('is deterministic and stateless (sampling order does not matter)', () => {
    const a = createWorld(AREAS.shattered_glacier, 250)
    const b = createWorld(AREAS.shattered_glacier, 250)
    const ys = Array.from({ length: 150 }, (_, i) => i * 37)
    const forward = ys.map((y) => a.wallsAt(y))
    const backward = [...ys]
      .reverse()
      .map((y) => b.wallsAt(y))
      .reverse()
    expect(backward).toEqual(forward)
  })

  it('differs between areas and between the two sides', () => {
    const a = createWorld(AREAS.shattered_glacier, 250)
    const b = createWorld(AREAS.coral_shallows, 250)
    let sideDiff = 0
    let areaDiff = 0
    for (let y = 1000; y < 6000; y += 50) {
      const w = a.wallsAt(y)
      sideDiff += Math.abs(w.left - (WORLD_WIDTH - w.right))
      areaDiff += Math.abs(w.left - b.wallsAt(y).left)
    }
    expect(sideDiff).toBeGreaterThan(500)
    expect(areaDiff).toBeGreaterThan(500)
  })

  it('has zero thickness at and above the surface', () => {
    for (const id of AREA_ORDER) {
      const w = createWorld(AREAS[id], AREAS[id].depthLimitM)
      expect(w.wallsAt(WATER_LEVEL_Y)).toEqual({ left: 0, right: WORLD_WIDTH })
      expect(w.wallsAt(WATER_LEVEL_Y - 100)).toEqual({ left: 0, right: WORLD_WIDTH })
      const near = w.wallsAt(WATER_LEVEL_Y + 1)
      expect(near.left).toBeLessThan(0.1)
      expect(WORLD_WIDTH - near.right).toBeLessThan(0.1)
    }
  })

  it('reaches the configured thickness range below the surface ease', () => {
    for (const id of AREA_ORDER) {
      const { minWallPx, maxWallPx } = AREAS[id].terrain
      const w = createWorld(AREAS[id], AREAS[id].depthLimitM)
      for (let y = toPx(TUNING.world.surfaceEaseM); y < SCAN_PX; y += 97) {
        const { left, right } = w.wallsAt(WATER_LEVEL_Y + y)
        expect(left).toBeGreaterThanOrEqual(minWallPx - 1e-9)
        expect(left).toBeLessThanOrEqual(maxWallPx + 1e-9)
        expect(WORLD_WIDTH - right).toBeGreaterThanOrEqual(minWallPx - 1e-9)
      }
    }
  })

  it.each(AREA_ORDER)('%s: keeps a passage of at least 240 px down to 20,000 px', (id) => {
    const w = createWorld(AREAS[id], AREAS[id].depthLimitM)
    for (let y = 0; y <= SCAN_PX; y += 4) {
      const { left, right } = w.wallsAt(WATER_LEVEL_Y + y)
      expect(right - left).toBeGreaterThanOrEqual(MIN_PASSAGE_PX - 1e-9)
    }
  })

  it.each(AREA_ORDER)('%s: walls are smooth, not white-noise sawtooth', (id) => {
    const w = createWorld(AREAS[id], AREAS[id].depthLimitM)
    const diffs: number[] = []
    let prev = w.wallsAt(WATER_LEVEL_Y)
    let prevD = 0
    let extrema = 0
    for (let y = STEP; y <= SCAN_PX; y += STEP) {
      const cur = w.wallsAt(WATER_LEVEL_Y + y)
      const d = cur.left - prev.left
      diffs.push(Math.abs(d), Math.abs(cur.right - prev.right))
      if (d * prevD < 0) extrema++
      prevD = d
      prev = cur
    }
    diffs.sort((a, b) => a - b)
    const mean = diffs.reduce((s, d) => s + d, 0) / diffs.length
    const p95 = diffs[Math.floor(diffs.length * 0.95)]
    // Typical adjacent samples differ by a couple of px; the steepest stretches stay bounded even in
    // the roughest area (Abyssal Trench: 130 px of thickness range over a 150 px wavelength).
    expect(mean).toBeLessThan(4)
    expect(p95).toBeLessThan(6.5)
    expect(diffs[diffs.length - 1]).toBeLessThan(12)
    // White noise turns direction on ~2/3 of samples; smooth caves rarely do.
    expect(extrema / (SCAN_PX / STEP)).toBeLessThan(0.12)
  })

  it('clampX keeps x inside the open water with padding', () => {
    const w = createWorld(AREAS.deep_ocean, 900)
    for (let y = 100; y < 10000; y += 123) {
      const { left, right } = w.wallsAt(y)
      expect(w.clampX(-50, y)).toBeCloseTo(left + TUNING.fish.wallPaddingPx, 9)
      expect(w.clampX(5000, y, 20)).toBeCloseTo(right - 20, 9)
      const mid = (left + right) / 2
      expect(w.clampX(mid, y)).toBe(mid)
    }
  })
})
