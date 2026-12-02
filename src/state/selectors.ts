import { createSelector } from '@reduxjs/toolkit'
import { AREA_ORDER, type AreaId } from '../game/config/areas'
import { getTier, MAX_UPGRADE_LEVEL, type UpgradeTier } from '../game/config/shop'
import { deriveLoadout, effectiveDepthLimitM, isAreaUnlocked, ownedBaits } from '../game/loadout'
import type { UpgradeCategory } from '../game/types'
import type { RootState } from './store'

export const selectGold = (s: RootState) => s.player.gold
export const selectUpgrades = (s: RootState) => s.player.upgrades
export const selectEquippedBait = (s: RootState) => s.player.equippedBait
export const selectMaterials = (s: RootState) => s.player.materials
export const selectOwnedBaits = createSelector([selectUpgrades], ownedBaits)
export const selectStats = (s: RootState) => s.player.stats
export const selectLastTrip = (s: RootState) => s.player.lastTrip
export const selectScreen = (s: RootState) => s.ui.screen
export const selectFishingAreaId = (s: RootState) => s.ui.fishingAreaId
export const selectShopTab = (s: RootState) => s.ui.shopTab

export const selectLoadout = createSelector([selectUpgrades, selectEquippedBait], deriveLoadout)

export interface AreaOption {
  id: AreaId
  unlocked: boolean
  /** Depth reachable with the current line in this area, m. */
  reachableDepthM: number
}

export const selectAreaOptions = createSelector([selectLoadout], (loadout): AreaOption[] =>
  AREA_ORDER.map((id) => ({
    id,
    unlocked: isAreaUnlocked(id, loadout),
    reachableDepthM: effectiveDepthLimitM(id, loadout),
  })),
)

export type PurchaseStatus = 'owned' | 'available' | 'tooExpensive' | 'locked'

/** Status of the tier at `level` for the current player. */
export const getPurchaseStatus = (
  state: RootState,
  category: UpgradeCategory,
  level: number,
): PurchaseStatus => {
  const current = state.player.upgrades[category]
  if (level <= current) return 'owned'
  if (level > current + 1) return 'locked'
  const tier = getTier(category, level)
  return tier && state.player.gold >= tier.cost ? 'available' : 'tooExpensive'
}

export const selectNextTier = (state: RootState, category: UpgradeCategory): UpgradeTier | undefined => {
  const current = state.player.upgrades[category]
  return current >= MAX_UPGRADE_LEVEL ? undefined : getTier(category, current + 1)
}
