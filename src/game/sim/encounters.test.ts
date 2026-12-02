import { describe, expect, it } from 'vitest'
import { AREA_ORDER, AREAS } from '../config/areas'
import type { SpeciesId } from '../config/species'
import { TUNING } from '../config/tuning'
import { WATER_LEVEL_Y } from '../units'
import { findCatch } from './collision'
import { Encounters } from './encounters'
import { createFishPopulation } from './fish'
import type { FishState } from './types'
import { createWorld } from './world'

const DT = 1 / TUNING.sim.stepHz
const viewAt = (top: number) => ({ top, bottom: top + 600 })

describe('encounters', () => {
  it.each(AREA_ORDER)('%s: spawn inside the water, in their depth bands, and stay there', (id) => {
    const area = AREAS[id]
    const world = createWorld(area, area.depthLimitM)
    const enc = new Encounters(area, 3)
    let seen = 0
    for (let top = 0; top < world.depthLimitPx; top += 600) {
      for (let i = 0; i < 30; i++) enc.update(DT, world, viewAt(top))
      for (const e of enc.all()) {
        seen++
        expect(area.encounters.spawns.some((r) => r.kind === e.kind)).toBe(true)
        expect(e.y + e.h / 2).toBeLessThan(WATER_LEVEL_Y + world.depthLimitPx)
        if (e.kind === 'chest') expect(e.material).not.toBeNull()
        if (e.kind !== 'jellyfish' && e.kind !== 'ice') continue
        const { left, right } = world.wallsAt(e.y)
        expect(e.x - e.w / 2).toBeGreaterThanOrEqual(left - 1e-6)
        expect(e.x + e.w / 2).toBeLessThanOrEqual(right + 1e-6)
      }
    }
    expect(seen).toBeGreaterThan(0)
  })

  it('detects a fast hook sweeping past, and opened chests stay gone', () => {
    const area = AREAS.coral_shallows
    const world = createWorld(area, 600)
    const enc = new Encounters(area, 5)
    enc.update(DT, world, viewAt(2000))
    const e = [...enc.all()][0]
    const hit = enc.touching({ x: e.x, y: e.y - 100, prevY: e.y + 100, sizePx: 10 })
    expect(hit).toContain(e)
    expect(enc.touching({ x: e.x, y: e.y - 500, prevY: e.y - 500, sizePx: 10 })).not.toContain(e)
    enc.remove(e.id)
    enc.update(DT, world, viewAt(20000))
    enc.update(DT, world, viewAt(2000))
    expect([...enc.all()].some((x) => x.id === e.id)).toBe(false)
  })
})

describe('fish behaviour', () => {
  /** Drive one real spawned fish of the species, with the hook held to its right at `gap` px. */
  function distanceChange(
    species: SpeciesId,
    areaId: keyof typeof AREAS,
    gap: number,
    bait: 'glow_worm' | null = null,
  ) {
    const area = AREAS[areaId]
    const world = createWorld(area, area.depthLimitM)
    for (let seed = 0; seed < 50; seed++) {
      const pop = createFishPopulation(area, seed)
      for (let top = 0; top < world.depthLimitPx; top += 1500) {
        pop.update(DT, world, viewAt(top), null)
        const f = [...pop.fish.values()].find((x) => x.species === species && x.x > 350 && x.x < 450)
        if (!f) continue
        const hook = { x: f.x + gap, y: f.y, attracting: true, bait }
        for (let i = 0; i < 10; i++) pop.update(DT, world, viewAt(top), hook)
        return Math.abs(hook.x - f.x) - gap
      }
    }
    throw new Error(`no ${species}`)
  }

  it('skittish fish back away', () => {
    expect(distanceChange('mackerel', 'frostbite_bay', 60)).toBeGreaterThan(0)
  })
  it('aggressive fish charge from afar', () => {
    expect(distanceChange('bass', 'shattered_glacier', 150)).toBeLessThan(-5)
  })
  it('bait calms and lures a fish that otherwise ignores the hook', () => {
    expect(distanceChange('oarfish', 'deep_ocean', 80, 'glow_worm')).toBeLessThan(0)
  })
  it('bait-only fish are caught only with their bait', () => {
    const f = { species: 'icefish', x: 0, y: 0, hitboxW: 20, hitboxH: 10, scaredMs: 0 } as FishState
    const hook = { x: 0, y: 0, sizePx: 10 }
    expect(findCatch(hook, [f])).toBeNull()
    expect(findCatch(hook, [f], 'squid')).toBeNull()
    expect(findCatch(hook, [f], 'shrimp')).toBe(f)
  })
  it('a swept hook catches what it passed', () => {
    const f = { species: 'herring', x: 0, y: 0, hitboxW: 20, hitboxH: 10, scaredMs: 0 } as FishState
    expect(findCatch({ x: 0, y: -60, sizePx: 10 }, [f])).toBeNull()
    expect(findCatch({ x: 0, y: -60, prevY: 60, sizePx: 10 }, [f])).toBe(f)
  })
})
