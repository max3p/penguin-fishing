import Phaser from 'phaser'
import { ANIMS, BOAT_SHEET, FISH_SHEET, HOOK_ART, TEXTURES } from '../assets'
import { BOOT_COMPLETE_EVENT, SCENE_KEYS } from '../sceneKeys'

/**
 * Loads every asset once, creates the animations once and builds the generated textures.
 * When done it emits BOOT_COMPLETE_EVENT on `game.events` (createGame then starts any queued trip) and stops.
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
    this.load.spritesheet(TEXTURES.fishSource, FISH_SHEET.url, {
      frameWidth: FISH_SHEET.frameWidth,
      frameHeight: FISH_SHEET.frameHeight,
    })
  }

  create(): void {
    this.buildGreyFishTexture()
    this.buildHookTexture()
    this.buildGlowTexture()
    this.createAnimations()

    this.scene.stop()
    this.game.events.emit(BOOT_COMPLETE_EVENT)
  }

  private createAnimations(): void {
    if (!this.anims.exists(ANIMS.boatIdle)) {
      this.anims.create({
        key: ANIMS.boatIdle,
        frames: this.anims.generateFrameNumbers(TEXTURES.boat, { start: 0, end: BOAT_SHEET.frameCount - 1 }),
        frameRate: BOAT_SHEET.frameRate,
        repeat: -1,
      })
    }
    if (!this.anims.exists(ANIMS.fishSwim)) {
      this.anims.create({
        key: ANIMS.fishSwim,
        frames: this.anims.generateFrameNumbers(TEXTURES.fish, { start: 0, end: FISH_SHEET.frameCount - 1 }),
        frameRate: FISH_SHEET.frameRate,
        repeat: -1,
      })
    }
  }

  /**
   * The source art is a brown cod, and tint multiplies, so tinting it directly muddies every species colour.
   * Convert it to a brightened greyscale (body near white, outlines still dark) and register that as its own
   * spritesheet. Fish are downscaled by non-integer factors, so this texture uses LINEAR filtering.
   */
  private buildGreyFishTexture(): void {
    if (this.textures.exists(TEXTURES.fish)) return
    const source = this.textures.get(TEXTURES.fishSource).getSourceImage() as HTMLImageElement
    const { width, height } = source
    const texture = this.textures.createCanvas(TEXTURES.fish, width, height)
    if (!texture) return
    const ctx = texture.getContext()
    ctx.drawImage(source, 0, 0)
    const image = ctx.getImageData(0, 0, width, height)
    const data = image.data

    const luminance = (i: number) => 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]
    const opaque: number[] = []
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] > 0) opaque.push(luminance(i))
    }
    opaque.sort((a, b) => a - b)
    const white = Math.max(1, opaque[Math.floor((opaque.length - 1) * FISH_SHEET.greyWhitePercentile)] ?? 255)

    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] === 0) continue
      const v = Math.round(255 * Math.min(1, luminance(i) / white) ** FISH_SHEET.greyGamma)
      data[i] = v
      data[i + 1] = v
      data[i + 2] = v
    }
    ctx.putImageData(image, 0, 0)
    texture.refresh()

    this.textures.addSpriteSheet(TEXTURES.fish, texture, {
      frameWidth: FISH_SHEET.frameWidth,
      frameHeight: FISH_SHEET.frameHeight,
    })
    texture.setFilter(Phaser.Textures.FilterMode.LINEAR)
  }

  /** Small pixel-art hook with a dark outline so it reads on any water colour. Stays NEAREST-filtered. */
  private buildHookTexture(): void {
    if (this.textures.exists(TEXTURES.hook)) return
    const { pixels, outlinePx, width, height } = HOOK_ART
    const texture = this.textures.createCanvas(TEXTURES.hook, width, height)
    if (!texture) return
    const ctx = texture.getContext()
    const isMetal = (col: number, row: number) => pixels[row]?.[col] === '#'
    const css = (color: number) => `#${color.toString(16).padStart(6, '0')}`

    ctx.fillStyle = css(HOOK_ART.outlineColor)
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const col = x - outlinePx
        const row = y - outlinePx
        if (isMetal(col, row)) continue
        const touchesMetal =
          isMetal(col - 1, row) ||
          isMetal(col + 1, row) ||
          isMetal(col, row - 1) ||
          isMetal(col, row + 1) ||
          isMetal(col - 1, row - 1) ||
          isMetal(col + 1, row - 1) ||
          isMetal(col - 1, row + 1) ||
          isMetal(col + 1, row + 1)
        if (touchesMetal) ctx.fillRect(x, y, 1, 1)
      }
    }
    ctx.fillStyle = css(HOOK_ART.metalColor)
    pixels.forEach((line, row) => {
      for (let col = 0; col < line.length; col++) {
        if (line[col] === '#') ctx.fillRect(col + outlinePx, row + outlinePx, 1, 1)
      }
    })
    texture.refresh()
  }

  /** Soft white radial gradient, drawn additively behind the hook in deep water. */
  private buildGlowTexture(): void {
    if (this.textures.exists(TEXTURES.hookGlow)) return
    const size = HOOK_ART.glowTextureSize
    const texture = this.textures.createCanvas(TEXTURES.hookGlow, size, size)
    if (!texture) return
    const ctx = texture.getContext()
    const r = size / 2
    const gradient = ctx.createRadialGradient(r, r, 0, r, r, r)
    gradient.addColorStop(0, 'rgba(255, 255, 255, 1)')
    gradient.addColorStop(0.35, 'rgba(255, 255, 255, 0.45)')
    gradient.addColorStop(1, 'rgba(255, 255, 255, 0)')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, size, size)
    texture.refresh()
    texture.setFilter(Phaser.Textures.FilterMode.LINEAR)
  }
}
