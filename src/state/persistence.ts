import { AREA_ORDER, isAreaId } from '../game/config/areas'
import {
  BOAT_NAME_MAX,
  COSMETIC_IDS,
  COSMETICS,
  type CosmeticKind,
  type Look,
} from '../game/config/cosmetics'
import { getQuest, QUEST_IDS, type QuestLog } from '../game/config/quests'
import { MARKET_CLOSES_AT, type DeepestDepths } from '../game/config/story'
import { SPECIES, type SpeciesId } from '../game/config/species'
import { MATERIAL_IDS, type MaterialCounts, type MaterialId } from '../game/config/materials'
import type { CaughtFish, TripResult, UpgradeLevels } from '../game/types'
import { UPGRADE_CATEGORIES } from '../game/config/shop'
import { DEFAULT_UPGRADES, isValidUpgradeLevels, ownedBaits } from '../game/loadout'
import type { PlayerState } from './playerSlice'

export const SAVE_KEY = 'penguin-fishing/save'
/** An unreadable or newer save is kept here instead of being overwritten by the fresh game. */
export const BACKUP_KEY = `${SAVE_KEY}/backup`
export const SAVE_VERSION = 4

interface SaveFile {
  version: typeof SAVE_VERSION
  player: PlayerState
}

const asRecord = (raw: unknown): Record<string, unknown> =>
  typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {}

const isFiniteNonNeg = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0

/** Keep known materials with positive whole counts. */
function parseMaterials(raw: unknown): MaterialCounts {
  const out: MaterialCounts = {}
  for (const id of MATERIAL_IDS) {
    const n = asRecord(raw)[id]
    if (isFiniteNonNeg(n) && n >= 1) out[id] = Math.floor(n)
  }
  return out
}

function parseQuests(raw: unknown): QuestLog {
  const out: QuestLog = {}
  for (const id of QUEST_IDS) {
    const q = asRecord(asRecord(raw)[id])
    if (!isFiniteNonNeg(q.progress)) continue
    const progress = Math.min(getQuest(id).goal.count, Math.floor(q.progress))
    out[id] = { progress, claimed: q.claimed === true }
  }
  return out
}

function parseDeepest(raw: unknown): DeepestDepths {
  const out: DeepestDepths = {}
  for (const id of AREA_ORDER) {
    const depth = asRecord(raw)[id]
    if (isFiniteNonNeg(depth)) out[id] = depth
  }
  return out
}

const numberOr0 = (v: unknown): number => (isFiniteNonNeg(v) ? v : 0)

const isMaterialId = (v: unknown): v is MaterialId => MATERIAL_IDS.some((id) => id === v)

const isSpeciesId = (v: unknown): v is SpeciesId =>
  typeof v === 'string' && Object.prototype.hasOwnProperty.call(SPECIES, v)

function parseFish(raw: unknown): CaughtFish | undefined {
  const f = asRecord(raw)
  if (typeof f.id !== 'string' || !isSpeciesId(f.species)) return undefined
  if (!isFiniteNonNeg(f.weightKg) || !isFiniteNonNeg(f.value)) return undefined
  return { id: f.id, species: f.species, weightKg: f.weightKg, value: f.value }
}

function parseTrip(raw: unknown): TripResult | null {
  const t = asRecord(raw)
  if (!isAreaId(t.areaId) || !Array.isArray(t.fish)) return null
  return {
    areaId: t.areaId,
    fish: t.fish.map(parseFish).filter((f) => f !== undefined),
    totalValue: numberOr0(t.totalValue),
    totalWeightKg: numberOr0(t.totalWeightKg),
    endedAt: numberOr0(t.endedAt),
    loot: parseMaterials(t.loot),
    chests: Array.isArray(t.chests) ? t.chests.filter(isMaterialId) : [],
    lineBroken: t.lineBroken === true,
    maxDepthM: numberOr0(t.maxDepthM),
  }
}

function parseBestCatches(raw: unknown): PlayerState['stats']['bestCatchKg'] {
  const out: PlayerState['stats']['bestCatchKg'] = {}
  for (const [id, kg] of Object.entries(asRecord(raw))) {
    if (isSpeciesId(id) && isFiniteNonNeg(kg)) out[id] = kg
  }
  return out
}

