import type Phaser from 'phaser'
import type { RgbaImage } from './pixelArt'

/** Upload an RgbaImage into a Phaser canvas texture. */
export function writePixels(texture: Phaser.Textures.CanvasTexture, img: RgbaImage): void {
  const ctx = texture.getContext()
  const imageData = ctx.createImageData(img.width, img.height)
  imageData.data.set(img.data)
  ctx.putImageData(imageData, 0, 0)
  texture.refresh()
}
