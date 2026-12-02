import type { AreaDef, EncounterKind } from '../config/areas'
import type { MaterialId } from '../config/materials'
import { TUNING } from '../config/tuning'
import { toMeters, toPx, WATER_LEVEL_Y, WORLD_WIDTH } from '../units'
import { hashSeed, mulberry32, pickWeighted, randRange } from './rng'
import type { FishView, WorldModel } from './types'

/** A hazard or treasure chest in the water. The box (w x h) is centred on (x, y). */
export interface Encounter {
  readonly id: number
  readonly kind: EncounterKind
  x: number
  y: number
  prevX: number
  prevY: number
  readonly w: number
  readonly h: number
  /** Drift direction (for currents: the direction they push). */
  dir: 1 | -1
  readonly phase: number
  readonly baseY: number
  /** What a chest holds. */
  readonly material: MaterialId | null
}

export interface HookBox {
  x: number
  y: number
  prevY: number
  sizePx: number
}

const ID_STRIDE = 1000
const SALT = 0x454e4354 // 'ENCT'

/** Hazards and chests, spawned in the same deterministic vertical chunks as the fish. */
export class Encounters {
  private readonly area: AreaDef
  private readonly seed: number
  private readonly chunks = new Map<number, Encounter[]>()
  private readonly removed = new Set<number>()
  private time = 0

  constructor(area: AreaDef, seed: number) {
    this.area = area
    this.seed = seed
  }

  *all(): IterableIterator<Encounter> {
    for (const list of this.chunks.values()) yield* list
  }

  update(dt: number, world: WorldModel, view: FishView): void {
    this.time += dt
    const { chunkPx, activeMarginPx } = TUNING.fish
    const top = Math.max(0, view.top - activeMarginPx - WATER_LEVEL_Y)
    const bottom = Math.min(view.bottom + activeMarginPx - WATER_LEVEL_Y, world.depthLimitPx)
    const kMin = Math.floor(top / chunkPx)
    const kMax = bottom > top ? Math.ceil(bottom / chunkPx) - 1 : kMin - 1
    for (const k of [...this.chunks.keys()]) if (k < kMin || k > kMax) this.chunks.delete(k)
    for (let k = kMin; k <= kMax; k++) if (!this.chunks.has(k)) this.chunks.set(k, this.spawn(k, world))
    for (const e of this.all()) this.move(e, dt, world)
  }

  /** Everything overlapping the hook, including what it swept past vertically during the last step. */
  touching(hook: HookBox): Encounter[] {
    const midY = (hook.y + hook.prevY) / 2
    const reach = (hook.sizePx + Math.abs(hook.y - hook.prevY)) / 2
    return [...this.all()].filter(
      (e) => Math.abs(e.x - hook.x) < (e.w + hook.sizePx) / 2 && Math.abs(e.y - midY) < e.h / 2 + reach,
    )
  }

  /** Remove for the rest of the trip (an opened chest). */
  remove(id: number): void {
    this.removed.add(id)
    const k = Math.floor(id / ID_STRIDE)
    const list = this.chunks.get(k)
    if (list)
      this.chunks.set(
        k,
        list.filter((e) => e.id !== id),
      )
  }

  private spawn(k: number, world: WorldModel): Encounter[] {
    const { chunkPx } = TUNING.fish
    const { per100m, spawns, chestMaterials } = this.area.encounters
    const rng = mulberry32(hashSeed(this.seed, SALT, k))
    const expected = (per100m * chunkPx) / toPx(100)
    const whole = Math.floor(expected)
    const count = whole + (rng() < expected - whole ? 1 : 0)
    const list: Encounter[] = []
    for (let i = 0; i < count; i++) {
      const depth = randRange(rng, k * chunkPx, (k + 1) * chunkPx)
      const depthM = toMeters(depth)
      const rule = pickWeighted(
        rng,
        spawns.filter((r) => depthM >= r.minDepthM && depthM <= r.maxDepthM),
        (r) => r.weight,
      )
      const xRoll = rng()
      const dir: 1 | -1 = rng() < 0.5 ? -1 : 1
      const phase = rng() * Math.PI * 2
      const material = pickWeighted(rng, chestMaterials, () => 1) ?? null
      const id = k * ID_STRIDE + i
      if (!rule || this.removed.has(id)) continue
      const { w, h } = TUNING.encounters.size[rule.kind]
      if (depth + h / 2 + TUNING.encounters.jellyBobPx >= world.depthLimitPx) continue
      const y = WATER_LEVEL_Y + depth
      const { left, right } = world.wallsAt(y)
      let x: number
      if (rule.kind === 'current') x = WORLD_WIDTH / 2
      else if (rule.kind === 'chest') x = dir === 1 ? right - w / 2 : left + w / 2
      else x = left + w / 2 + Math.max(0, right - left - w) * xRoll
      list.push({
        id,
        kind: rule.kind,
        x,
        y,
        prevX: x,
        prevY: y,
        w,
        h,
        dir,
        phase,
        baseY: y,
        material: rule.kind === 'chest' ? material : null,
      })
    }
    return list
  }

  private move(e: Encounter, dt: number, world: WorldModel): void {
    const t = TUNING.encounters
    e.prevX = e.x
    e.prevY = e.y
    if (e.kind === 'current' || e.kind === 'chest') return
    if (e.kind === 'jellyfish')
      e.y = e.baseY + Math.sin(this.time * t.jellyBobHz * Math.PI * 2 + e.phase) * t.jellyBobPx
    e.x += e.dir * t.driftSpeedPx[e.kind] * dt
    const { left, right } = world.wallsAt(e.y)
    if (e.x <= left + e.w / 2) {
      e.x = left + e.w / 2
      e.dir = 1
    } else if (e.x >= right - e.w / 2) {
      e.x = right - e.w / 2
      e.dir = -1
    }
  }
}