/** v1 -> v2 added upgrade categories (everything else it added is defaulted by parsePlayer). */
function migrateV1(raw: unknown): unknown {
  const p = asRecord(raw)
  if (typeof p.upgrades !== 'object' || p.upgrades === null) return raw
  return { ...p, upgrades: { ...DEFAULT_UPGRADES, ...p.upgrades } }
}

/** v3 -> v4 made the zones deeper. The market used to close at 450 m of the Deep Ocean: keep it closed. */
function migrateV3(raw: unknown): unknown {
  const p = asRecord(raw)
  const stats = asRecord(p.stats)
  const deepestM = asRecord(stats.deepestM)
  const { area, depthM } = MARKET_CLOSES_AT
  const deepest = deepestM[area]
  if (!isFiniteNonNeg(deepest) || deepest < 450) return raw
  return { ...p, stats: { ...stats, deepestM: { ...deepestM, [area]: Math.max(deepest, depthM) } } }
}

/** Validate & normalise an untrusted player object; returns undefined if unusable. */
export function parsePlayer(raw: unknown): PlayerState | undefined {
  const p = asRecord(raw)
  const { gold, upgrades: levels } = p
  if (!isFiniteNonNeg(gold) || !isValidUpgradeLevels(levels)) return undefined

  const upgrades = Object.fromEntries(UPGRADE_CATEGORIES.map((c) => [c, levels[c]])) as UpgradeLevels
  const stats = asRecord(p.stats)
  const ownedRaw: unknown[] = Array.isArray(p.cosmetics) ? p.cosmetics : []
  const cosmetics = COSMETIC_IDS.filter((id) => ownedRaw.includes(id))
  const worn = (kind: CosmeticKind): Look['hat'] =>
    cosmetics.find((id) => COSMETICS[id].kind === kind && id === asRecord(p.look)[kind]) ?? null

  return {
    gold: Math.floor(gold),
    upgrades,
    stats: {
      tripsCompleted: numberOr0(stats.tripsCompleted),
      fishCaught: numberOr0(stats.fishCaught),
      totalEarned: numberOr0(stats.totalEarned),
      bestCatchKg: parseBestCatches(stats.bestCatchKg),
      deepestM: parseDeepest(stats.deepestM),
    },
    materials: parseMaterials(p.materials),
    equippedBait: ownedBaits(upgrades).find((b) => b === p.equippedBait) ?? null,
    quests: parseQuests(p.quests),
    cosmetics,
    look: { hat: worn('hat'), paint: worn('paint') },
    boatName: typeof p.boatName === 'string' ? p.boatName.slice(0, BOAT_NAME_MAX) : '',
    lastTrip: parseTrip(p.lastTrip),
  }
}

/** Migrate any known save format to the current one. */
export function migrateSave(raw: unknown): PlayerState | undefined {
  const { version, player } = asRecord(raw)
  switch (version) {
    case 1:
      return parsePlayer(migrateV3(migrateV1(player)))
    case 2: // v3 only added fields, which parsePlayer defaults
    case 3:
      return parsePlayer(migrateV3(player))
    case SAVE_VERSION:
      return parsePlayer(player)
    default:
      return undefined
  }
}

const storage = (): Storage | undefined => {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage
  } catch {
    return undefined
  }
}

const tryParse = (text: string): unknown => {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

/** Load the save. One that cannot be used is backed up first, because the fresh game will overwrite it. */
export function loadPlayer(): PlayerState | undefined {
  try {
    const store = storage()
    const text = store?.getItem(SAVE_KEY)
    if (!store || !text) return undefined
    const player = migrateSave(tryParse(text))
    if (!player) {
      store.setItem(BACKUP_KEY, text)
      console.warn(`[save] unusable save, kept a copy under "${BACKUP_KEY}"`)
    }
    return player
  } catch (error) {
    console.warn('[save] could not read the save', error)
    return undefined
  }
}

export function savePlayer(player: PlayerState): void {
  try {
    const file: SaveFile = { version: SAVE_VERSION, player }
    storage()?.setItem(SAVE_KEY, JSON.stringify(file))
  } catch (error) {
    console.warn('[save] could not write save', error)
  }
}

export function clearSave(): void {
  try {
    storage()?.removeItem(SAVE_KEY)
  } catch {
    // ignore
  }
}
