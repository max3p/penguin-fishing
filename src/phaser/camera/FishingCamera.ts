import type Phaser from 'phaser'
import { TUNING } from '../../game/config/tuning'
import type { HookModel } from '../../game/sim/types'
import { VIEW_HEIGHT, WATER_LEVEL_Y } from '../../game/units'

const CAMERA = {
  /** While following, the hook is kept around this fraction of the view height from the top. */
  hookScreenY: 0.45,
  /** Duration of each half of the fade used for long reels, ms. */
  fadeMs: 150,
  /** Frame duration the TUNING lerp factor was tuned for, ms. */
  referenceFrameMs: 1000 / 60,
} as const

/**
 * Vertical-only camera (the world is exactly one view wide).
 * - At rest it frames the boat at TUNING.camera.restBoatScreenY of the view height.
 * - While the hook is underwater it follows the hook's rendered y, never scrolling above the rest position.
 * - A long reel (reelDistancePx > TUNING.hook.reelFadeThresholdPx) fades out, snaps back to rest when the
 *   hook reaches the rod, and fades in, instead of whipping thousands of px in a second.
 */
export class FishingCamera {
  readonly restScrollY: number
  private readonly camera: Phaser.Cameras.Scene2D.Camera
  private fading = false
  private wasReeling = false

  constructor(camera: Phaser.Cameras.Scene2D.Camera, boatRestCentreY: number) {
    this.camera = camera
    this.restScrollY = boatRestCentreY - TUNING.camera.restBoatScreenY * VIEW_HEIGHT
    camera.setScroll(0, this.restScrollY)
  }

  get scrollY(): number {
    return this.camera.scrollY
  }

  /** Call once per rendered frame, after the simulation steps. `hookY` is the interpolated hook y. */
  update(deltaMs: number, hook: HookModel, hookY: number): void {
    const reeling = hook.phase === 'reeling'
    if (reeling && !this.wasReeling && hook.reelDistancePx > TUNING.hook.reelFadeThresholdPx) {
      this.fading = true
      this.camera.fadeOut(CAMERA.fadeMs, 0, 0, 0)
    }
    this.wasReeling = reeling

    if (this.fading) {
      if (hook.phase !== 'ready') return // hold still in the dark until the hook is back
      this.fading = false
      this.camera.setScroll(0, this.restScrollY)
      this.camera.fadeIn(CAMERA.fadeMs, 0, 0, 0)
      return
    }

    const following = hook.phase !== 'ready' && hookY > WATER_LEVEL_Y
    const target = following
      ? Math.max(this.restScrollY, hookY - CAMERA.hookScreenY * VIEW_HEIGHT)
      : this.restScrollY
    const t = 1 - (1 - TUNING.camera.followLerpY) ** (deltaMs / CAMERA.referenceFrameMs)
    const current = this.camera.scrollY
    this.camera.setScroll(0, current + (target - current) * t)
  }
}
