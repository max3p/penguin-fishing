import type { AreaDef } from '../config/areas'
import { getSpecies, type SpeciesId } from '../config/species'
import { TUNING } from '../config/tuning'
import { toMeters, toPx, WATER_LEVEL_Y } from '../units'
import { bites } from './collision'
import { hashSeed, mulberry32, pickWeighted, randRange, type Rng } from './rng'
import type { CreateFishPopulation, FishHookInfo, FishModel, FishState, FishView, WorldModel } from './types'

/** Fish ids are `chunk * FISH_ID_STRIDE + index`. */
export const FISH_ID_STRIDE = 1000

/** Hitbox as a fraction of body length (the sprite's visible body is ~119x45 px of a 128 px frame). */
const HITBOX_W_PER_LENGTH = 0.9
const HITBOX_H_PER_LENGTH = 0.38

/** Chunk index that a fish id belongs to. */
export const chunkOfFishId = (id: number): number => Math.floor(id / FISH_ID_STRIDE)

export interface FishStats {
  lengthPx: number
  weightKg: number
  value: number
  speedPx: number
  hitboxW: number
  hitboxH: number
  bobPhase: number
}

/**
 * Roll the per-individual stats of a fish. Always consumes exactly 5 values from `rng`.
 * Weight scales with length³ relative to the species' max-length weight.
 */
export function rollFishStats(speciesId: SpeciesId, rng: Rng): FishStats {
  const sp = getSpecies(speciesId)
  const { weightVariation, valueVariation } = TUNING.fish
  const lengthPx = randRange(rng, sp.minLengthPx, sp.maxLengthPx)
  const rel = lengthPx / sp.maxLengthPx
  const rawWeight = sp.maxWeightKg * rel ** 3 * (1 + randRange(rng, -weightVariation, weightVariation))
  const weightKg = Math.max(0.05, Math.round(rawWeight * 100) / 100)
  const value = Math.max(
    1,
    Math.round(sp.valuePerKg * weightKg * (1 + randRange(rng, -valueVariation, valueVariation))),
  )
  const speedPx = toPx(randRange(rng, sp.minSpeedMps, sp.maxSpeedMps))
  const bobPhase = randRange(rng, 0, Math.PI * 2)
  return {
    lengthPx,
    weightKg,
    value,
    speedPx,
    hitboxW: lengthPx * HITBOX_W_PER_LENGTH,
    hitboxH: lengthPx * HITBOX_H_PER_LENGTH,
    bobPhase,
  }
}

/** Expected number of fish per chunk for an area. */
export const expectedFishPerChunk = (area: AreaDef): number =>
  (area.fish.densityPer100m * TUNING.fish.chunkPx) / toPx(100)

class FishPopulation implements FishModel {
  private readonly area: AreaDef
  private readonly seed: number
  private readonly live = new Map<number, FishState>()
  /** Un-bobbed vertical position per fish (attraction moves it). */
  private readonly baseY = new Map<number, number>()
  private readonly chunkFish = new Map<number, number[]>()
  private readonly removed = new Set<number>()
  private simTime = 0

  constructor(area: AreaDef, seed: number) {
    this.area = area
    this.seed = seed
  }

  get fish(): ReadonlyMap<number, FishState> {
    return this.live
  }

  update(dt: number, world: WorldModel, view: FishView, hook: FishHookInfo | null): void {
    this.simTime += dt
    this.updateChunks(world, view)
    for (const f of this.live.values()) this.moveFish(f, dt, world, hook)
  }

  remove(id: number): FishState | undefined {
    this.removed.add(id)
    const f = this.live.get(id)
    if (!f) return undefined
    this.live.delete(id)
    this.baseY.delete(id)
    const ids = this.chunkFish.get(chunkOfFishId(id))
    if (ids) {
      const i = ids.indexOf(id)
      if (i >= 0) ids.splice(i, 1)
    }
    return f
  }

  scare(id: number, fromX: number): void {
    const f = this.live.get(id)
    if (!f) return
    f.scaredMs = TUNING.fish.scaredMs
    f.dir = f.x >= fromX ? 1 : -1
  }

  // -------------------------------------------------------------------------

  private updateChunks(world: WorldModel, view: FishView): void {
    const { chunkPx, activeMarginPx } = TUNING.fish
    const top = Math.max(0, view.top - activeMarginPx - WATER_LEVEL_Y)
    const bottom = Math.min(view.bottom + activeMarginPx - WATER_LEVEL_Y, world.depthLimitPx)
    const wanted = new Set<number>()
    if (bottom > top) {
      const kMin = Math.floor(top / chunkPx)
      const kMax = Math.ceil(bottom / chunkPx) - 1
      for (let k = kMin; k <= kMax; k++) wanted.add(k)
    }
    for (const k of [...this.chunkFish.keys()]) {
      if (!wanted.has(k)) this.cullChunk(k)
    }
    for (const k of wanted) {
      if (!this.chunkFish.has(k)) this.spawnChunk(k, world)
    }
  }

  private cullChunk(k: number): void {
    for (const id of this.chunkFish.get(k) ?? []) {
      this.live.delete(id)
      this.baseY.delete(id)
    }
    this.chunkFish.delete(k)
  }

