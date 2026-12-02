import { createSlice, type PayloadAction } from '@reduxjs/toolkit'
import type { AreaId } from '../game/config/areas'
import type { BaitId } from '../game/config/baits'
import { MATERIAL_IDS, type MaterialCounts } from '../game/config/materials'
import {
  BOAT_NAME_MAX,
  getCosmetic,
  PLAIN_LOOK,
  type CosmeticId,
  type CosmeticKind,
  type Look,
} from '../game/config/cosmetics'
import {
  countTowardGoal,
  getQuest,
  isQuestOffered,
  QUEST_IDS,
  type QuestId,
  type QuestLog,
} from '../game/config/quests'
import { isMarketClosed, MARKET_CLOSES_AT, type DeepestDepths } from '../game/config/story'
import { getTier } from '../game/config/shop'
import type { SpeciesId } from '../game/config/species'
import { TUNING } from '../game/config/tuning'
import { DEFAULT_UPGRADES, deriveLoadout, ownedBaits } from '../game/loadout'
import type { CaughtFish, TripResult, UpgradeCategory, UpgradeLevels } from '../game/types'

export interface PlayerStats {
  tripsCompleted: number
  fishCaught: number
  totalEarned: number
  /** Heaviest fish per species, kg. */
  bestCatchKg: Partial<Record<SpeciesId, number>>
  deepestM: DeepestDepths
}

export interface PlayerState {
  gold: number
  upgrades: UpgradeLevels
  stats: PlayerStats
  materials: MaterialCounts
  /** Bait put on the hook (always an owned one). */
  equippedBait: BaitId | null
  quests: QuestLog
  cosmetics: CosmeticId[]
  look: Look
  /** Empty until the player names the boat. */
  boatName: string
  /** The most recent trip, shown on the results screen. Gold for it has already been credited. */
  lastTrip: TripResult | null
}

export const createInitialPlayerState = (): PlayerState => ({
  gold: TUNING.economy.startingGold,
  upgrades: { ...DEFAULT_UPGRADES },
  stats: { tripsCompleted: 0, fishCaught: 0, totalEarned: 0, bestCatchKg: {}, deepestM: {} },
  materials: {},
  equippedBait: null,
  quests: {},
  cosmetics: [],
  look: { ...PLAIN_LOOK },
  boatName: '',
  lastTrip: null,
})

const addMaterials = (state: PlayerState, gained: MaterialCounts) => {
  for (const id of MATERIAL_IDS) {
    const n = gained[id]
    if (n) state.materials[id] = (state.materials[id] ?? 0) + n
  }
}

export const hasMaterials = (held: MaterialCounts, needed: MaterialCounts): boolean =>
  MATERIAL_IDS.every((id) => (held[id] ?? 0) >= (needed[id] ?? 0))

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
        addMaterials(state, trip.loot)
        for (const id of trip.chests) addMaterials(state, { [id]: 1 })
        const deepest = state.stats.deepestM[trip.areaId] ?? 0
        if (trip.maxDepthM > deepest) state.stats.deepestM[trip.areaId] = trip.maxDepthM
        const { boatLevel } = deriveLoadout(state.upgrades)
        for (const id of QUEST_IDS) {
          const { goal } = getQuest(id)
          const gained = countTowardGoal(goal, trip.areaId, trip.fish)
          if (gained === 0 || !isQuestOffered(id, boatLevel)) continue
          const { progress = 0, claimed = false } = state.quests[id] ?? {}
          state.quests[id] = { progress: Math.min(goal.count, progress + gained), claimed }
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
          chests = [],
          lineBroken = false,
          maxDepthM = 0,
        }: Partial<Pick<TripResult, 'endedAt' | 'loot' | 'chests' | 'lineBroken' | 'maxDepthM'>> = {},
      ) {
        const payload: TripResult = {
          areaId,
          fish,
          totalValue: fish.reduce((sum, f) => sum + f.value, 0),
          totalWeightKg: round2(fish.reduce((sum, f) => sum + f.weightKg, 0)),
          endedAt,
          loot,
          chests,
          lineBroken,
          maxDepthM,
        }
        return { payload }
      },
    },

    /** Buy (or, at the Workshop, craft) the next tier of a category. Cost is looked up here; invalid purchases are ignored. */
    purchaseUpgrade(state, action: PayloadAction<{ category: UpgradeCategory }>) {
      const { category } = action.payload
      const current = state.upgrades[category]
      const next = getTier(category, current + 1)
      if (!next || state.gold < next.cost) return
      if (next.materials) {
        if (!isMarketClosed(state.stats.deepestM) || !hasMaterials(state.materials, next.materials)) return
        for (const id of MATERIAL_IDS) {
          const n = next.materials[id]
          if (n) state.materials[id] = (state.materials[id] ?? 0) - n
        }
      }
      state.gold -= next.cost
      state.upgrades[category] = current + 1
    },

    /** Put a bait on the hook, or none. Baits the player does not own are ignored. */
    equipBait(state, action: PayloadAction<BaitId | null>) {
      const bait = action.payload
      if (bait === null || ownedBaits(state.upgrades).includes(bait)) state.equippedBait = bait
    },

    /** Collect a finished quest's reward, once. */
    claimQuest(state, action: PayloadAction<QuestId>) {
      const quest = state.quests[action.payload]
      const { goal, reward } = getQuest(action.payload)
      if (!quest || quest.claimed || quest.progress < goal.count) return
      quest.claimed = true
      state.gold += reward.gold ?? 0
      state.stats.totalEarned += reward.gold ?? 0
      addMaterials(state, reward.materials ?? {})
      if (reward.cosmetic && !state.cosmetics.includes(reward.cosmetic)) state.cosmetics.push(reward.cosmetic)
    },

    buyCosmetic(state, action: PayloadAction<CosmeticId>) {
      const { cost } = getCosmetic(action.payload)
      if (cost === null || state.gold < cost || state.cosmetics.includes(action.payload)) return
      state.gold -= cost
      state.cosmetics.push(action.payload)
    },

    /** Wear an owned cosmetic, or nothing. */
    wearCosmetic(state, { payload }: PayloadAction<{ kind: CosmeticKind; id: CosmeticId | null }>) {
      const { kind, id } = payload
      if (id !== null && (getCosmetic(id).kind !== kind || !state.cosmetics.includes(id))) return
      state.look[kind] = id
    },

    renameBoat(state, action: PayloadAction<string>) {
      state.boatName = action.payload.slice(0, BOAT_NAME_MAX)
    },

    /** Development cheat: jump to Act 4's closed market, with materials to craft. */
    devOpenWorkshop(state) {
      state.stats.deepestM[MARKET_CLOSES_AT.area] = MARKET_CLOSES_AT.depthM
      for (const id of MATERIAL_IDS) state.materials[id] = (state.materials[id] ?? 0) + 10
    },

    resetProgress: () => createInitialPlayerState(),

    /** Development cheat (only exposed by the DEV debug panel). */
    devAddGold(state, action: PayloadAction<number>) {
      state.gold = Math.max(0, state.gold + Math.round(action.payload))
    },
  },
})

export const {
  tripCompleted,
  purchaseUpgrade,
  equipBait,
  claimQuest,
  buyCosmetic,
  wearCosmetic,
  renameBoat,
  devOpenWorkshop,
  resetProgress,
  devAddGold,
} = playerSlice.actions
export default playerSlice.reducer
