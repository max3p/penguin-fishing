import Phaser from 'phaser'
import { ART_PX } from '../../game/units'
import { HOOK_ART, hookGlowTextureKey, hookTextureKey, hookVariantIndex, type Point } from '../assets'
import { Layer } from '../layers'
import { ditheredGlow } from '../pixelArt'
import { writePixels } from '../textures'

/**
 * The hook sprite (generated pixel art at one texture px per art px; bigger upgrades switch to a bigger
 * drawing) plus a dithered glow that grows with the fog so the hook stays easy to find in deep water.
 */
export class HookView {
  private readonly sprite: Phaser.GameObjects.Image
  private readonly glow: Phaser.GameObjects.Image
  private readonly eyeOffset: Point

  constructor(scene: Phaser.Scene, sizePx: number) {
    const index = hookVariantIndex(sizePx)
    const variant = HOOK_ART.variants[index]
    this.eyeOffset = {
      x: (variant.eye.x - variant.width / 2) * ART_PX,
      y: (variant.eye.y - variant.height / 2) * ART_PX,
    }
    this.sprite = scene.add.image(0, 0, hookTextureKey(index)).setScale(ART_PX).setDepth(Layer.Hook)
    this.glow = scene.add
      .image(0, 0, glowTexture(scene, sizePx))
      .setScale(ART_PX)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(Layer.HookGlow)
      .setAlpha(0)
      .setVisible(false)
  }

  /** Position the hook by its centre (the hitbox centre used by the simulation). */
  setCentre(x: number, y: number): void {
    this.sprite.setPosition(x, y)
    this.glow.setPosition(x, y)
  }

  /** Position the hook so its eye is at (x, y) — used while it dangles from the rod tip. */
  setEye(x: number, y: number): void {
    this.setCentre(x - this.eyeOffset.x, y - this.eyeOffset.y)
  }

  /** World position of the eye, where the line ties on. */
  get eye(): Point {
    return { x: this.sprite.x + this.eyeOffset.x, y: this.sprite.y + this.eyeOffset.y }
  }

  setFog(fogAlpha: number): void {
    const a = fogAlpha * HOOK_ART.glowAlphaPerFog
    this.glow.setAlpha(a)
    this.glow.setVisible(a > 0.01)
  }

  destroy(): void {
    this.sprite.destroy()
    this.glow.destroy()
  }
}

/** The glow texture for a hook of `sizePx`, generated (and cached in the texture manager) on first use. */
function glowTexture(scene: Phaser.Scene, sizePx: number): string {
  // Even diameter, so the disc centre lands on a pixel corner and stays symmetric.
  const diameter = 2 * Math.max(2, Math.round((sizePx * HOOK_ART.glowSizePerHookPx) / ART_PX / 2))
  const key = hookGlowTextureKey(diameter)
  if (!scene.textures.exists(key)) {
    const texture = scene.textures.createCanvas(key, diameter, diameter)
    if (texture) writePixels(texture, ditheredGlow(diameter))
  }
  return key
}
