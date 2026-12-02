import { createSelector } from '@reduxjs/toolkit'
import { AREA_ORDER, type AreaId } from '../game/config/areas'
import { getQuest, isQuestOffered, QUEST_IDS } from '../game/config/quests'
import { isMarketClosed } from '../game/config/story'
import { getTier, type UpgradeTier } from '../game/config/shop'
import { deriveLoadout, effectiveDepthLimitM, isAreaUnlocked, ownedBaits } from '../game/loadout'
import type { UpgradeCategory } from '../game/types'
import { hasMaterials } from './playerSlice'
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

export type PurchaseStatus = 'owned' | 'available' | 'tooExpensive' | 'needsMaterials' | 'locked'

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
  if (tier?.materials && !hasMaterials(state.player.materials, tier.materials)) return 'needsMaterials'
  return tier && state.player.gold >= tier.cost ? 'available' : 'tooExpensive'
}

export const selectNextTier = (state: RootState, category: UpgradeCategory): UpgradeTier | undefined =>
  getTier(category, state.player.upgrades[category] + 1)

export const selectMarketClosed = (s: RootState) => isMarketClosed(s.player.stats.deepestM)
export const selectLook = (s: RootState) => s.player.look
export const selectCosmetics = (s: RootState) => s.player.cosmetics
export const selectBoatName = (s: RootState) => s.player.boatName

const selectQuestLog = (s: RootState) => s.player.quests

/** Quests on offer: claimable first, then in progress, then done. */
export const selectQuests = createSelector([selectQuestLog, selectLoadout], (log, { boatLevel }) => {
  const rank = { ready: 0, active: 1, claimed: 2 }
  return QUEST_IDS.filter((id) => isQuestOffered(id, boatLevel))
    .map((id) => {
      const { progress = 0, claimed = false } = log[id] ?? {}
      const ready = progress >= getQuest(id).goal.count
      const status: keyof typeof rank = claimed ? 'claimed' : ready ? 'ready' : 'active'
      return { id, progress, status }
    })
    .sort((a, b) => rank[a.status] - rank[b.status])
})
