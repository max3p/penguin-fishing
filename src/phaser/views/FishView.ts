import Phaser from 'phaser'
import { SPECIES } from '../../game/config/species'
import type { FishState } from '../../game/sim/types'
import { ART_PX } from '../../game/units'
import { FISH_SHEET, fishAnimKey, fishArtLength, fishTextureKey } from '../assets'
import { Layer } from '../layers'
import { lerp } from '../util'

/** A hooked fish hangs head-up from the hook (the art faces left, so +90° points the mouth up). */
const HANGING_ROTATION = Math.PI / 2
/**
 * The hooked fish wriggles by flipping sides this many times a second. (Rotating pixel art by anything
 * other than a right angle smears its pixels, so the wriggle is a flip, not a sway.)
 */
const WRIGGLE_FLIPS_PER_S = 7
/** Mouth sits this fraction of the body length above the sprite centre. */
const MOUTH_FROM_CENTRE = 0.5

/** Horizontal gap between fish sharing the hook, world px. */
const HOOKED_SPREAD_PX = 5 * ART_PX

export interface HookedFishRender {
  fish: readonly FishState[]
  /** Rendered hook position (interpolated). */
  x: number
  y: number
}

/**
 * Fish sprites, pooled and keyed by fish id. Sprites are reused when fish are culled and respawned, so the
 * scene never churns game objects while scrolling.
 */
export class FishView {
  private readonly scene: Phaser.Scene
  private readonly active = new Map<number, Phaser.GameObjects.Sprite>()
  private readonly free: Phaser.GameObjects.Sprite[] = []
  private readonly seen = new Set<number>()

  constructor(scene: Phaser.Scene) {
    this.scene = scene
  }

  update(fish: ReadonlyMap<number, FishState>, alpha: number, hooked: HookedFishRender, timeS: number): void {
    this.seen.clear()

    for (const f of fish.values()) {
      const sprite = this.spriteFor(f)
      this.seen.add(f.id)
      sprite.setPosition(lerp(f.prevX, f.x, alpha), lerp(f.prevY, f.y, alpha))
      sprite.setFlipX(f.dir === 1)
      sprite.setFlipY(false)
      sprite.setRotation(0)
      setDepthIfChanged(sprite, Layer.Fish)
    }

    hooked.fish.forEach((f, i) => {
      const sprite = this.spriteFor(f)
      this.seen.add(f.id)
      sprite.setFlipX(false)
      sprite.setFlipY(Math.floor(timeS * WRIGGLE_FLIPS_PER_S) % 2 === 1)
      sprite.setRotation(HANGING_ROTATION)
      // Fan several fish out to alternating sides: 0, -1, +1, -2, +2...
      const side = (i % 2 === 0 ? 1 : -1) * Math.ceil(i / 2)
      sprite.setPosition(hooked.x + side * HOOKED_SPREAD_PX, hooked.y + f.lengthPx * MOUTH_FROM_CENTRE)
      setDepthIfChanged(sprite, Layer.HookedFish)
    })

    for (const [id, sprite] of this.active) {
      if (this.seen.has(id)) continue
      this.active.delete(id)
      sprite.anims.stop()
      sprite.setVisible(false).setActive(false)
      this.free.push(sprite)
    }
  }

  destroy(): void {
    for (const sprite of this.active.values()) sprite.destroy()
    for (const sprite of this.free) sprite.destroy()
    this.active.clear()
    this.free.length = 0
  }

  private spriteFor(f: FishState): Phaser.GameObjects.Sprite {
    const existing = this.active.get(f.id)
    if (existing) return existing

    const length = fishArtLength(f.lengthPx)
    const sprite =
      this.free.pop() ?? this.scene.add.sprite(0, 0, fishTextureKey(length), 0).setDepth(Layer.Fish)
    // One texture px = one art px: the texture already has the fish's size baked in.
    sprite
      .setVisible(true)
      .setActive(true)
      .setScale(ART_PX)
      .setTint(SPECIES[f.species].color)
      .play({ key: fishAnimKey(length), startFrame: Math.floor(Math.random() * FISH_SHEET.frameCount) })
    this.active.set(f.id, sprite)
    return sprite
  }
}

/** setDepth re-sorts the display list, so only call it when the layer actually changes. */
function setDepthIfChanged(obj: Phaser.GameObjects.Sprite, depth: number): void {
  if (obj.depth !== depth) obj.setDepth(depth)
}
