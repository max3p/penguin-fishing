/**
 * The only channel between the Phaser game and the React UI.
 *
 *  Phaser -> React : `gameEvents.emit(...)` (HUD snapshots, catches, notices, trip end)
 *  React  -> Phaser: the `FishingController` returned by `createGame()`
 *
 * Neither side imports the other directly.
 */
import type { AreaId } from './config/areas'
import type { Look } from './config/cosmetics'
import type { MaterialCounts, MaterialId } from './config/materials'
import type { Loadout } from './loadout'
import type { CaughtFish } from './types'

// ---------------------------------------------------------------------------
// Typed emitter
// ---------------------------------------------------------------------------

type Handler<T> = (payload: T) => void

export interface Emitter<E> {
  on<K extends keyof E>(type: K, handler: Handler<E[K]>): () => void
  emit<K extends keyof E>(type: K, payload: E[K]): void
  /** Last payload emitted for `type` (useful for useSyncExternalStore snapshots). */
  last<K extends keyof E>(type: K): E[K] | undefined
  /** Forget cached `last` values (e.g. when a trip ends). */
  reset(): void
}

export function createEmitter<E>(): Emitter<E> {
  const handlers = new Map<keyof E, Set<Handler<never>>>()
  const lastValues = new Map<keyof E, unknown>()
  return {
    on(type, handler) {
      let set = handlers.get(type)
      if (!set) {
        set = new Set()
        handlers.set(type, set)
      }
      set.add(handler)
      return () => {
        set.delete(handler)
      }
    },
    emit(type, payload) {
      lastValues.set(type, payload)
      const set = handlers.get(type)
      if (!set) return
      for (const h of [...set]) (h as Handler<typeof payload>)(payload)
    },
    last(type) {
      return lastValues.get(type) as E[typeof type] | undefined
    },
    reset() {
      lastValues.clear()
    },
  }
}

// ---------------------------------------------------------------------------
// Event payloads
// ---------------------------------------------------------------------------

/** 'resting': at the depth limit: steers sideways, safe from damage, until it catches something or the player reels in. */
export type HookPhase = 'ready' | 'casting' | 'falling' | 'resting' | 'reeling'

/** Emitted by the fishing scene whenever any field changes (not every frame). */
export interface HudSnapshot {
  areaId: AreaId
  /** Name of the depth band the hook is in (see `AreaDef.subZones`). */
  subZone: string
  /** Whole metres. */
  depthM: number
  /** Length of the line. (The area's floor stays a mystery until the hook finds it.) */
  lineDepthM: number
  bucketKg: number
  /** May be Infinity. */
  capacityKg: number
  fishCount: number
  /** Integer gold value of the current bucket. */
  bucketValue: number
  phase: HookPhase
  bucketFull: boolean
  lineHp: number
  lineStrength: number
  hookedCount: number
  hookCapacity: number
}

export type NoticeKind =
  'bucketFull' | 'tooHeavy' | 'tooBig' | 'depthLimit' | 'lineDamaged' | 'loot' | 'needsBait'

export interface Notice {
  kind: NoticeKind
  message: string
}

export interface TripEnded {
  areaId: AreaId
  fish: CaughtFish[]
  /** Materials carried by special fish. */
  loot: MaterialCounts
  /** Contents of each chest found. */
  chests: MaterialId[]
  lineBroken: boolean
  /** Deepest the hook went, whole m. */
  maxDepthM: number
}

export interface GameEvents {
  hud: HudSnapshot
  fishCaught: CaughtFish
  notice: Notice
  /** Fired once when a fishing trip finishes (Village button, ESC, or controller.endTrip()). */
  tripEnded: TripEnded
}

export const gameEvents = createEmitter<GameEvents>()

// ---------------------------------------------------------------------------
// React -> Phaser
// ---------------------------------------------------------------------------

export interface StartFishingParams {
  areaId: AreaId
  loadout: Loadout
  look: Look
}

export interface FishingController {
  /** Start (or restart) a fishing trip. Safe to call before the game has finished booting. */
  startFishing(params: StartFishingParams): void
  /**
   * End the current trip. The scene emits `tripEnded` exactly once (a fish that is
   * currently hooked is kept if it fits in the bucket) and then stops.
   * No-op if no trip is running.
   */
  endTrip(): void
}

export interface GameHandle {
  controller: FishingController
  destroy(): void
}
