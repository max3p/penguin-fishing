import { AREA_ORDER, AREAS } from './areas'
import { BAIT_IDS, BAITS } from './baits'
import type { MaterialCounts } from './materials'

export type UpgradeCategory =
  'fishingRod' | 'fishingLine' | 'hook' | 'bucket' | 'boat' | 'weight' | 'lantern' | 'bait'

export const UPGRADE_CATEGORIES: UpgradeCategory[] = [
  'fishingRod',
  'fishingLine',
  'hook',
  'bucket',
  'boat',
  'weight',
  'lantern',
  'bait',
]

export interface UpgradeTier {
  name: string
  description: string
  cost: number
  /** The numeric stat this tier provides — meaning depends on the category (see CATEGORY_INFO). */
  value: number
  /** Second stat: line strength (lines) or fish per reel (hooks). */
  extra?: number
  /** Crafted at the Smuggler's Workshop (never sold in the Shop): also costs these materials. */
  materials?: MaterialCounts
}

export const CATEGORY_INFO: Record<UpgradeCategory, { label: string; statLabel: string }> = {
  fishingRod: { label: 'Rods', statLabel: 'Max fish size' },
  fishingLine: { label: 'Lines', statLabel: 'Max depth' },
  hook: { label: 'Hooks', statLabel: 'Hook size' },
  bucket: { label: 'Buckets', statLabel: 'Capacity' },
  boat: { label: 'Boats', statLabel: 'Fishing grounds' },
  weight: { label: 'Weights', statLabel: 'Starting depth' },
  lantern: { label: 'Lantern', statLabel: 'Visibility' },
  bait: { label: 'Bait', statLabel: 'Baits owned' },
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
    { name: 'Basic Line', description: 'Simple fishing line', cost: 0, value: 150, extra: 3 },
    { name: 'Braided Line', description: 'Stronger and longer', cost: 75, value: 300, extra: 4 },
    {
      name: 'Fluorocarbon Line',
      description: 'Nearly invisible underwater',
      cost: 200,
      value: 600,
      extra: 5,
    },
    { name: 'Dyneema Line', description: 'Ultra-strong synthetic fibre', cost: 600, value: 1000, extra: 6 },
    { name: 'Mythril Line', description: 'Legendary strength and length', cost: 1500, value: 2000, extra: 8 },
    {
      name: 'Leviathan Line',
      description: 'Spun from ice and rig cable',
      cost: 4000,
      value: 2000,
      extra: 12,
      materials: { glacier_ice: 4, rig_scrap: 4 },
    },
  ],
  // value = hook hitbox size in px
  hook: [
    { name: 'Basic Hook', description: 'Simple metal hook', cost: 0, value: 10, extra: 1 },
    { name: 'Barbed Hook', description: 'Better fish retention', cost: 50, value: 13, extra: 2 },
    { name: 'Treble Hook', description: 'Triple hook design', cost: 150, value: 16, extra: 3 },
    { name: 'Circle Hook', description: 'Wide gape, rarely misses', cost: 400, value: 20, extra: 4 },
    { name: 'Golden Hook', description: 'Legendary hook of legends', cost: 1200, value: 26, extra: 5 },
    {
      name: 'Coral Crown Hook',
      description: 'Seven barbs of living coral',
      cost: 3500,
      value: 30,
      extra: 7,
      materials: { coral_shard: 5, driftwood: 3 },
    },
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
  // value = cast range in metres
  weight: [
    { name: 'Pebble', description: 'Better than nothing', cost: 0, value: 20 },
    { name: 'Lead Sinker', description: 'Drops like a stone', cost: 120, value: 40 },
    { name: 'Iron Sinker', description: 'Plunges past the small fry', cost: 350, value: 80 },
    { name: 'Anchor Weight', description: 'Borrowed from a bigger boat', cost: 900, value: 160 },
    { name: 'Abyssal Plumb', description: 'It wants to go down', cost: 2200, value: 300 },
    {
      name: 'Rig Anchor',
      description: "Cut loose from one of Linus's rigs",
      cost: 4500,
      value: 500,
      materials: { rig_scrap: 6 },
    },
  ],
  // value = fraction of the darkness removed
  lantern: [
    { name: 'No Lantern', description: 'Hope for moonlight', cost: 0, value: 0 },
    { name: 'Candle Jar', description: 'A faint, brave glow', cost: 100, value: 0.15 },
    { name: 'Oil Lantern', description: 'Steady light below', cost: 300, value: 0.3 },
    { name: 'Storm Lantern', description: 'Built for black water', cost: 800, value: 0.5 },
    { name: 'Star Lantern', description: 'Turns the deep to dusk', cost: 2000, value: 0.7 },
    {
      name: 'Moonlight Lantern',
      description: 'Silver light, no shadows',
      cost: 5000,
      value: 0.9,
      materials: { moon_silver: 3, coral_shard: 2 },
    },
  ],
  // value = number of baits owned (the first n of BAIT_IDS)
  bait: [
    { name: 'Bare Hook', description: 'No bait at all', cost: 0, value: 0 },
    { name: 'Shrimp', description: 'For icefish, grouper and flatfish', cost: 80, value: 1 },
    { name: 'Squid', description: 'For halibut and tuna', cost: 250, value: 2 },
    { name: 'Glow Worm', description: 'For the shy fish of the dark', cost: 800, value: 3 },
    { name: 'Moon Moth', description: 'For the emperor of the abyss', cost: 2000, value: 4 },
  ],
}

/** Highest level the Shop sells; levels beyond it are crafted at the Workshop. */
export const MAX_SHOP_LEVEL = 5

export const maxLevel = (category: UpgradeCategory): number => UPGRADES[category].length

/** Tier for a 1-based level, or undefined if out of range. */
export const getTier = (category: UpgradeCategory, level: number): UpgradeTier | undefined =>
  UPGRADES[category][level - 1]

/** Human-readable bonus text, derived from the numeric stat (never hand-written). */
export function describeTierBonus(category: UpgradeCategory, { value, extra = 1 }: UpgradeTier): string {
  switch (category) {
    case 'fishingRod':
      return `Lands fish up to ${value} kg`
    case 'fishingLine':
      return `Fish down to ${value} m, strength ${extra}`
    case 'hook':
      return `${value} px hook, holds ${extra} fish`
    case 'bucket':
      return value === Infinity ? 'Unlimited capacity' : `Holds ${value} kg`
    case 'weight':
      return `Cast up to ${value} m deep`
    case 'lantern':
      return value === 0 ? 'No extra light' : `${Math.round(value * 100)}% less darkness`
    case 'bait':
      return value === 0 ? 'No bait' : `Unlocks ${BAITS[BAIT_IDS[value - 1]].name}`
    case 'boat': {
      const unlocked = AREA_ORDER.filter((id) => AREAS[id].requiredBoatLevel === value)
      return unlocked.length > 0
        ? `Reaches ${unlocked.map((id) => AREAS[id].name).join(', ')}`
        : `Boat level ${value}`
    }
  }
}
