import type Phaser from 'phaser'
import type { Encounter } from '../../game/sim/encounters'
import { ART_PX, WORLD_WIDTH, snapToArt } from '../../game/units'
import { ENCOUNTER_ART, ENCOUNTER_COLORS } from '../encounterArt'
import { Layer } from '../layers'
import { lerp } from '../util'

const CURRENT = { color: 0xd6f0ff, alpha: 0.35, speedPx: 160, rows: 6, dashPx: 40, gapPx: 160 } as const

/** Hazards and chests: one sprite each, plus moving dashes for currents. */
export class EncounterView {
  private readonly scene: Phaser.Scene
  private readonly sprites = new Map<number, Phaser.GameObjects.Image>()
  private readonly hooked = new Map<number, Phaser.GameObjects.Image>()
  private readonly drawnHooked = new Set<number>()
  private readonly streaks: Phaser.GameObjects.Graphics
  private readonly seen = new Set<number>()

  constructor(scene: Phaser.Scene) {
    this.scene = scene
    this.streaks = scene.add.graphics().setDepth(Layer.Current)
  }

  /** Draw everything in the water, dropping the sprites of whatever is gone. Call before drawHooked(). */
  update(encounters: Iterable<Encounter>, alpha: number, timeS: number): void {
    for (const [id, sprite] of this.hooked) {
      if (this.drawnHooked.has(id)) continue
      sprite.destroy()
      this.hooked.delete(id)
    }
    this.drawnHooked.clear()
    this.seen.clear()
    this.streaks.clear().fillStyle(CURRENT.color, CURRENT.alpha)
    for (const e of encounters) {
      if (e.kind === 'current') {
        this.drawCurrent(e, timeS)
        continue
      }
      this.seen.add(e.id)
      let sprite = this.sprites.get(e.id)
      if (!sprite) {
        sprite = this.scene.add.image(0, 0, texture(this.scene, e.kind)).setScale(ART_PX).setDepth(Layer.Fish)
        this.sprites.set(e.id, sprite)
      }
      sprite.setPosition(lerp(e.prevX, e.x, alpha), lerp(e.prevY, e.y, alpha))
    }
    for (const [id, sprite] of this.sprites) {
      if (this.seen.has(id)) continue
      sprite.destroy()
      this.sprites.delete(id)
    }
  }

  /** Draw a chest hanging from the hook. */
  drawHooked(chest: Encounter, x: number, y: number, rotation: number): void {
    let sprite = this.hooked.get(chest.id)
    if (!sprite) {
      sprite = this.scene.add
        .image(0, 0, texture(this.scene, 'chest'))
        .setScale(ART_PX)
        .setDepth(Layer.HookedFish)
      this.hooked.set(chest.id, sprite)
    }
    this.drawnHooked.add(chest.id)
    sprite.setPosition(x, y).setRotation(rotation)
  }

  destroy(): void {
    for (const sprite of this.hooked.values()) sprite.destroy()
    this.hooked.clear()
    for (const sprite of this.sprites.values()) sprite.destroy()
    this.sprites.clear()
    this.streaks.destroy()
  }

  private drawCurrent(e: Encounter, timeS: number): void {
    const top = e.y - e.h / 2
    for (let row = 0; row < CURRENT.rows; row++) {
      const y = snapToArt(top + ((row + 0.5) * e.h) / CURRENT.rows)
      const shift = e.dir * timeS * CURRENT.speedPx + row * 67
      const start = ((shift % CURRENT.gapPx) + CURRENT.gapPx) % CURRENT.gapPx
      for (let x = start - CURRENT.gapPx; x < WORLD_WIDTH; x += CURRENT.gapPx)
        this.streaks.fillRect(snapToArt(x), y, CURRENT.dashPx, ART_PX)
    }
  }
}

function texture(scene: Phaser.Scene, kind: keyof typeof ENCOUNTER_ART): string {
  const key = `encounter-${kind}`
  if (scene.textures.exists(key)) return key
  const rows = ENCOUNTER_ART[kind]
  const canvas = scene.textures.createCanvas(key, Math.max(...rows.map((r) => r.length)), rows.length)
  if (!canvas) return key
  const ctx = canvas.getContext()
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const color = ENCOUNTER_COLORS[row[x]]
      if (!color) continue
      ctx.fillStyle = color
      ctx.fillRect(x, y, 1, 1)
    }
  })
  canvas.refresh()
  return key
}
