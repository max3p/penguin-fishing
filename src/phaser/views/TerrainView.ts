import Phaser from 'phaser'
import type { AreaPalette } from '../../game/config/areas'
import { TUNING } from '../../game/config/tuning'
import type { WorldModel } from '../../game/sim/types'
import { ART_PX, VIEW_HEIGHT, WATER_LEVEL_Y, WORLD_WIDTH } from '../../game/units'
import { Layer } from '../layers'

/** Height of one terrain chunk, px. Each chunk is a single Graphics drawn once. */
const CHUNK_PX = 600
/** Chunks kept alive beyond the visible ones, in each direction. */
const CHUNK_MARGIN = 1
/** One art pixel. */
const OUTLINE_WIDTH = ART_PX

/**
 * Rock walls, drawn in vertical chunks. A chunk samples `world.wallsAt` once when it scrolls into range and
 * is destroyed when it leaves, so the cost is constant regardless of how deep the hook goes.
 */
export class TerrainView {
  private readonly scene: Phaser.Scene
  private readonly world: WorldModel
  private readonly palette: AreaPalette
  private readonly chunks = new Map<number, Phaser.GameObjects.Graphics>()

  constructor(scene: Phaser.Scene, world: WorldModel, palette: AreaPalette) {
    this.scene = scene
    this.world = world
    this.palette = palette
  }

  update(scrollY: number): void {
    // Walls have zero thickness at and above the surface, so chunk 0 starts at the waterline.
    const first = Math.max(0, Math.floor((scrollY - WATER_LEVEL_Y) / CHUNK_PX) - CHUNK_MARGIN)
    const last = Math.floor((scrollY + VIEW_HEIGHT - WATER_LEVEL_Y) / CHUNK_PX) + CHUNK_MARGIN
    if (last < 0) {
      this.clear()
      return
    }

    for (const [index, graphics] of this.chunks) {
      if (index < first || index > last) {
        graphics.destroy()
        this.chunks.delete(index)
      }
    }
    for (let index = first; index <= last; index++) {
      if (!this.chunks.has(index)) this.chunks.set(index, this.drawChunk(index))
    }
  }

  destroy(): void {
    this.clear()
  }

  private clear(): void {
    for (const graphics of this.chunks.values()) graphics.destroy()
    this.chunks.clear()
  }

  private drawChunk(index: number): Phaser.GameObjects.Graphics {
    const top = WATER_LEVEL_Y + index * CHUNK_PX
    const bottom = top + CHUNK_PX
    const step = TUNING.world.sampleStepPx

    const leftEdge: Phaser.Types.Math.Vector2Like[] = []
    const rightEdge: Phaser.Types.Math.Vector2Like[] = []
    for (let y = top; ; y += step) {
      const sampleY = Math.min(y, bottom)
      const walls = this.world.wallsAt(sampleY)
      leftEdge.push({ x: walls.left, y: sampleY })
      rightEdge.push({ x: walls.right, y: sampleY })
      if (sampleY >= bottom) break
    }

    const g = this.scene.add.graphics().setDepth(Layer.Terrain)
    g.fillStyle(this.palette.rock, 1)
    g.fillPoints([{ x: 0, y: top }, ...leftEdge, { x: 0, y: bottom }], true)
    g.fillPoints([{ x: WORLD_WIDTH, y: top }, ...rightEdge, { x: WORLD_WIDTH, y: bottom }], true)
    g.lineStyle(OUTLINE_WIDTH, this.palette.rockOutline, 1)
    g.strokePoints(leftEdge, false)
    g.strokePoints(rightEdge, false)
    return g
  }
}
