import { describe, expect, it } from 'vitest'
import { AREAS, type AreaDef } from '../config/areas'
import { SPECIES, SPECIES_IDS } from '../config/species'
import { TUNING } from '../config/tuning'
import { toMeters, toPx, WATER_LEVEL_Y } from '../units'
import { findCatch } from './collision'
import { createFishPopulation, rollFishStats } from './fish'
import { chunkOfId, expectedPerChunk } from './chunks'
import { mulberry32 } from './rng'
import type { FishModel, FishState, WorldModel } from './types'
import { createWorld } from './world'

const DT = 1 / TUNING.sim.stepHz
const VIEW_H = 600

const viewAt = (top: number) => ({ top, bottom: top + VIEW_H })

function checkInBounds(f: FishState, world: WorldModel) {
  const { left, right } = world.wallsAt(f.y)
  expect(f.x - f.hitboxW / 2).toBeGreaterThanOrEqual(left - 1e-6)
  expect(f.x + f.hitboxW / 2).toBeLessThanOrEqual(right + 1e-6)
  expect(f.y - WATER_LEVEL_Y).toBeLessThan(world.depthLimitPx)
  expect(f.y - WATER_LEVEL_Y).toBeGreaterThan(0)
}

const snapshot = (pop: FishModel) =>
  [...pop.fish.values()].map((f) => ({ id: f.id, species: f.species, weightKg: f.weightKg, x: f.x, y: f.y }))

describe('rollFishStats', () => {
  it('rolls stats within the species ranges', () => {
    const rng = mulberry32(1)
    for (const id of SPECIES_IDS) {
      const sp = SPECIES[id]
      for (let i = 0; i < 200; i++) {
        const s = rollFishStats(id, rng)
        expect(s.lengthPx).toBeGreaterThanOrEqual(sp.minLengthPx)
        expect(s.lengthPx).toBeLessThanOrEqual(sp.maxLengthPx)
        expect(s.weightKg).toBeGreaterThanOrEqual(0.05)
        expect(s.weightKg).toBeLessThanOrEqual(sp.maxWeightKg * (1 + TUNING.fish.weightVariation) + 0.005)
        expect(Math.round(s.weightKg * 100) / 100).toBe(s.weightKg)
        expect(Number.isInteger(s.value)).toBe(true)
        expect(s.value).toBeGreaterThanOrEqual(1)
        expect(s.speedPx).toBeGreaterThanOrEqual(toPx(sp.minSpeedMps))
        expect(s.speedPx).toBeLessThanOrEqual(toPx(sp.maxSpeedMps))
        expect(s.hitboxW).toBeCloseTo(s.lengthPx * 0.9, 9)
        expect(s.hitboxH).toBeCloseTo(s.lengthPx * 0.38, 9)
        expect(s.bobPhase).toBeGreaterThanOrEqual(0)
        expect(s.bobPhase).toBeLessThan(Math.PI * 2)
      }
    }
  })

  it('weight scales with length cubed', () => {
    const rng = mulberry32(2)
    const sp = SPECIES.tuna
    for (let i = 0; i < 200; i++) {
      const s = rollFishStats('tuna', rng)
      const ideal = sp.maxWeightKg * (s.lengthPx / sp.maxLengthPx) ** 3
      expect(s.weightKg / ideal).toBeGreaterThan(1 - TUNING.fish.weightVariation - 0.01)
      expect(s.weightKg / ideal).toBeLessThan(1 + TUNING.fish.weightVariation + 0.01)
    }
  })
})

