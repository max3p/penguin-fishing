import Phaser from 'phaser'
import { HOOK_ART, TEXTURES, type Point } from '../assets'
import { Layer } from '../layers'

/**
 * The hook sprite (generated pixel art, scaled so its width matches the hook's hitbox size) plus a soft
 * additive glow that grows with the fog so the hook stays easy to find in deep water.
 */
export class HookView {
  private readonly sprite: Phaser.GameObjects.Image
  private readonly glow: Phaser.GameObjects.Image
  private readonly eyeOffset: Point

  constructor(scene: Phaser.Scene, sizePx: number) {
    const scale = sizePx / HOOK_ART.width
    this.eyeOffset = {
      x: (HOOK_ART.eye.x - HOOK_ART.width / 2) * scale,
      y: (HOOK_ART.eye.y - HOOK_ART.height / 2) * scale,
    }
    this.sprite = scene.add.image(0, 0, TEXTURES.hook).setScale(scale).setDepth(Layer.Hook)
    const glowSize = sizePx * HOOK_ART.glowSizePerHookPx
    this.glow = scene.add
      .image(0, 0, TEXTURES.hookGlow)
      .setDisplaySize(glowSize, glowSize)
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
