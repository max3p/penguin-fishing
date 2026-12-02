import { TUNING } from '../config/tuning'
import { WATER_LEVEL_Y } from '../units'
import type { CreateHook, HookEvent, HookInput, HookModel, HookOptions, HookPhase, WorldModel } from './types'

export const easeInOutQuad = (t: number): number => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2)

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t
const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v))

/** Reel duration (ms) for a reel of `distancePx`: proportional to distance, clamped to [reelMinMs, reelMaxMs]. */
export function reelDurationMs(distancePx: number): number {
  const { reelSpeedPxPerSec, reelMinMs, reelMaxMs } = TUNING.hook
  return clamp((distancePx / reelSpeedPxPerSec) * 1000, reelMinMs, reelMaxMs)
}

/** Tolerance for float drift in accumulated step times, ms. */
const TIME_EPSILON_MS = 1e-6

interface Tween {
  startX: number
  startY: number
  elapsedMs: number
  durationMs: number
}

/** Linear progress in [0, 1]; an exact multiple of the step length finishes on time despite float drift. */
const tweenProgress = (tw: Tween): number =>
  tw.elapsedMs >= tw.durationMs - TIME_EPSILON_MS ? 1 : tw.elapsedMs / tw.durationMs

interface CastTween extends Tween {
  targetX: number
  targetY: number
  arcH: number
}

class Hook implements HookModel {
  readonly sizePx: number
  private readonly castRangePx: number

  private _phase: HookPhase = 'ready'
  private _x: number
  private _y: number
  private _prevX: number
  private _prevY: number
  private _vx = 0
  private _vy = 0
  readonly fishCapacity: number
  private _hookedFishIds: number[] = []
  /** Sideways steering accumulated during the reel, px. */
  private reelOffsetX = 0

  private tipX: number
  private tipY: number
  private castTween: CastTween | null = null
  private reelTween: Tween | null = null

  constructor(options: HookOptions, rodTip: { x: number; y: number }) {
    this.sizePx = options.sizePx
    this.castRangePx = options.castRangePx
    this.fishCapacity = options.fishCapacity ?? 1
    this.tipX = rodTip.x
    this.tipY = rodTip.y
    this._x = this._prevX = rodTip.x
    this._y = this._prevY = rodTip.y
  }

  get phase(): HookPhase {
    return this._phase
  }
  get x(): number {
    return this._x
  }
  get y(): number {
    return this._y
  }
  get prevX(): number {
    return this._prevX
  }
  get prevY(): number {
    return this._prevY
  }
  get vx(): number {
    return this._vx
  }
  get vy(): number {
    return this._vy
  }
  get hookedFishIds(): readonly number[] {
    return this._hookedFishIds
  }

  setRodTip(x: number, y: number): void {
    this.tipX = x
    this.tipY = y
  }

  cast(targetX: number, targetY: number, world: WorldModel): boolean {
    if (this._phase !== 'ready') return false
    const { minCastDepthPx, castDurationMs, castArcMaxPx, maxCastFraction } = TUNING.hook
    // Never right onto the floor: that would reel straight back in.
    const floor = Math.min(world.depthLimitPx - 1, world.depthLimitPx * maxCastFraction)
    const maxDepth = Math.min(floor, Math.max(minCastDepthPx, this.castRangePx))
    const scale = Math.max(1, maxDepth / TUNING.hook.castRangePx)
    const depth = clamp((targetY - WATER_LEVEL_Y) * scale, Math.min(minCastDepthPx, maxDepth), maxDepth)
    const ty = WATER_LEVEL_Y + depth
    const tx = world.clampX(targetX, ty, this.sizePx / 2)
    const startX = this.tipX
    const startY = this.tipY
    const dist = Math.hypot(tx - startX, ty - startY)
    this._x = startX
    this._y = startY
    this._vx = 0
    this._vy = 0
    this.castTween = {
      startX,
      startY,
      targetX: tx,
      targetY: ty,
      arcH: Math.min(castArcMaxPx, dist * 0.3),
      elapsedMs: 0,
      durationMs: castDurationMs,
    }
    this._phase = 'casting'
    return true
  }

  reel(): void {
    if (this._phase === 'casting' || this._phase === 'falling' || this._phase === 'resting') this.startReel()
  }

  attachFish(fishId: number): boolean {
    if (this._phase !== 'falling' && this._phase !== 'resting' && this._phase !== 'reeling') return false
    if (this._hookedFishIds.length >= this.fishCapacity) return false
    this._hookedFishIds.push(fishId)
    if (this._phase !== 'reeling') this.startReel()
    return true
  }

  step(dt: number, input: HookInput, world: WorldModel): HookEvent[] {
    this._prevX = this._x
    this._prevY = this._y
    const events: HookEvent[] = []
    switch (this._phase) {
      case 'ready':
        this._x = this.tipX
        this._y = this.tipY
        break
      case 'casting':
        this.stepCast(dt, world, events)
        break
      case 'falling':
        this.stepFall(dt, input, world, events)
        break
      case 'resting':
        this.stepRest(dt, input, world)
        break
      case 'reeling':
        this.stepReel(dt, input, world, events)
        break
    }
    return events
  }