describe('fish population: spawning', () => {
  it('is deterministic for a seed', () => {
    const world = createWorld(AREAS.shattered_glacier, 250)
    const a = createFishPopulation(AREAS.shattered_glacier, 5)
    const b = createFishPopulation(AREAS.shattered_glacier, 5)
    for (let i = 0; i < 120; i++) {
      a.update(DT, world, viewAt(i * 10), null)
      b.update(DT, world, viewAt(i * 10), null)
    }
    expect(snapshot(a)).toEqual(snapshot(b))
    expect(a.fish.size).toBeGreaterThan(0)
  })

  it('spawns about densityPer100m fish per 100 m', () => {
    const area = AREAS.frostbite_bay
    const world = createWorld(area, area.depthLimitM)
    let total = 0
    let chunks = 0
    for (let seed = 0; seed < 200; seed++) {
      const pop = createFishPopulation(area, seed)
      // Chunk 1 (600..1200 px) is fully inside the spawnable range.
      pop.update(0, world, viewAt(900 - VIEW_H / 2), null)
      total += [...pop.fish.values()].filter((f) => chunkOfId(f.id) === 1).length
      chunks++
    }
    expect(total / chunks).toBeCloseTo(expectedPerChunk(area.fish.densityPer100m), 0)
  })

  it.each(Object.values(AREAS).map((a): [string, AreaDef] => [a.name, a]))(
    '%s: the chunk cut short by the floor is not overcrowded',
    (_name, area) => {
      const world = createWorld(area, area.depthLimitM)
      const { chunkPx } = TUNING.fish
      const last = Math.ceil(world.depthLimitPx / chunkPx) - 1
      let total = 0
      for (let seed = 0; seed < 300; seed++) {
        const pop = createFishPopulation(area, seed)
        pop.update(0, world, viewAt(world.depthLimitPx - 300), null)
        total += [...pop.fish.keys()].filter((id) => chunkOfId(id) === last).length
      }
      const fraction = (world.depthLimitPx - last * chunkPx) / chunkPx
      expect(total / 300).toBeLessThan(expectedPerChunk(area.fish.densityPer100m) * fraction * 1.2)
    },
  )

  it('a chunk cut short by the line is not overcrowded either', () => {
    const area = AREAS.moonlit_abyss
    const world = createWorld(area, 125) // 5 m into chunk 2
    let total = 0
    for (let seed = 0; seed < 300; seed++) {
      const pop = createFishPopulation(area, seed)
      pop.update(0, world, viewAt(1000), null)
      total += [...pop.fish.keys()].filter((id) => chunkOfId(id) === 2).length
    }
    expect(total / 300).toBeLessThan(1)
  })

  it('only spawns species whose depth band contains the spawn depth', () => {
    for (const area of Object.values(AREAS) as AreaDef[]) {
      const world = createWorld(area, area.depthLimitM)
      for (let seed = 0; seed < 5; seed++) {
        const pop = createFishPopulation(area, seed)
        for (let top = 0; top < world.depthLimitPx; top += 1200) {
          pop.update(0, world, viewAt(top), null)
          for (const f of pop.fish.values()) {
            const depthM = toMeters(f.y - WATER_LEVEL_Y)
            const tol = toMeters(TUNING.fish.bobAmplitudePx) + 1e-6
            const ok = area.fish.spawns.some(
              (r) => r.species === f.species && depthM >= r.minDepthM - tol && depthM <= r.maxDepthM + tol,
            )
            expect(ok).toBe(true)
          }
        }
      }
    }
  })

  it('species mix within a depth band matches the rule weights', () => {
    // Frostbite Bay, 250..280 m: whiting 4, cod 3, haddock 2, flounder 2, icefish 1.
    const area = AREAS.frostbite_bay
    const world = createWorld(area, area.depthLimitM)
    const counts: Record<string, number> = {}
    let n = 0
    for (let seed = 0; seed < 600; seed++) {
      const pop = createFishPopulation(area, seed)
      pop.update(0, world, viewAt(toPx(265) - VIEW_H / 2), null)
      for (const f of pop.fish.values()) {
        const depthM = toMeters(f.y - WATER_LEVEL_Y)
        if (depthM < 250 || depthM > 280) continue
        counts[f.species] = (counts[f.species] ?? 0) + 1
        n++
      }
    }
    expect(n).toBeGreaterThan(1000)
    const expected = {
      whiting: 4 / 12,
      atlantic_cod: 3 / 12,
      haddock: 2 / 12,
      flounder: 2 / 12,
      icefish: 1 / 12,
    }
    expect(Object.keys(counts).sort()).toEqual(Object.keys(expected).sort())
    for (const [species, p] of Object.entries(expected)) {
      expect(Math.abs((counts[species] ?? 0) / n - p)).toBeLessThan(0.04)
    }
  })
})

