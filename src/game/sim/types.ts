/**
 * Contracts for the engine-agnostic simulation. No Phaser imports anywhere under src/game.
 *
 * Coordinates: world px. x in [0, WORLD_WIDTH], y increases downward, WATER_LEVEL_Y is the surface.
 * Time: `dt` is seconds; the simulation is always stepped at a fixed rate via FixedStepper.
 */
import type { AreaDef } from '../config/areas'
import type { BaitId } from '../config/baits'
import type { SpeciesId } from '../config/species'
import type { HookPhase } from '../bridge'

export type { HookPhase } from '../bridge'

// ---------------------------------------------------------------------------
// World / terrain
// ---------------------------------------------------------------------------

export interface Walls {
  /** x of the inner edge of the left wall (rock occupies 0..left). */
  left: number
  /** x of the inner edge of the right wall (rock occupies right..WORLD_WIDTH). */
  right: number
}

export interface WorldModel {
  readonly area: AreaDef
  /** Depth limit for this trip in px below the surface. */
  readonly depthLimitPx: number
  /**
   * Pure and deterministic in (area.terrain.seed, y) — no generation state, safe to call for any y.
   * Smooth (multi-octave value noise), eased to zero thickness at the surface.
   * For y <= WATER_LEVEL_Y returns { left: 0, right: WORLD_WIDTH }.
   */
  wallsAt(y: number): Walls
  /** Clamp an x into the open water at depth y, keeping `padding` px from the walls. */
  clampX(x: number, y: number, padding?: number): number
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

export interface HookInput {
  /** World-space steering target, or null when there is none (pointer outside canvas / no touch). */
  steer: { x: number; y: number } | null
  /** Sink faster (Space / Shift held). */
  fastSink: boolean
  /** Sideways acceleration from a current, px/s². */
  pushX?: number
}

export type HookEvent =
  | { type: 'castLanded' }
  | { type: 'depthLimitReached' }
  /** Hook is back at the rod tip. `fishIds` are the fish that were on the hook. */
  | { type: 'reelComplete'; fishIds: number[] }

export interface HookOptions {
  /** Max cast depth below the surface, px (from the weight upgrade). */
  castRangePx: number
  /** Hook hitbox size, px (from the hook upgrade). */
  sizePx: number
  /** Fish it can hold at once (default 1). */
  fishCapacity?: number
}

export interface HookModel {
  readonly phase: HookPhase
  readonly x: number
  readonly y: number
  /** Position at the previous fixed step — views interpolate between prev and current. */
  readonly prevX: number
  readonly prevY: number
  readonly vx: number
  readonly vy: number
  readonly sizePx: number
  readonly hookedFishIds: readonly number[]
  readonly fishCapacity: number

  /** Update the rod tip (boat bobs). In 'ready' the hook is snapped to it on the next step. */
  setRodTip(x: number, y: number): void
  /**
   * Start a cast toward a world point. Only valid in 'ready'. The target is clamped to
   * [minCastDepthPx, castRangePx] below the surface (and TUNING.hook.maxCastFraction of the depth limit) and into
   * open water. When the range exceeds
   * TUNING.hook.castRangePx the target depth is scaled up, so the whole range fits on screen.
   * Returns false if the cast was not started.
   */
  cast(targetX: number, targetY: number, world: WorldModel): boolean
  /** Begin reeling in from 'casting', 'falling' or 'resting' (stopped at the depth limit). No-op otherwise. */
  reel(): void
  /** Attach a fish or chest ('falling', 'resting' or 'reeling', while there is room). The first one starts the reel. Returns success. */
  attachFish(fishId: number): boolean
  /** Advance by dt seconds. Collides with the walls and enforces the depth limit. */
  step(dt: number, input: HookInput, world: WorldModel): HookEvent[]
}

// ---------------------------------------------------------------------------
// Fish
// ---------------------------------------------------------------------------

export interface FishState {
  /** Deterministic per (chunk, index) so a culled chunk respawns the same fish. */
  id: number
  species: SpeciesId
  x: number
  y: number
  prevX: number
  prevY: number
  /** Swim direction. Sprites face left by default, so flip when dir === 1. */
  dir: 1 | -1
  /** Base swim speed, px/s. */
  speedPx: number
  /** Visible body length, px. */
  lengthPx: number
  weightKg: number
  /** Integer gold. */
  value: number
  /** Random bob phase (radians). */
  bobPhase: number
  /** Axis-aligned hitbox centred on (x, y), px. */
  hitboxW: number
  hitboxH: number
  /** > 0 while fleeing; cannot be caught. ms remaining. */
  scaredMs: number
}

export interface ViewRange {
  /** Visible world-y range of the camera. */
  top: number
  bottom: number
}

export interface FishHookInfo {
  x: number
  y: number
  /** True while the hook is falling (fish react to it). */
  attracting: boolean
  bait?: BaitId | null
}

export interface FishModel {
  readonly fish: ReadonlyMap<number, FishState>
  /**
   * Spawn chunks entering [view.top - margin, view.bottom + margin], cull chunks outside it,
   * then move every fish (wall turning, bobbing, hook attraction, fleeing).
   */
  update(dt: number, world: WorldModel, view: ViewRange, hook: FishHookInfo | null): void
  /** Remove a fish permanently (caught). It will not respawn when its chunk reloads. */
  remove(id: number): FishState | undefined
  /** Make a fish flee sideways from `fromX` for TUNING.fish.scaredMs. */
  scare(id: number, fromX: number): void
}

// ---------------------------------------------------------------------------
// Factories (implemented in src/game/sim/*.ts)
// ---------------------------------------------------------------------------

export type CreateWorld = (area: AreaDef, depthLimitM: number) => WorldModel
export type CreateHook = (options: HookOptions, rodTip: { x: number; y: number }) => HookModel
export type CreateFishPopulation = (area: AreaDef, seed: number) => FishModel
