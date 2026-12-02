import type { CaughtFish } from '../types'
import { AREAS, type AreaId } from './areas'
import type { CosmeticId } from './cosmetics'
import type { MaterialCounts } from './materials'
import { SPECIES, type Rarity, type SpeciesId } from './species'

/** Every fish matching all the given conditions counts once. */
export interface QuestGoal {
  species?: SpeciesId
  rarity?: Rarity
  minKg?: number
  areaId?: AreaId
  count: number
}

export interface QuestReward {
  gold?: number
  materials?: MaterialCounts
  cosmetic?: CosmeticId
}

export interface QuestDef {
  giver: string
  title: string
  text: string
  /** Offered once the player's boat reaches this area. */
  areaId: AreaId
  goal: QuestGoal
  reward: QuestReward
}

export const QUESTS = {
  supper: {
    giver: 'Pip the Cook',
    title: 'Supper for Six',
    text: 'Bring in six herring.',
    areaId: 'frostbite_bay',
    goal: { species: 'herring', count: 6 },
    reward: { gold: 40 },
  },
  rocco_bet: {
    giver: 'Rocco',
    title: "Rocco's Bet",
    text: 'Land a cod of 4 kg or more. Bet you cannot.',
    areaId: 'frostbite_bay',
    goal: { species: 'atlantic_cod', minKg: 4, count: 1 },
    reward: { gold: 120, cosmetic: 'souwester' },
  },
  clear_as_ice: {
    giver: 'Old Marta',
    title: 'Clear as Ice',
    text: 'Catch two icefish. They only take shrimp.',
    areaId: 'frostbite_bay',
    goal: { species: 'icefish', count: 2 },
    reward: { gold: 100, materials: { driftwood: 2 } },
  },
  wolf_hunt: {
    giver: 'Harbour Master',
    title: 'Wolf at the Nets',
    text: 'Catch three wolffish.',
    areaId: 'shattered_glacier',
    goal: { species: 'wolffish', count: 3 },
    reward: { gold: 350, materials: { glacier_ice: 2 } },
  },
  reef_colours: {
    giver: 'Nell the Painter',
    title: 'Colours of the Reef',
    text: 'Catch eight parrotfish for their colours.',
    areaId: 'coral_shallows',
    goal: { species: 'parrotfish', count: 8 },
    reward: { cosmetic: 'coral', materials: { coral_shard: 1 } },
  },
  kraken: {
    giver: 'Old Marta',
    title: 'The Striped Tale',
    text: 'Catch a striped krakenfish. They are real!',
    areaId: 'deep_ocean',
    goal: { species: 'krakenfish', count: 1 },
    reward: { gold: 800, cosmetic: 'kraken_cap' },
  },
  epic_table: {
    giver: 'Pip the Cook',
    title: 'A Feast for the Bay',
    text: 'Land five epic fish, any kind.',
    areaId: 'deep_ocean',
    goal: { rarity: 'epic', count: 5 },
    reward: { gold: 1000, materials: { rig_scrap: 2 } },
  },
  emperor: {
    giver: 'Harbour Master',
    title: 'Silver Emperor',
    text: 'Catch the Silver Emperor.',
    areaId: 'moonlit_abyss',
    goal: { species: 'silver_emperor', count: 1 },
    reward: { gold: 3000, cosmetic: 'silver' },
  },
} satisfies Record<string, QuestDef>

export type QuestId = keyof typeof QUESTS

export const QUEST_IDS = Object.keys(QUESTS) as QuestId[]

export const getQuest = (id: QuestId): QuestDef => QUESTS[id]

export interface QuestState {
  progress: number
  claimed: boolean
}

export type QuestLog = Partial<Record<QuestId, QuestState>>

export const isQuestOffered = (id: QuestId, boatLevel: number): boolean =>
  AREAS[QUESTS[id].areaId].requiredBoatLevel <= boatLevel

/** How many of these fish (caught in `areaId`) count toward the goal. */
export const countTowardGoal = (goal: QuestGoal, areaId: AreaId, fish: readonly CaughtFish[]): number =>
  goal.areaId !== undefined && goal.areaId !== areaId
    ? 0
    : fish.filter(
        (f) =>
          (goal.species === undefined || f.species === goal.species) &&
          (goal.rarity === undefined || SPECIES[f.species].rarity === goal.rarity) &&
          f.weightKg >= (goal.minKg ?? 0),
      ).length
