import Phaser from 'phaser'
import { SPECIES } from '../../game/config/species'
import type { FishState } from '../../game/sim/types'
import { ART_PX } from '../../game/units'
import { FISH_SHEET, fishAnimKey, fishArtLength, fishTextureKey } from '../assets'
import { hookedPose } from '../hookedPose'
import { Layer } from '../layers'
import { lerp } from '../util'

/** A hooked fish also wriggles by flipping sides this many times a second. */
const WRIGGLE_FLIPS_PER_S = 7

export interface HookedFishRender {
  fish: readonly FishState[]
  /** Everything on the hook, chests included. */
  total: number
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
      sprite.setFlipY(Math.floor(timeS * WRIGGLE_FLIPS_PER_S + i / 2) % 2 === 1)
      const pose = hookedPose(i, hooked.total, f.lengthPx, timeS)
      sprite.setRotation(pose.rotation)
      sprite.setPosition(hooked.x + pose.dx, hooked.y + pose.dy)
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