  private startReel(): void {
    const dist = Math.hypot(this._x - this.tipX, this._y - this.tipY)
    this.castTween = null
    this.reelTween = { startX: this._x, startY: this._y, elapsedMs: 0, durationMs: reelDurationMs(dist) }
    this.reelOffsetX = 0
    this._vx = 0
    this._vy = 0
    this._phase = 'reeling'
  }

  private stepCast(dt: number, world: WorldModel, events: HookEvent[]): void {
    const tw = this.castTween
    if (!tw) return
    tw.elapsedMs += dt * 1000
    const t = tweenProgress(tw)
    if (t >= 1) {
      this._x = tw.targetX
      this._y = tw.targetY
      this._vx = 0
      this._vy = 0
      this.castTween = null
      this._phase = 'falling'
      events.push({ type: 'castLanded' })
      return
    }
    const e = easeInOutQuad(t)
    const y = lerp(tw.startY, tw.targetY, e) - 4 * tw.arcH * e * (1 - e)
    this._y = y
    this._x = world.clampX(lerp(tw.startX, tw.targetX, e), y, this.sizePx / 2)
  }

  private stepFall(dt: number, input: HookInput, world: WorldModel, events: HookEvent[]): void {
    const h = TUNING.hook
    let vx = this._vx
    let vy = this._vy
    const steer = input.steer
    if (steer !== null && steer.y > WATER_LEVEL_Y) {
      const tx = steer.x
      const ty = clamp(steer.y, Math.max(this._y - 500, WATER_LEVEL_Y + 20), this._y + 700)
      vx += (tx - this._x) * h.springStrength * dt
      vy += (ty - this._y) * h.springStrength * h.verticalInfluence * dt
      const damp = h.dampingPer60 ** (dt * 60)
      vx *= damp
      vy *= damp
    } else {
      const damp = (h.dampingPer60 * h.idleDampingPer60) ** (dt * 60)
      vx *= damp
      vy *= damp
    }
    vx = clamp(vx, -h.maxVelocityX, h.maxVelocityX)
    vy = clamp(vy, -h.maxVelocityY, h.maxVelocityY)
    vx += (input.pushX ?? 0) * dt
    vy += h.gravity * (input.fastSink ? h.fastSinkMultiplier : 1) * dt

    let x = this._x + vx * dt
    let y = this._y + vy * dt

    const minY = WATER_LEVEL_Y + h.minFallDepthPx
    if (y < minY) {
      y = minY
      if (vy < 0) vy = 0
    }

    const cx = world.clampX(x, y, this.sizePx / 2)
    if (cx !== x) {
      if ((cx > x && vx < 0) || (cx < x && vx > 0)) vx = 0
      x = cx
    }

    this._x = x
    this._y = y
    this._vx = vx
    this._vy = vy

    if (y - WATER_LEVEL_Y >= world.depthLimitPx) {
      this._y = WATER_LEVEL_Y + world.depthLimitPx
      this._x = world.clampX(this._x, this._y, this.sizePx / 2)
      this._vx = 0
      this._vy = 0
      this._phase = 'resting'
      events.push({ type: 'depthLimitReached' })
    }
  }

  /** Stuck at the depth limit until reel(), but free to move sideways. */
  private stepRest(dt: number, input: HookInput, world: WorldModel): void {
    const { springStrength, dampingPer60, maxVelocityX } = TUNING.hook
    const pull = input.steer ? (input.steer.x - this._x) * springStrength * dt : 0
    const vx = clamp((this._vx + pull) * dampingPer60 ** (dt * 60), -maxVelocityX, maxVelocityX)
    const x = this._x + vx * dt
    this._x = world.clampX(x, this._y, this.sizePx / 2)
    this._vx = this._x === x ? vx : 0
  }

  private stepReel(dt: number, input: HookInput, world: WorldModel, events: HookEvent[]): void {
    const tw = this.reelTween
    if (!tw) return
    tw.elapsedMs += dt * 1000
    const t = tweenProgress(tw)
    if (t >= 1) {
      const fishIds = this._hookedFishIds
      this._x = this.tipX
      this._y = this.tipY
      this.reelTween = null
      this._hookedFishIds = []
      this._phase = 'ready'
      events.push({ type: 'reelComplete', fishIds })
      return
    }
    // Interpolate toward the *current* rod tip so the hook follows the bobbing boat.
    const e = easeInOutQuad(t)
    const y = lerp(tw.startY, this.tipY, e)
    this._y = y
    const { reelSteerSpeedPx, reelHomingFrom } = TUNING.hook
    const baseX = lerp(tw.startX, this.tipX, e)
    if (input.steer) {
      const max = reelSteerSpeedPx * dt
      this.reelOffsetX += clamp(input.steer.x - baseX - this.reelOffsetX, -max, max)
    }
    const homing = Math.max(0, (e - reelHomingFrom) / (1 - reelHomingFrom))
    this._x = world.clampX(baseX + this.reelOffsetX * (1 - homing), y, this.sizePx / 2)
    // Don't let steering wind up behind a wall: the hook must respond at once when steered back.
    if (input.steer && homing === 0) this.reelOffsetX = this._x - baseX
  }
}

export const createHook: CreateHook = (options, rodTip) => new Hook(options, rodTip)
