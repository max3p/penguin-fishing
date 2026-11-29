import Phaser from 'phaser'
import type { AreaPalette } from '../../game/config/areas'
import { ART_PX, VIEW_HEIGHT, WATER_LEVEL_Y, WORLD_WIDTH } from '../../game/units'
import { Layer } from '../layers'
import { mixColor } from '../util'
import { WAVE_MAX_AMPLITUDE_PX, surfaceYAt } from '../waves'

/** Horizontal resolution of the surface wave polyline, px. */
const SURFACE_SAMPLE_PX = 8
/** One art pixel. */
const SURFACE_LINE_WIDTH = ART_PX
/** How much the surface highlight is blended toward white. */
const SURFACE_HIGHLIGHT = 0.45

/**
 * Sky and water. The water itself is the camera background colour; the sky is one rectangle above the
 * surface; the surface is an animated wave line, redrawn only while it is on screen.
 */
export class WaterView {
  private readonly sky: Phaser.GameObjects.Rectangle
  private readonly surface: Phaser.GameObjects.Graphics
  private readonly waterColor: number
  private readonly highlightColor: number
  private readonly points: Phaser.Types.Math.Vector2Like[] = []

  constructor(scene: Phaser.Scene, palette: AreaPalette) {
    scene.cameras.main.setBackgroundColor(palette.water)
    this.waterColor = palette.water
    this.highlightColor = mixColor(palette.water, 0xffffff, SURFACE_HIGHLIGHT)

    // The camera never scrolls above its rest position, which is well within one view of the surface.
    this.sky = scene.add
      .rectangle(0, WATER_LEVEL_Y - VIEW_HEIGHT, WORLD_WIDTH, VIEW_HEIGHT, palette.sky)
      .setOrigin(0, 0)
      .setDepth(Layer.Sky)
    this.surface = scene.add.graphics().setDepth(Layer.Surface)

    for (let x = 0; x <= WORLD_WIDTH; x += SURFACE_SAMPLE_PX) this.points.push({ x, y: WATER_LEVEL_Y })
    if (this.points[this.points.length - 1].x < WORLD_WIDTH)
      this.points.push({ x: WORLD_WIDTH, y: WATER_LEVEL_Y })
  }

  update(scrollY: number, timeS: number): void {
    const margin = WAVE_MAX_AMPLITUDE_PX + SURFACE_LINE_WIDTH
    const onScreen = WATER_LEVEL_Y + margin >= scrollY && WATER_LEVEL_Y - margin <= scrollY + VIEW_HEIGHT
    this.surface.setVisible(onScreen)
    if (!onScreen) return

    for (const p of this.points) p.y = surfaceYAt(p.x, timeS)

    const g = this.surface
    g.clear()
    // Water fill from the wave line down past the lowest trough, covering the bottom edge of the sky.
    const bottom = WATER_LEVEL_Y + margin
    g.fillStyle(this.waterColor, 1)
    g.beginPath()
    g.moveTo(0, bottom)
    for (const p of this.points) g.lineTo(p.x, p.y)
    g.lineTo(WORLD_WIDTH, bottom)
    g.closePath()
    g.fillPath()

    g.lineStyle(SURFACE_LINE_WIDTH, this.highlightColor, 1)
    g.strokePoints(this.points, false)
  }

  destroy(): void {
    this.sky.destroy()
    this.surface.destroy()
  }
}
