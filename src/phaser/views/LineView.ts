import Phaser from 'phaser'
import type { HookPhase } from '../../game/bridge'
import type { Point } from '../assets'
import { Layer } from '../layers'
import { ART_PX } from '../../game/units'

/** Sag as a fraction of the line length, per phase, when the hook is still. */
const SLACK: Readonly<Record<HookPhase, number>> = {
  ready: 0,
  casting: 0.2,
  falling: 0.1,
  resting: 0.05,
  reeling: 0,
}

const LINE = {
  color: 0xf4f4f4,
  alpha: 0.85,
  /** World px: exactly one art pixel. */
  widthPx: ART_PX,
  segments: 20,
  /** Hook speed (px/s) at which the slack is halved — a fast hook pulls the line straight. */
  halfSlackSpeedPx: 350,
  maxSagPx: 90,
} as const

/**
 * Fishing line from the rod tip to the hook eye: a quadratic curve whose control point is pushed sideways
 * (always toward the lower side) by the slack. Redrawn every frame.
 */
export class LineView {
  private readonly graphics: Phaser.GameObjects.Graphics
  private readonly points: Phaser.Math.Vector2[] = []

  constructor(scene: Phaser.Scene) {
    this.graphics = scene.add.graphics().setDepth(Layer.Line)
    for (let i = 0; i <= LINE.segments; i++) this.points.push(new Phaser.Math.Vector2())
  }

  update(from: Point, to: Point, phase: HookPhase, hookSpeedPx: number): void {
    const g = this.graphics
    g.clear()

    const dx = to.x - from.x
    const dy = to.y - from.y
    const length = Math.hypot(dx, dy)
    if (length < 1) return

    const sag = Math.min(LINE.maxSagPx, (length * SLACK[phase]) / (1 + hookSpeedPx / LINE.halfSlackSpeedPx))
    // Unit normal, flipped so it points down (or toward -x when the line is vertical).
    let nx = -dy / length
    let ny = dx / length
    if (ny < 0) {
      nx = -nx
      ny = -ny
    }
    const cx = (from.x + to.x) / 2 + nx * sag
    const cy = (from.y + to.y) / 2 + ny * sag

    for (let i = 0; i <= LINE.segments; i++) {
      const t = i / LINE.segments
      const u = 1 - t
      this.points[i].set(
        u * u * from.x + 2 * u * t * cx + t * t * to.x,
        u * u * from.y + 2 * u * t * cy + t * t * to.y,
      )
    }
    g.lineStyle(LINE.widthPx, LINE.color, LINE.alpha)
    g.strokePoints(this.points, false)
  }

  destroy(): void {
    this.graphics.destroy()
  }
}
