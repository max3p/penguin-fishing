import { AREAS, type AreaId } from './config/areas'
import { UPGRADES, UPGRADE_CATEGORIES, MAX_UPGRADE_LEVEL } from './config/shop'
import type { UpgradeLevels } from './types'

/** Gameplay stats derived from the player's upgrade levels. */
export interface Loadout {
  /** Heaviest fish the rod can land, kg. Anything bigger breaks free. */
  maxFishKg: number
  lineDepthM: number
  hookSizePx: number
  capacityKg: number
  boatLevel: number
}

export const DEFAULT_UPGRADES: UpgradeLevels = {
  fishingRod: 1,
  fishingLine: 1,
  hook: 1,
  bucket: 1,
  boat: 1,
}

const statOf = (category: keyof UpgradeLevels, levels: UpgradeLevels): number => {
  const level = Math.min(Math.max(1, Math.floor(levels[category])), MAX_UPGRADE_LEVEL)
  return UPGRADES[category][level - 1].value
}

export function deriveLoadout(levels: UpgradeLevels): Loadout {
  return {
    maxFishKg: statOf('fishingRod', levels),
    lineDepthM: statOf('fishingLine', levels),
    hookSizePx: statOf('hook', levels),
    capacityKg: statOf('bucket', levels),
    boatLevel: statOf('boat', levels),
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