describe('fish population: movement', () => {
  it.each(['frostbite_bay', 'deep_ocean', 'moonlit_abyss'] as const)(
    '%s: no fish inside rock or below the limit after many updates',
    (id) => {
      const area = AREAS[id]
      const world = createWorld(area, Math.min(area.depthLimitM, 300))
      const pop = createFishPopulation(area, 77)
      const rng = mulberry32(3)
      let checked = 0
      for (let i = 0; i < 4000; i++) {
        const top = Math.min(world.depthLimitPx - VIEW_H / 2, (i % 2000) * 2)
        const hook = { x: 200 + rng() * 400, y: top + rng() * VIEW_H, attracting: rng() < 0.7 }
        pop.update(DT, world, viewAt(top), hook)
        if (i % 10 === 0) {
          for (const f of pop.fish.values()) {
            checkInBounds(f, world)
            checked++
          }
        }
        if (i % 500 === 0) {
          const first = pop.fish.values().next().value
          if (first) pop.scare(first.id, first.x - 1)
        }
      }
      expect(checked).toBeGreaterThan(1000)
    },
  )

  it('fish swim, turn at the walls and bob with different phases', () => {
    const world = createWorld(AREAS.shattered_glacier, 250)
    const pop = createFishPopulation(AREAS.shattered_glacier, 11)
    pop.update(DT, world, viewAt(1000), null)
    const fish = [...pop.fish.values()]
    const startDir = new Map(fish.map((f) => [f.id, f.dir]))
    const startX = new Map(fish.map((f) => [f.id, f.x]))
    for (let i = 0; i < 60 * 30; i++) pop.update(DT, world, viewAt(1000), null)
    const live = [...pop.fish.values()]
    expect(live.some((f) => f.x !== startX.get(f.id))).toBe(true)
    expect(live.some((f) => f.dir !== startDir.get(f.id))).toBe(true)
    expect(new Set(live.map((f) => f.bobPhase.toFixed(3))).size).toBe(live.length)
    for (const f of live) expect(f.prevX).not.toBeNaN()
  })

  it('attracted fish move toward a falling hook', () => {
    const world = createWorld(AREAS.shattered_glacier, 250)
    const pop = createFishPopulation(AREAS.shattered_glacier, 21)
    pop.update(DT, world, viewAt(1000), null)
    const f = [...pop.fish.values()].find(
      (x) => SPECIES[x.species].behavior === 'calm' && x.x > 250 && x.x < 500,
    )
    if (!f) throw new Error('no calm fish')
    const hook = { x: f.x + 40, y: f.y + 30, attracting: true }
    const d0 = Math.hypot(hook.x - f.x, hook.y - f.y)
    for (let i = 0; i < 30; i++) pop.update(DT, world, viewAt(1000), hook)
    expect(Math.hypot(hook.x - f.x, hook.y - f.y)).toBeLessThan(d0 - 10)
    expect(f.dir).toBe(1)
  })

  it('scared fish flee away from the scare point and cannot be caught', () => {
    const world = createWorld(AREAS.shattered_glacier, 250)
    const pop = createFishPopulation(AREAS.shattered_glacier, 31)
    pop.update(DT, world, viewAt(1000), null)
    const f = [...pop.fish.values()].find((x) => x.x > 300 && x.x < 500) ?? [...pop.fish.values()][0]
    const hook = { x: f.x, y: f.y, sizePx: 10 }
    expect(findCatch(hook, [f])).toBe(f)
    pop.scare(f.id, f.x - 5)
    expect(f.scaredMs).toBe(TUNING.fish.scaredMs)
    expect(f.dir).toBe(1)
    expect(findCatch(hook, [f])).toBeNull()
    const x0 = f.x
    pop.update(DT, world, viewAt(1000), null)
    expect(f.x).toBeGreaterThan(x0)
    expect(findCatch({ x: f.x, y: f.y, sizePx: 10 }, pop.fish.values())?.id).not.toBe(f.id)
    for (let i = 0; i < (TUNING.fish.scaredMs / 1000) * 60 + 1; i++) pop.update(DT, world, viewAt(1000), null)
    expect(f.scaredMs).toBe(0)
    expect(findCatch({ x: f.x, y: f.y, sizePx: 10 }, [f])).toBe(f)
  })
})

