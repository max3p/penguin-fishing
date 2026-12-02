import { AREAS, type AreaId } from './config/areas'
import { BAIT_IDS, type BaitId } from './config/baits'
import { UPGRADES, UPGRADE_CATEGORIES, MAX_UPGRADE_LEVEL, type UpgradeTier } from './config/shop'
import type { UpgradeLevels } from './types'

/** Gameplay stats derived from the player's upgrade levels. */
export interface Loadout {
  /** Heaviest fish the rod can land, kg. Anything bigger breaks free. */
  maxFishKg: number
  lineDepthM: number
  hookSizePx: number
  capacityKg: number
  boatLevel: number
  /** Hits the line can take before it snaps. */
  lineStrength: number
  /** Fish the hook can hold at once. */
  hookCapacity: number
  castRangeM: number
  /** 0..1, fraction of the darkness removed by the lantern. */
  lightFraction: number
  /** Bait on the hook. */
  bait: BaitId | null
}

export const DEFAULT_UPGRADES: UpgradeLevels = {
  fishingRod: 1,
  fishingLine: 1,
  hook: 1,
  bucket: 1,
  boat: 1,
  weight: 1,
  lantern: 1,
  bait: 1,
}

const tierOf = (category: keyof UpgradeLevels, levels: UpgradeLevels): UpgradeTier => {
  const level = Math.min(Math.max(1, Math.floor(levels[category])), MAX_UPGRADE_LEVEL)
  return UPGRADES[category][level - 1]
}

export const ownedBaits = (levels: UpgradeLevels): readonly BaitId[] =>
  BAIT_IDS.slice(0, tierOf('bait', levels).value)

/** `bait` is the equipped bait; it is ignored unless owned. */
export function deriveLoadout(levels: UpgradeLevels, bait: BaitId | null = null): Loadout {
  const line = tierOf('fishingLine', levels)
  const hook = tierOf('hook', levels)
  return {
    maxFishKg: tierOf('fishingRod', levels).value,
    lineDepthM: line.value,
    lineStrength: line.extra ?? 1,
    hookSizePx: hook.value,
    hookCapacity: hook.extra ?? 1,
    capacityKg: tierOf('bucket', levels).value,
    boatLevel: tierOf('boat', levels).value,
    castRangeM: tierOf('weight', levels).value,
    lightFraction: tierOf('lantern', levels).value,
    bait: bait !== null && ownedBaits(levels).includes(bait) ? bait : null,
  }
}

export const isAreaUnlocked = (areaId: AreaId, loadout: Loadout): boolean =>
  AREAS[areaId].requiredBoatLevel <= loadout.boatLevel

/** The depth the hook can actually reach on this trip: the area floor or the line, whichever is shallower. */
export const effectiveDepthLimitM = (areaId: AreaId, loadout: Loadout): number =>
  Math.min(AREAS[areaId].depthLimitM, loadout.lineDepthM)

export const isValidUpgradeLevels = (value: unknown): value is UpgradeLevels =>
  typeof value === 'object' &&
  value !== null &&
  UPGRADE_CATEGORIES.every((c) => {
    const v = (value as Record<string, unknown>)[c]
    return typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= MAX_UPGRADE_LEVEL
  })
