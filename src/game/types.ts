import type { AreaId } from './config/areas'
import type { MaterialCounts, MaterialId } from './config/materials'
import type { UpgradeCategory } from './config/shop'
import type { SpeciesId } from './config/species'

export type { AreaId } from './config/areas'
export type { SpeciesId } from './config/species'
export type { UpgradeCategory } from './config/shop'

/** 1-based upgrade level per category. */
export type UpgradeLevels = Record<UpgradeCategory, number>

/** A fish in the bucket. `value` is integer gold, rounded once at catch time. */
export interface CaughtFish {
  id: string
  species: SpeciesId
  weightKg: number
  value: number
}

export interface TripResult {
  areaId: AreaId
  fish: CaughtFish[]
  totalValue: number
  totalWeightKg: number
  /** epoch ms */
  endedAt: number
  /** Materials carried by special fish. */
  loot: MaterialCounts
  /** Contents of each chest found, opened on the results screen. */
  chests: MaterialId[]
  /** The line snapped, which ended the trip. */
  lineBroken: boolean
  /** Deepest the hook went, whole m. */
  maxDepthM: number
}
