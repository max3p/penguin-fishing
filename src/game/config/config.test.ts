import { describe, expect, it } from 'vitest'
import { AREA_ORDER, AREAS, subZoneAt, subZoneIndexAt } from './areas'
import { MAX_UPGRADE_LEVEL, UPGRADES } from './shop'
import { RARITIES, RARITY_LABEL, SPECIES, SPECIES_BY_RARITY, SPECIES_IDS } from './species'
import { TUNING } from './tuning'
import { deriveLoadout, DEFAULT_UPGRADES } from '../loadout'

describe('areas', () => {
  it('are the five story zones, in unlock order', () => {
    expect(AREA_ORDER.map((id) => AREAS[id].name)).toEqual([
      'Frostbite Bay',
      'Shattered Glacier',
      'Coral Shallows',
      'Deep Ocean',
      'Moonlit Abyss',
    ])
  })

  it('unlock one per boat tier, in order, and get deeper', () => {
    AREA_ORDER.forEach((id, i) => {
      expect(AREAS[id].requiredBoatLevel).toBe(i + 1)
      if (i > 0) expect(AREAS[id].depthLimitM).toBeGreaterThan(AREAS[AREA_ORDER[i - 1]].depthLimitM)
    })
  })

  it('are reached by the story boats', () => {
    expect(UPGRADES.boat.map((t) => t.name)).toEqual([
      'Dinghy',
      'Icebreaker',
      'Reef Runner',
      'Coral Diver',
      'Moonlit Boat',
    ])
  })

  it('only spawn species that exist, within the area floor', () => {
    for (const id of AREA_ORDER) {
      for (const rule of AREAS[id].fish.spawns) {
        expect(SPECIES_IDS).toContain(rule.species)
        expect(rule.maxDepthM).toBeLessThanOrEqual(AREAS[id].depthLimitM)
      }
    }
  })
})

describe('sub-zones', () => {
  it.each(AREA_ORDER)('%s: bands start at the surface and run strictly deeper, inside the area', (id) => {
    const { subZones, depthLimitM } = AREAS[id]
    expect(subZones.length).toBeGreaterThanOrEqual(3)
    expect(subZones[0].startM).toBe(0)
    subZones.forEach((z, i) => {
      expect(z.name).not.toBe('')
      if (i > 0) expect(z.startM).toBeGreaterThan(subZones[i - 1].startM)
      expect(z.startM).toBeLessThan(depthLimitM)
    })
  })

  it('give deeper zones more bands than shallower ones', () => {
    const counts = AREA_ORDER.map((id) => AREAS[id].subZones.length)
    counts.forEach((n, i) => {
      if (i > 0) expect(n).toBeGreaterThan(counts[i - 1])
    })
  })

  it('look up the band for a depth', () => {
    const area = AREAS.frostbite_bay // 0, 40, 90
    expect(subZoneIndexAt(area, 0)).toBe(0)
    expect(subZoneIndexAt(area, 39.9)).toBe(0)
    expect(subZoneIndexAt(area, 40)).toBe(1)
    expect(subZoneIndexAt(area, 89)).toBe(1)
    expect(subZoneIndexAt(area, 90)).toBe(2)
    expect(subZoneAt(area, 9999)).toBe(area.subZones[2])
    expect(subZoneIndexAt(area, -5)).toBe(0)
  })
})

describe('rarity', () => {
  it('has a label for every tier, ordered common to legendary', () => {
    expect(RARITIES).toEqual(['common', 'uncommon', 'rare', 'epic', 'legendary'])
    for (const r of RARITIES) expect(RARITY_LABEL[r]).toBeTruthy()
  })

  it('is set on every species', () => {
    for (const id of SPECIES_IDS) expect(RARITIES).toContain(SPECIES[id].rarity)
  })

  it('lists species rarest last, cheapest first within a rarity', () => {
    expect(SPECIES_BY_RARITY).toHaveLength(SPECIES_IDS.length)
    expect(new Set(SPECIES_BY_RARITY).size).toBe(SPECIES_IDS.length)
    for (let i = 1; i < SPECIES_BY_RARITY.length; i++) {
      const a = SPECIES[SPECIES_BY_RARITY[i - 1]]
      const b = SPECIES[SPECIES_BY_RARITY[i]]
      const ra = RARITIES.indexOf(a.rarity)
      const rb = RARITIES.indexOf(b.rarity)
      expect(ra <= rb).toBe(true)
      if (ra === rb) expect(a.valuePerKg).toBeLessThanOrEqual(b.valuePerKg)
    }
  })
})

describe('rod', () => {
  it('limits fish size, growing with every tier', () => {
    const sizes = UPGRADES.fishingRod.map((t) => t.value)
    expect(sizes).toHaveLength(MAX_UPGRADE_LEVEL)
    sizes.forEach((v, i) => {
      if (i > 0) expect(v).toBeGreaterThan(sizes[i - 1])
    })
  })

  it('comes from the loadout, starting small', () => {
    expect(deriveLoadout(DEFAULT_UPGRADES).maxFishKg).toBe(UPGRADES.fishingRod[0].value)
  })

  it('lands every species at the top tier, even the biggest roll', () => {
    const best = UPGRADES.fishingRod[MAX_UPGRADE_LEVEL - 1].value
    for (const id of SPECIES_IDS) {
      expect(SPECIES[id].maxWeightKg * (1 + TUNING.fish.weightVariation)).toBeLessThanOrEqual(best)
    }
  })

  it('lets the starting rod land the fish of the starting area at least some of the time', () => {
    const first = UPGRADES.fishingRod[0].value
    const small = AREAS.frostbite_bay.fish.spawns.filter((r) => SPECIES[r.species].maxWeightKg <= first)
    expect(small.length).toBeGreaterThan(0)
  })
})
