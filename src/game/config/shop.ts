import { AREA_ORDER, AREAS } from './areas'

export type UpgradeCategory = 'fishingRod' | 'fishingLine' | 'hook' | 'bucket' | 'boat'

export const UPGRADE_CATEGORIES: UpgradeCategory[] = ['fishingRod', 'fishingLine', 'hook', 'bucket', 'boat']

export interface UpgradeTier {
  name: string
  description: string
  cost: number
  /** The numeric stat this tier provides — meaning depends on the category (see CATEGORY_INFO). */
  value: number
}

export const CATEGORY_INFO: Record<UpgradeCategory, { label: string; statLabel: string }> = {
  fishingRod: { label: 'Rods', statLabel: 'Max fish size' },
  fishingLine: { label: 'Lines', statLabel: 'Max depth' },
  hook: { label: 'Hooks', statLabel: 'Hook size' },
  bucket: { label: 'Buckets', statLabel: 'Capacity' },
  boat: { label: 'Boats', statLabel: 'Fishing grounds' },
}

/** Index 0 = level 1 (owned from the start, cost 0). */
export const UPGRADES: Record<UpgradeCategory, UpgradeTier[]> = {
  // value = heaviest fish the rod can land, kg
  fishingRod: [
    { name: 'Basic Rod', description: 'A simple wooden fishing rod', cost: 0, value: 3 },
    { name: 'Reinforced Rod', description: 'Sturdy enough for bigger fish', cost: 100, value: 6 },
    { name: 'Carbon Fiber Rod', description: 'Lightweight and responsive', cost: 300, value: 10 },
    { name: 'Titanium Rod', description: 'Professional grade equipment', cost: 800, value: 18 },
    { name: 'Legendary Rod', description: 'Lands anything that bites', cost: 2000, value: 30 },
  ],
  // value = maximum line depth in metres
  fishingLine: [
    { name: 'Basic Line', description: 'Simple fishing line', cost: 0, value: 150 },
    { name: 'Braided Line', description: 'Stronger and longer', cost: 75, value: 300 },
    { name: 'Fluorocarbon Line', description: 'Nearly invisible underwater', cost: 200, value: 600 },
    { name: 'Dyneema Line', description: 'Ultra-strong synthetic fibre', cost: 600, value: 1000 },
    { name: 'Mythril Line', description: 'Legendary strength and length', cost: 1500, value: 2000 },
  ],
  // value = hook hitbox size in px
  hook: [
    { name: 'Basic Hook', description: 'Simple metal hook', cost: 0, value: 10 },
    { name: 'Barbed Hook', description: 'Better fish retention', cost: 50, value: 13 },
    { name: 'Treble Hook', description: 'Triple hook design', cost: 150, value: 16 },
    { name: 'Circle Hook', description: 'Wide gape, rarely misses', cost: 400, value: 20 },
    { name: 'Golden Hook', description: 'Legendary hook of legends', cost: 1200, value: 26 },
  ],
  // value = capacity in kg
  bucket: [
    { name: 'Small Bucket', description: 'Basic fish storage', cost: 0, value: 5 },
    { name: 'Medium Bucket', description: 'Larger capacity', cost: 80, value: 10 },
    { name: 'Large Bucket', description: 'Substantial storage', cost: 250, value: 20 },
    { name: 'Cooler Bucket', description: 'Keeps fish fresh longer', cost: 700, value: 35 },
    { name: 'Bottomless Bucket', description: 'Somehow never fills up', cost: 1800, value: Infinity },
  ],
  // value = boat level (areas with requiredBoatLevel <= value are reachable)
  boat: [
    { name: 'Dinghy', description: 'A patched little boat for the bay', cost: 0, value: 1 },
    { name: 'Icebreaker', description: 'Iron prow, built for the glacier', cost: 200, value: 2 },
    { name: 'Reef Runner', description: 'Sleek and fast, made for warm waters', cost: 600, value: 3 },
    { name: 'Coral Diver', description: 'A living coral-wood boat for the deep', cost: 1500, value: 4 },
    { name: 'Moonlit Boat', description: 'Rune-carved and silver in the dark', cost: 3000, value: 5 },
  ],
}

export const MAX_UPGRADE_LEVEL = 5

/** Tier for a 1-based level, or undefined if out of range. */
export const getTier = (category: UpgradeCategory, level: number): UpgradeTier | undefined =>
  UPGRADES[category][level - 1]

/** Human-readable bonus text, derived from the numeric stat (never hand-written). */
export function describeTierBonus(category: UpgradeCategory, value: number): string {
  switch (category) {
    case 'fishingRod':
      return `Lands fish up to ${value} kg`
    case 'fishingLine':
      return `Fish down to ${value} m`
    case 'hook':
      return `${value} px hook`
    case 'bucket':
      return value === Infinity ? 'Unlimited capacity' : `Holds ${value} kg`
    case 'boat': {
      const unlocked = AREA_ORDER.filter((id) => AREAS[id].requiredBoatLevel === value)
      return unlocked.length > 0
        ? `Reaches ${unlocked.map((id) => AREAS[id].name).join(', ')}`
        : `Boat level ${value}`
    }
  }
}
