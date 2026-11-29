import Phaser from 'phaser'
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

  constructor(scene: Phaser.Scene, centreY: number) {
    this.sprite = scene.add
      .sprite(BOAT_X, centreY, TEXTURES.boat, 0)
      .setScale(BOAT_SHEET.scale)
      .setDepth(Layer.Boat)
      .play(ANIMS.boatIdle)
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
