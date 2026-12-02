import Phaser from 'phaser'
import type { AreaDef } from '../../game/config/areas'
import { TUNING } from '../../game/config/tuning'
import { VIEW_HEIGHT, VIEW_WIDTH, WATER_LEVEL_Y, toPx } from '../../game/units'
import { Layer } from '../layers'
import { clamp01, mixColor } from '../util'

/** The fog is near-black with a hint of the water colour, so deep water still feels like water. */
const FOG_WATER_TINT = 0.08

/**
 * Depth darkness: one screen-space rectangle above terrain and fish, whose alpha follows the depth of the
 * camera centre (reaching TUNING.fog.maxAlpha at the area's fogMaxDepthM).
 */
export class FogView {
  private readonly rect: Phaser.GameObjects.Rectangle
  /** Darkest the overlay gets with the current lantern. */
  private readonly maxAlpha: number
  private readonly fullDepthPx: number
  private currentAlpha = 0

  constructor(scene: Phaser.Scene, area: AreaDef, lightFraction: number) {
    this.maxAlpha = TUNING.fog.maxAlpha * (1 - lightFraction)
    this.fullDepthPx = toPx(area.fogMaxDepthM)
    this.rect = scene.add
      .rectangle(0, 0, VIEW_WIDTH, VIEW_HEIGHT, mixColor(0x000000, area.palette.water, FOG_WATER_TINT))
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(Layer.Fog)
      .setAlpha(0)
      .setVisible(false)
  }

  /** Current overlay alpha (0..maxAlpha). */
  get alpha(): number {
    return this.currentAlpha
  }

  update(scrollY: number): void {
    const centreDepthPx = scrollY + VIEW_HEIGHT / 2 - WATER_LEVEL_Y
    this.currentAlpha = this.maxAlpha * clamp01(centreDepthPx / this.fullDepthPx)
    this.rect.setAlpha(this.currentAlpha)
    this.rect.setVisible(this.currentAlpha > 0)
  }

  destroy(): void {
    this.rect.destroy()
  }
}
