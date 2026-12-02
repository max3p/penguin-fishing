import { createSlice, type PayloadAction } from '@reduxjs/toolkit'
import type { AreaId } from '../game/config/areas'
import type { BaitId } from '../game/config/baits'
import { MATERIAL_IDS, type MaterialCounts } from '../game/config/materials'
import { getTier, MAX_UPGRADE_LEVEL } from '../game/config/shop'
import type { SpeciesId } from '../game/config/species'
import { TUNING } from '../game/config/tuning'
import { DEFAULT_UPGRADES, ownedBaits } from '../game/loadout'
import type { CaughtFish, TripResult, UpgradeCategory, UpgradeLevels } from '../game/types'

export interface PlayerStats {
  tripsCompleted: number
  fishCaught: number
  totalEarned: number
  /** Heaviest fish per species, kg. */
  bestCatchKg: Partial<Record<SpeciesId, number>>
}

export interface PlayerState {
  gold: number
  upgrades: UpgradeLevels
  stats: PlayerStats
  materials: MaterialCounts
  /** Bait put on the hook (always an owned one). */
  equippedBait: BaitId | null
  /** The most recent trip, shown on the results screen. Gold for it has already been credited. */
  lastTrip: TripResult | null
}

export const createInitialPlayerState = (): PlayerState => ({
  gold: TUNING.economy.startingGold,
  upgrades: { ...DEFAULT_UPGRADES },
  stats: { tripsCompleted: 0, fishCaught: 0, totalEarned: 0, bestCatchKg: {} },
  materials: {},
  equippedBait: null,
  lastTrip: null,
})

const round2 = (n: number) => Math.round(n * 100) / 100

const playerSlice = createSlice({
  name: 'player',
  initialState: createInitialPlayerState,
  reducers: {
    /**
     * A fishing trip finished. Gold is credited here — immediately and exactly once — so no UI
     * interaction can lose a catch.
     */
    tripCompleted: {
      reducer(state, action: PayloadAction<TripResult>) {
        const trip = action.payload
        state.gold += trip.totalValue
        state.lastTrip = trip
        for (const id of MATERIAL_IDS) {
          const n = trip.loot[id]
          if (n) state.materials[id] = (state.materials[id] ?? 0) + n
        }
        state.stats.tripsCompleted += 1
        state.stats.fishCaught += trip.fish.length
        state.stats.totalEarned += trip.totalValue
        for (const f of trip.fish) {
          const best = state.stats.bestCatchKg[f.species] ?? 0
          if (f.weightKg > best) state.stats.bestCatchKg[f.species] = f.weightKg
        }
      },
      prepare(
        areaId: AreaId,
        fish: CaughtFish[],
        {
          endedAt = Date.now(),
          loot = {},
          lineBroken = false,
        }: Partial<Pick<TripResult, 'endedAt' | 'loot' | 'lineBroken'>> = {},
      ) {
        const payload: TripResult = {
          areaId,
          fish,
          totalValue: fish.reduce((sum, f) => sum + f.value, 0),
          totalWeightKg: round2(fish.reduce((sum, f) => sum + f.weightKg, 0)),
          endedAt,
          loot,
          lineBroken,
        }
        return { payload }
      },
    },

    /** Buy the next tier of a category. Cost is looked up here; invalid purchases are ignored. */
    purchaseUpgrade(state, action: PayloadAction<{ category: UpgradeCategory }>) {
      const { category } = action.payload
      const current = state.upgrades[category]
      if (current >= MAX_UPGRADE_LEVEL) return
      const next = getTier(category, current + 1)
      if (!next || state.gold < next.cost) return
      state.gold -= next.cost
      state.upgrades[category] = current + 1
    },

    /** Put a bait on the hook, or none. Baits the player does not own are ignored. */
    equipBait(state, action: PayloadAction<BaitId | null>) {
      const bait = action.payload
      if (bait === null || ownedBaits(state.upgrades).includes(bait)) state.equippedBait = bait
    },

    resetProgress: () => createInitialPlayerState(),

    /** Development cheat (only exposed by the DEV debug panel). */
    devAddGold(state, action: PayloadAction<number>) {
      state.gold = Math.max(0, state.gold + Math.round(action.payload))
    },
  },
})

export const { tripCompleted, purchaseUpgrade, equipBait, resetProgress, devAddGold } = playerSlice.actions
export default playerSlice.reducer
