import type Phaser from 'phaser'
import { TUNING } from '../../game/config/tuning'
import type { HookModel } from '../../game/sim/types'
import { ART_PX, VIEW_HEIGHT, WATER_LEVEL_Y, snapToArt } from '../../game/units'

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
 *
 * Pixel art: the canvas is ART_PX times smaller than the world view, so the camera zooms out by 1/ART_PX
 * (origin top-left, so scroll is the world y at the top of the screen). The smooth follow position is kept
 * separately and the real scroll is snapped to whole art pixels, so terrain never shimmers between frames.
 */
export class FishingCamera {
  readonly restScrollY: number
  private readonly camera: Phaser.Cameras.Scene2D.Camera
  private fading = false
  private wasReeling = false
  /** Unsnapped follow position (world y of the top of the view). */
  private smoothY: number

  constructor(camera: Phaser.Cameras.Scene2D.Camera, boatRestCentreY: number) {
    this.camera = camera
    configurePixelCamera(camera)
    this.restScrollY = snapToArt(boatRestCentreY - TUNING.camera.restBoatScreenY * VIEW_HEIGHT)
    this.smoothY = this.restScrollY
    this.applyScroll()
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
      this.smoothY = this.restScrollY
      this.applyScroll()
      this.camera.fadeIn(CAMERA.fadeMs, 0, 0, 0)
      return
    }

    const following = hook.phase !== 'ready' && hookY > WATER_LEVEL_Y
    const target = following
      ? Math.max(this.restScrollY, hookY - CAMERA.hookScreenY * VIEW_HEIGHT)
      : this.restScrollY
    const t = 1 - (1 - TUNING.camera.followLerpY) ** (deltaMs / CAMERA.referenceFrameMs)
    this.smoothY += (target - this.smoothY) * t
    this.applyScroll()
  }

  private applyScroll(): void {
    this.camera.setScroll(0, snapToArt(this.smoothY))
  }
}

/**
 * Zoom the camera out to the art resolution and make it draw every texture at whole canvas pixels.
 *
 * Phaser only rounds sprite quads to whole pixels at integer zoom levels (it recomputes
 * `renderRoundPixels` in every preRender). At zoom 1/ART_PX one canvas pixel is exactly one art pixel, which
 * is the grid we want to round to, so force the flag back on after each preRender.
 */
function configurePixelCamera(camera: Phaser.Cameras.Scene2D.Camera): void {
  camera
    .setOrigin(0, 0)
    .setZoom(1 / ART_PX)
    .setRoundPixels(true)
  const preRender = camera.preRender.bind(camera)
  camera.preRender = () => {
    preRender()
    ;(camera as { renderRoundPixels: boolean }).renderRoundPixels = true
  }
}
