import { describe, expect, it } from 'vitest'
import { AREA_ORDER, AREAS, subZoneAt, subZoneIndexAt } from './areas'
import { MAX_SHOP_LEVEL, UPGRADE_CATEGORIES, UPGRADES } from './shop'
import { RARITIES, RARITY_LABEL, SPECIES, SPECIES_BY_RARITY, SPECIES_IDS, type SpeciesDef } from './species'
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

it('the first line does not reach the bottom of any zone', () => {
  for (const id of AREA_ORDER)
    expect(deriveLoadout(DEFAULT_UPGRADES).lineDepthM).toBeLessThan(AREAS[id].depthLimitM)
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
    const area = AREAS.frostbite_bay // [0, 110, 240]
    expect(subZoneIndexAt(area, 0)).toBe(0)
    expect(subZoneIndexAt(area, 109.9)).toBe(0)
    expect(subZoneIndexAt(area, 110)).toBe(1)
    expect(subZoneIndexAt(area, 239)).toBe(1)
    expect(subZoneIndexAt(area, 240)).toBe(2)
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
    expect(sizes).toHaveLength(MAX_SHOP_LEVEL)
    sizes.forEach((v, i) => {
      if (i > 0) expect(v).toBeGreaterThan(sizes[i - 1])
    })
  })

  it('comes from the loadout, starting small', () => {
    expect(deriveLoadout(DEFAULT_UPGRADES).maxFishKg).toBe(UPGRADES.fishingRod[0].value)
  })

  it('lands every species at the top tier, even the biggest roll', () => {
    const best = UPGRADES.fishingRod[MAX_SHOP_LEVEL - 1].value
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

describe('phase 2 content', () => {
  it('rarer fish always pay more per kg', () => {
    for (let i = 1; i < RARITIES.length; i++) {
      const prices = (r: string) =>
        SPECIES_IDS.filter((id) => SPECIES[id].rarity === r).map((id) => SPECIES[id].valuePerKg)
      expect(Math.min(...prices(RARITIES[i]))).toBeGreaterThan(Math.max(...prices(RARITIES[i - 1])))
    }
  })

  it.each(AREA_ORDER)('%s: something bites without bait at every depth', (id) => {
    const { fish, depthLimitM } = AREAS[id]
    for (let d = 2; d <= depthLimitM; d++) {
      const rules = fish.spawns.filter((r) => d >= r.minDepthM && d <= r.maxDepthM)
      expect(rules.some((r) => !(SPECIES[r.species] as SpeciesDef).baitOnly)).toBe(true)
    }
  })

  it('every species lives somewhere, and bait-only species name their bait', () => {
    const used = new Set<string>(AREA_ORDER.flatMap((id) => AREAS[id].fish.spawns.map((r) => r.species)))
    for (const id of SPECIES_IDS) {
      const sp: SpeciesDef = SPECIES[id]
      expect(used.has(id), id).toBe(true)
      if (sp.baitOnly) expect(sp.bait).toBeDefined()
    }
  })

  it.each(UPGRADE_CATEGORIES)('%s has a full set of tiers, the first one free', (category) => {
    expect(UPGRADES[category].filter((t) => !t.materials)).toHaveLength(MAX_SHOP_LEVEL)
    expect(UPGRADES[category].slice(MAX_SHOP_LEVEL).every((t) => t.materials)).toBe(true)
    expect(UPGRADES[category][0].cost).toBe(0)
  })
})
