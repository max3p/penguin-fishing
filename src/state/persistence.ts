import { isAreaId } from '../game/config/areas'
import { SPECIES } from '../game/config/species'
import { MATERIAL_IDS, type MaterialCounts } from '../game/config/materials'
import { DEFAULT_UPGRADES, isValidUpgradeLevels, ownedBaits } from '../game/loadout'
import { createInitialPlayerState, type PlayerState } from './playerSlice'

export const SAVE_KEY = 'penguin-fishing/save'
export const SAVE_VERSION = 2

interface SaveFile {
  version: typeof SAVE_VERSION
  player: PlayerState
}

const isFiniteNonNeg = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0

/** Keep known materials with positive whole counts. */
function parseMaterials(raw: unknown): MaterialCounts {
  const out: MaterialCounts = {}
  if (typeof raw !== 'object' || raw === null) return out
  for (const id of MATERIAL_IDS) {
    const n = (raw as Record<string, unknown>)[id]
    if (isFiniteNonNeg(n) && n >= 1) out[id] = Math.floor(n)
  }
  return out
}

/** v1 -> v2: weight, lantern and bait upgrades, materials, equipped bait, trip loot / lineBroken. */
function migrateV1(raw: unknown): unknown {
  if (typeof raw !== 'object' || raw === null) return raw
  const p = raw as Record<string, unknown>
  const upgrades = typeof p.upgrades === 'object' ? { ...DEFAULT_UPGRADES, ...p.upgrades } : p.upgrades
  const lastTrip =
    typeof p.lastTrip === 'object' && p.lastTrip !== null
      ? { ...p.lastTrip, loot: {}, lineBroken: false }
      : null
  return { ...p, upgrades, lastTrip, materials: {}, equippedBait: null }
}

/** Validate & normalise an untrusted player object; returns undefined if unusable. */
export function parsePlayer(raw: unknown): PlayerState | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined
  const p = raw as Record<string, unknown>
  if (!isFiniteNonNeg(p.gold) || !isValidUpgradeLevels(p.upgrades)) return undefined

  const base = createInitialPlayerState()
  const stats = (typeof p.stats === 'object' && p.stats !== null ? p.stats : {}) as Record<string, unknown>
  const best: PlayerState['stats']['bestCatchKg'] = {}
  if (typeof stats.bestCatchKg === 'object' && stats.bestCatchKg !== null) {
    for (const [k, v] of Object.entries(stats.bestCatchKg)) {
      if (Object.prototype.hasOwnProperty.call(SPECIES, k) && isFiniteNonNeg(v)) {
        best[k as keyof typeof SPECIES] = v
      }
    }
  }
  const lastTrip =
    typeof p.lastTrip === 'object' &&
    p.lastTrip !== null &&
    isAreaId((p.lastTrip as { areaId?: unknown }).areaId)
      ? ({
          ...p.lastTrip,
          loot: parseMaterials((p.lastTrip as { loot?: unknown }).loot),
          lineBroken: (p.lastTrip as { lineBroken?: unknown }).lineBroken === true,
        } as PlayerState['lastTrip'])
      : null

  return {
    gold: Math.floor(p.gold),
    upgrades: { ...p.upgrades },
    stats: {
      tripsCompleted: isFiniteNonNeg(stats.tripsCompleted) ? stats.tripsCompleted : base.stats.tripsCompleted,
      fishCaught: isFiniteNonNeg(stats.fishCaught) ? stats.fishCaught : base.stats.fishCaught,
      totalEarned: isFiniteNonNeg(stats.totalEarned) ? stats.totalEarned : base.stats.totalEarned,
      bestCatchKg: best,
    },
    materials: parseMaterials(p.materials),
    equippedBait: ownedBaits(p.upgrades).find((b) => b === p.equippedBait) ?? null,
    lastTrip,
  }
}

/** Migrate any known save format to the current one. */
export function migrateSave(raw: unknown): PlayerState | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined
  const version = (raw as { version?: unknown }).version
  switch (version) {
    case 1:
      return parsePlayer(migrateV1((raw as { player?: unknown }).player))
    case 2:
      return parsePlayer((raw as { player?: unknown }).player)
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

export function loadPlayer(): PlayerState | undefined {
  try {
    const text = storage()?.getItem(SAVE_KEY)
    return text ? migrateSave(JSON.parse(text)) : undefined
  } catch (error) {
    console.warn('[save] ignoring unreadable save', error)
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
