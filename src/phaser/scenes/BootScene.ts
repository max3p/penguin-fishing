import Phaser from 'phaser'
import {
  ANIMS,
  BOAT_SHEET,
  FISH_ART,
  FISH_SHEET,
  HOOK_ART,
  TEXTURES,
  fishAnimKey,
  fishArtHeight,
  fishTextureKey,
  hookTextureKey,
} from '../assets'
import {
  blit,
  createImage,
  crop,
  downscale,
  hardenAlpha,
  outlineEdges,
  toBrightGreyscale,
  type RgbaImage,
} from '../pixelArt'
import { BOOT_COMPLETE_EVENT, SCENE_KEYS } from '../sceneKeys'
import { writePixels } from '../textures'

/**
 * Loads every asset once, creates the animations once and builds the generated textures.
 * When done it emits BOOT_COMPLETE_EVENT on `game.events` (createGame then starts any queued trip) and stops.
 *
 * Every texture is pixel art drawn at one texture px per art px; the game config's `pixelArt` keeps them
 * all NEAREST-filtered.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: SCENE_KEYS.boot })
  }

  preload(): void {
    this.load.spritesheet(TEXTURES.boat, BOAT_SHEET.url, {
      frameWidth: BOAT_SHEET.frameWidth,
      frameHeight: BOAT_SHEET.frameHeight,
    })
    this.load.image(TEXTURES.fishSource, FISH_SHEET.url)
  }

  create(): void {
    this.buildFishTextures()
    this.buildHookTextures()
    this.createBoatAnimation()

    this.scene.stop()
    this.game.events.emit(BOOT_COMPLETE_EVENT)
  }

  private createBoatAnimation(): void {
    if (this.anims.exists(ANIMS.boatIdle)) return
    this.anims.create({
      key: ANIMS.boatIdle,
      frames: this.anims.generateFrameNumbers(TEXTURES.boat, { start: 0, end: BOAT_SHEET.frameCount - 1 }),
      frameRate: BOAT_SHEET.frameRate,
      repeat: -1,
    })
  }

  /**
   * The source fish is a large brown cod. Tint multiplies, so first convert it to a brightened greyscale
   * (body near white, outlines dark) so species tints show their true colour. Then, for every body length
   * in FISH_ART, shrink each frame's body to exactly that many art px with an area filter, snap alpha to
   * on/off and add a 1 px outline. Each length becomes a horizontal strip of frames plus a swim animation.
   */
  private buildFishTextures(): void {
    if (this.textures.exists(fishTextureKey(FISH_ART.maxLength))) return
    const source = this.textures.get(TEXTURES.fishSource).getSourceImage() as HTMLImageElement
    const sheet = toBrightGreyscale(readPixels(source), FISH_SHEET.greyWhitePercentile, FISH_SHEET.greyGamma)
    const columns = Math.floor(sheet.width / FISH_SHEET.frameWidth)
    const { bodyBox } = FISH_SHEET
    const bodies: RgbaImage[] = []
    for (let i = 0; i < FISH_SHEET.frameCount; i++) {
      const fx = (i % columns) * FISH_SHEET.frameWidth
      const fy = Math.floor(i / columns) * FISH_SHEET.frameHeight
      bodies.push(crop(sheet, fx + bodyBox.x, fy + bodyBox.y, bodyBox.width, bodyBox.height))
    }

    const pad = FISH_ART.paddingPx
    for (let length = FISH_ART.minLength; length <= FISH_ART.maxLength; length++) {
      const height = fishArtHeight(length)
      const frameWidth = length + pad * 2
      const frameHeight = height + pad * 2
      const strip = createImage(frameWidth * bodies.length, frameHeight)
      bodies.forEach((body, i) => {
        const small = downscale(body, length, height)
        outlineEdges(hardenAlpha(small, FISH_ART.alphaThreshold), FISH_ART.outlineGrey)
        blit(small, strip, i * frameWidth + pad, pad)
      })

      const key = fishTextureKey(length)
      const texture = this.textures.createCanvas(key, strip.width, strip.height)
      if (!texture) continue
      writePixels(texture, strip)
      for (let i = 0; i < bodies.length; i++) texture.add(i, 0, i * frameWidth, 0, frameWidth, frameHeight)

      this.anims.create({
        key: fishAnimKey(length),
        frames: bodies.map((_, i) => ({ key, frame: i })),
        frameRate: FISH_SHEET.frameRate,
        repeat: -1,
      })
    }
  }

  /** Small pixel-art hooks with a dark outline so they read on any water colour. */
  private buildHookTextures(): void {
    HOOK_ART.variants.forEach((variant, index) => {
      const key = hookTextureKey(index)
      if (this.textures.exists(key)) return
      const { pixels, width, height } = variant
      const { outlinePx } = HOOK_ART
      const texture = this.textures.createCanvas(key, width, height)
      if (!texture) return
      const ctx = texture.getContext()
      const isMetal = (col: number, row: number) => pixels[row]?.[col] === '#'

      ctx.fillStyle = cssColor(HOOK_ART.outlineColor)
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const col = x - outlinePx
          const row = y - outlinePx
          if (isMetal(col, row)) continue
          let touchesMetal = false
          for (let dy = -1; dy <= 1 && !touchesMetal; dy++)
            for (let dx = -1; dx <= 1; dx++) if (isMetal(col + dx, row + dy)) touchesMetal = true
          if (touchesMetal) ctx.fillRect(x, y, 1, 1)
        }
      }
      ctx.fillStyle = cssColor(HOOK_ART.metalColor)
      pixels.forEach((line, row) => {
        for (let col = 0; col < line.length; col++) {
          if (line[col] === '#') ctx.fillRect(col + outlinePx, row + outlinePx, 1, 1)
        }
      })
      texture.refresh()
    })
  }
}

const cssColor = (color: number) => `#${color.toString(16).padStart(6, '0')}`

function readPixels(image: HTMLImageElement): RgbaImage {
  const canvas = document.createElement('canvas')
  canvas.width = image.width
  canvas.height = image.height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('2D canvas unavailable')
  ctx.drawImage(image, 0, 0)
  const { data } = ctx.getImageData(0, 0, image.width, image.height)
  return { width: image.width, height: image.height, data }
}