  private spawnChunk(k: number, world: WorldModel): void {
    const { chunkPx, minSpawnDepthM, bobAmplitudePx, wallPaddingPx } = TUNING.fish
    const rng = mulberry32(hashSeed(this.seed, k))
    const expected = expectedFishPerChunk(this.area)
    const whole = Math.floor(expected)
    const count = whole + (rng() < expected - whole ? 1 : 0)
    const lo = Math.max(k * chunkPx, toPx(minSpawnDepthM))
    // Keep the bob inside the limit too.
    const hi = Math.min((k + 1) * chunkPx, world.depthLimitPx - bobAmplitudePx - 1)
    const ids: number[] = []
    this.chunkFish.set(k, ids)
    if (!(hi > lo)) return

    for (let i = 0; i < count; i++) {
      // Consume the rng identically whether or not this fish was caught, so the rest of the chunk
      // respawns the same.
      const depth = randRange(rng, lo, hi)
      const depthM = toMeters(depth)
      const rule = pickWeighted(
        rng,
        this.area.fish.spawns.filter((r) => depthM >= r.minDepthM && depthM <= r.maxDepthM),
        (r) => r.weight,
      )
      if (!rule) continue
      const stats = rollFishStats(rule.species, rng)
      const xRoll = rng()
      const dir: 1 | -1 = rng() < 0.5 ? -1 : 1
      const id = k * FISH_ID_STRIDE + i
      if (this.removed.has(id)) continue

      const baseY = WATER_LEVEL_Y + depth
      const y = baseY + this.bobOffset(stats.speedPx, stats.bobPhase)
      const walls = world.wallsAt(y)
      const half = stats.hitboxW / 2 + wallPaddingPx
      const xLo = walls.left + half
      const xHi = walls.right - half
      const x = xHi > xLo ? xLo + (xHi - xLo) * xRoll : (walls.left + walls.right) / 2

      const f: FishState = {
        id,
        species: rule.species,
        x,
        y,
        prevX: x,
        prevY: y,
        dir,
        speedPx: stats.speedPx,
        lengthPx: stats.lengthPx,
        weightKg: stats.weightKg,
        value: stats.value,
        bobPhase: stats.bobPhase,
        hitboxW: stats.hitboxW,
        hitboxH: stats.hitboxH,
        scaredMs: 0,
      }
      this.live.set(id, f)
      this.baseY.set(id, baseY)
      ids.push(id)
    }
  }

  private bobOffset(speedPx: number, bobPhase: number): number {
    return Math.sin(this.simTime * (0.5 + speedPx / 100) + bobPhase) * TUNING.fish.bobAmplitudePx
  }

  /** Swim for one step, reacting to a falling hook. Moves x / dir and returns the change in base y. */
  private reactToHook(f: FishState, baseY: number, dt: number, hook: FishHookInfo | null): number {
    const t = TUNING.fish
    const sp = getSpecies(f.species)
    const bait = hook?.bait ?? null
    const lured = bait !== null && sp.bait === bait
    const dist = hook?.attracting ? Math.hypot(hook.x - f.x, hook.y - f.y) : Infinity
    let radius: number = t.attractRadiusPx
    let speed = f.speedPx
    let speedY: number = t.attractSpeedPx
    let toward: 1 | -1 = 1
    if (sp.behavior === 'skittish' && !lured) {
      radius = t.fleeRadiusPx
      speed *= t.fleeSpeedMultiplier
      speedY = t.reactSpeedYPx
      toward = -1
    } else if (sp.behavior === 'aggressive') {
      radius = t.chargeRadiusPx
      speed *= t.chargeSpeedMultiplier
      speedY = t.reactSpeedYPx
    }
    if (lured) radius = Math.max(radius, t.baitRadiusPx)

    if (!hook || dist >= radius || !bites(f.species, bait)) {
      f.x += f.dir * f.speedPx * dt
      return 0
    }
    const dx = hook.x - f.x
    const dy = hook.y - baseY
    if (toward === -1) {
      f.dir = dx > 0 ? -1 : 1
      f.x += f.dir * speed * dt
      return (dy > 0 ? -1 : 1) * speedY * dt
    }
    if (dx !== 0) f.dir = dx > 0 ? 1 : -1
    f.x += Math.sign(dx) * Math.min(Math.abs(dx), speed * dt)
    return Math.sign(dy) * Math.min(Math.abs(dy), speedY * dt)
  }

  private moveFish(f: FishState, dt: number, world: WorldModel, hook: FishHookInfo | null): void {
    const t = TUNING.fish
    f.prevX = f.x
    f.prevY = f.y
    let baseY = this.baseY.get(f.id) ?? f.y

    if (f.scaredMs > 0) {
      f.scaredMs = Math.max(0, f.scaredMs - dt * 1000)
      f.x += f.dir * f.speedPx * t.scaredSpeedMultiplier * dt
    } else {
      baseY += this.reactToHook(f, baseY, dt, hook)
    }

    const minBase = WATER_LEVEL_Y + toPx(t.minSpawnDepthM)
    const maxBase = WATER_LEVEL_Y + world.depthLimitPx - t.bobAmplitudePx - 1
    baseY = Math.min(maxBase, Math.max(minBase, baseY))
    this.baseY.set(f.id, baseY)
    f.y = baseY + this.bobOffset(f.speedPx, f.bobPhase)

    const walls = world.wallsAt(f.y)
    const half = f.hitboxW / 2 + t.wallPaddingPx
    const lo = walls.left + half
    const hi = walls.right - half
    if (lo > hi) {
      f.x = (walls.left + walls.right) / 2
    } else if (f.x <= lo) {
      f.x = lo
      f.dir = 1
    } else if (f.x >= hi) {
      f.x = hi
      f.dir = -1
    }
  }
}

export const createFishPopulation: CreateFishPopulation = (area, seed) => new FishPopulation(area, seed)