describe('fish population: chunks and culling', () => {
  it('keeps the live count bounded while scrolling 0 -> 20,000 px', () => {
    const area = AREAS.moonlit_abyss
    const world = createWorld(area, area.depthLimitM)
    const pop = createFishPopulation(area, 1)
    const { chunkPx, activeMarginPx } = TUNING.fish
    const maxChunks = Math.ceil((VIEW_H + 2 * activeMarginPx) / chunkPx) + 1
    const maxFish = maxChunks * Math.ceil(expectedPerChunk(area.fish.densityPer100m))
    let peak = 0
    const seen = new Set<number>()
    for (let top = 0; top <= 20000 - VIEW_H; top += 10) {
      pop.update(DT, world, viewAt(top), null)
      peak = Math.max(peak, pop.fish.size)
      for (const f of pop.fish.values()) {
        seen.add(f.id)
        const k = chunkOfId(f.id)
        expect((k + 1) * chunkPx).toBeGreaterThan(top - activeMarginPx)
        expect(k * chunkPx).toBeLessThan(top + VIEW_H + activeMarginPx)
      }
    }
    expect(peak).toBeLessThanOrEqual(maxFish)
    expect(seen.size).toBeGreaterThan(peak * 5)
  })

  it('never spawns chunks below the depth limit', () => {
    const area = AREAS.shattered_glacier
    const world = createWorld(area, 50)
    const pop = createFishPopulation(area, 4)
    pop.update(DT, world, viewAt(world.depthLimitPx - 100), null)
    for (const f of pop.fish.values()) expect(f.y).toBeLessThan(WATER_LEVEL_Y + world.depthLimitPx)
    expect(Math.max(...[...pop.fish.keys()].map(chunkOfId))).toBeLessThan(
      Math.ceil(world.depthLimitPx / TUNING.fish.chunkPx),
    )
  })

  it('a culled chunk respawns the same fish, minus removed ones', () => {
    const area = AREAS.coral_shallows
    const world = createWorld(area, area.depthLimitM)
    const pop = createFishPopulation(area, 99)
    const k = 5
    const chunkTop = k * TUNING.fish.chunkPx
    pop.update(DT, world, viewAt(chunkTop), null)
    const before = [...pop.fish.values()].filter((f) => chunkOfId(f.id) === k).map((f) => ({ ...f }))
    expect(before.length).toBeGreaterThan(1)
    const caught = pop.remove(before[0].id)
    expect(caught?.id).toBe(before[0].id)
    expect(pop.fish.has(before[0].id)).toBe(false)

    pop.update(DT, world, viewAt(chunkTop + 6000), null)
    expect([...pop.fish.keys()].some((id) => chunkOfId(id) === k)).toBe(false)

    pop.update(DT, world, viewAt(chunkTop), null)
    const after = [...pop.fish.values()].filter((f) => chunkOfId(f.id) === k)
    expect(after.map((f) => f.id)).toEqual(before.slice(1).map((f) => f.id))
    for (let i = 0; i < after.length; i++) {
      const a = after[i]
      const b = before[i + 1]
      expect(a.species).toBe(b.species)
      expect(a.weightKg).toBe(b.weightKg)
      expect(a.value).toBe(b.value)
      expect(a.lengthPx).toBe(b.lengthPx)
      expect(Math.abs(a.y - b.y)).toBeLessThanOrEqual(2 * TUNING.fish.bobAmplitudePx + 1e-9)
      expect(Math.abs(a.x - b.x)).toBeLessThan(5)
    }
    expect(pop.remove(before[0].id)).toBeUndefined()
  })
})
