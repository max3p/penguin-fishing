import Phaser from 'phaser'
import { dressBoatSheet } from '../../art/boatArt'
import type { Look } from '../../game/config/cosmetics'
import { WORLD_WIDTH } from '../../game/units'
import { ANIMS, BOAT, BOAT_SHEET, TEXTURES, type Point } from '../assets'
import { Layer } from '../layers'

/** The boat floats at the horizontal centre of the world. */
export const BOAT_X = WORLD_WIDTH / 2

/** Sprite-centre y for a given surface height under the boat. */
export const boatCentreY = (surfaceY: number): number => surfaceY - BOAT.waterlineOffsetY

/** Rod tip in world space for a boat whose sprite centre is at (BOAT_X, centreY). */
export const rodTipFor = (centreY: number): Point => ({
  x: BOAT_X + BOAT.rodTipOffset.x,
  y: centreY + BOAT.rodTipOffset.y,
})

/** Penguin in a rowboat: animated sprite at an integer scale. */
export class BoatView {
  private readonly sprite: Phaser.GameObjects.Sprite

  constructor(scene: Phaser.Scene, centreY: number, look: Look) {
    const texture = dressedTexture(scene, look)
    this.sprite = scene.add
      .sprite(BOAT_X, centreY, texture, 0)
      .setScale(BOAT_SHEET.scale)
      .setDepth(Layer.Boat)
      .play(`${ANIMS.boatIdle}-${texture}`)
  }

  update(centreY: number): void {
    this.sprite.setY(centreY)
  }

  get rodTip(): Point {
    return rodTipFor(this.sprite.y)
  }

  destroy(): void {
    this.sprite.destroy()
  }
}

/** The boat sheet with this look baked in, plus its idle animation; built on first use. Returns the texture key. */
function dressedTexture(scene: Phaser.Scene, look: Look): string {
  const key = `${TEXTURES.boat}-${look.hat ?? 'bare'}-${look.paint ?? 'plain'}`
  if (scene.textures.exists(key)) return key
  const source = scene.textures.get(TEXTURES.boat).getSourceImage() as HTMLImageElement
  const { width, height } = source
  const texture = scene.textures.createCanvas(key, width, height)
  if (!texture) throw new Error('could not create the boat texture')
  const ctx = texture.getContext()
  ctx.drawImage(source, 0, 0)
  const image = ctx.getImageData(0, 0, width, height)
  image.data.set(dressBoatSheet(image.data, width, look))
  ctx.putImageData(image, 0, 0)
  texture.refresh()
  const columns = Math.floor(width / BOAT_SHEET.frameWidth)
  const frames: { key: string; frame: number }[] = []
  for (let i = 0; i < BOAT_SHEET.frameCount; i++) {
    const x = (i % columns) * BOAT_SHEET.frameWidth
    const y = Math.floor(i / columns) * BOAT_SHEET.frameHeight
    texture.add(i, 0, x, y, BOAT_SHEET.frameWidth, BOAT_SHEET.frameHeight)
    frames.push({ key, frame: i })
  }
  scene.anims.create({
    key: `${ANIMS.boatIdle}-${key}`,
    frames,
    frameRate: BOAT_SHEET.frameRate,
    repeat: -1,
  })
  return key
}
