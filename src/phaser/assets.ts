/**
 * Asset manifest and sprite metadata. Every texture / animation key and every measured fact about the art
 * lives here, so views never hard-code frame sizes or offsets.
 */
import penguinBoatUrl from '../assets/sprites/penguin-boat.png'
import fishSwimUrl from '../assets/sprites/fish-swim.png'
import { SPECIES } from '../game/config/species'
import { ART_PX } from '../game/units'

export const TEXTURES = {
  boat: 'penguin-boat',
  /** The original (brown cod) fish sheet as loaded. Only used to build the per-length fish textures. */
  fishSource: 'fish-swim-source',
} as const

export const ANIMS = {
  boatIdle: 'penguin-boat-idle',
} as const

/** Greyscale fish strip for one body length in art px (see FISH_ART). */
export const fishTextureKey = (artLength: number): string => `fish-${artLength}`
export const fishAnimKey = (artLength: number): string => `fish-swim-${artLength}`
export const hookTextureKey = (variant: number): string => `hook-${variant}`
export const hookGlowTextureKey = (diameterArtPx: number): string => `hook-glow-${diameterArtPx}`

export interface Point {
  x: number
  y: number
}

/** Penguin in a rowboat: 256x256 sheet, four 128x128 frames, authored at one texture px per art px. */
export const BOAT_SHEET = {
  url: penguinBoatUrl,
  frameWidth: 128,
  frameHeight: 128,
  frameCount: 4,
  frameRate: 4,
  /** World px per texture px: one texture pixel = one art pixel. */
  scale: ART_PX,
  /** Tip of the fishing rod, in frame pixels. */
  rodTipFrame: { x: 116, y: 50.5 },
  /** Row of the frame that sits on the water surface (lower planks of the hull). */
  waterlineFrameY: 86,
} as const

/**
 * Cod swimming: 256x256 sheet, four 128x128 frames (2x2). The art faces left. It is drawn much larger than
 * fish appear in game, so at load time each frame is shrunk to every body length in FISH_ART (see BootScene).
 */
export const FISH_SHEET = {
  url: fishSwimUrl,
  frameWidth: 128,
  frameHeight: 128,
  frameCount: 4,
  frameRate: 6,
  /** Visible body bounding box inside a frame (roughly centred), frame pixels. */
  bodyBox: { x: 5, y: 41, width: 119, height: 45 },
  /**
   * Greyscale conversion: luminance is divided by this percentile of the opaque pixels' luminance
   * (so the body becomes near-white) and then gamma-corrected to brighten mid-tones. Outlines stay dark.
   */
  greyWhitePercentile: 0.9,
  greyGamma: 0.75,
} as const

/** Sprite-centre offsets derived from the frame metadata (display pixels at BOAT_SHEET.scale). */
export const BOAT = {
  rodTipOffset: {
    x: (BOAT_SHEET.rodTipFrame.x - BOAT_SHEET.frameWidth / 2) * BOAT_SHEET.scale,
    y: (BOAT_SHEET.rodTipFrame.y - BOAT_SHEET.frameHeight / 2) * BOAT_SHEET.scale,
  },
  /** Distance from the sprite centre down to the waterline, display px. */
  waterlineOffsetY: (BOAT_SHEET.waterlineFrameY - BOAT_SHEET.frameHeight / 2) * BOAT_SHEET.scale,
} as const

const speciesList = Object.values(SPECIES)

/**
 * Fish are drawn at their real size in art pixels, never scaled: one greyscale texture per body length
 * (in art px) between the smallest and largest fish any species can roll.
 */
export const FISH_ART = {
  minLength: Math.floor(Math.min(...speciesList.map((s) => s.minLengthPx)) / ART_PX),
  maxLength: Math.ceil(Math.max(...speciesList.map((s) => s.maxLengthPx)) / ART_PX),
  /** Transparent border around each frame, art px (room for the outline and for rounding). */
  paddingPx: 1,
  /** Edge pixels are darkened to at most this grey (before tinting), giving every fish a 1 px outline. */
  outlineGrey: 70,
  /** A frame pixel is opaque when the shrunk alpha reaches this (0..255). */
  alphaThreshold: 110,
} as const

/** Body length in art px of the texture used for a fish `lengthPx` world px long. */
export const fishArtLength = (lengthPx: number): number =>
  Math.min(FISH_ART.maxLength, Math.max(FISH_ART.minLength, Math.round(lengthPx / ART_PX)))

/** Body height in art px for a body `artLength` px long (keeps the source art's proportions). */
export const fishArtHeight = (artLength: number): number =>
  Math.max(3, Math.round((FISH_SHEET.bodyBox.height * artLength) / FISH_SHEET.bodyBox.width))

/**
 * Pixel-art hooks, generated at boot. '#' = metal; a 1 px dark outline is added around it automatically,
 * so each texture is (width + 2) x (height + 2) art px. Hooks are never scaled (that would break the pixel
 * grid), so bigger hook upgrades switch to the larger drawing instead.
 */
const HOOK_SMALL = [
  '..###',
  '..#.#',
  '..###',
  '...#.',
  '...#.',
  '...#.',
  '...#.',
  '#..#.',
  '##.#.',
  '#..#.',
  '#..#.',
  '.###.',
] as const

const HOOK_LARGE = [
  '....###',
  '....#.#',
  '....###',
  '.....#.',
  '.....#.',
  '.....#.',
  '.....#.',
  '.....#.',
  '#....#.',
  '##...#.',
  '#.#..#.',
  '#....#.',
  '#....#.',
  '.#..#..',
  '..##...',
] as const

export interface HookVariant {
  pixels: readonly string[]
  /** Use this drawing for hooks at least this big (world px). */
  minSizePx: number
  /** Texture size, art px (outline included). */
  width: number
  height: number
  /** Centre of the eye (where the line ties on), texture px (outline included). */
  eye: { x: number; y: number }
}

const hookVariant = (pixels: readonly string[], minSizePx: number, eyeCol: number): HookVariant => ({
  pixels,
  minSizePx,
  width: pixels[0].length + 2,
  height: pixels.length + 2,
  // +1 for the outline, +0.5 for the pixel centre; the eye ring's middle row is row 1.
  eye: { x: eyeCol + 1.5, y: 2.5 },
})

export const HOOK_ART = {
  variants: [hookVariant(HOOK_SMALL, 0, 3), hookVariant(HOOK_LARGE, 18, 5)],
  outlinePx: 1,
  metalColor: 0xdfe4ec,
  outlineColor: 0x161a22,
  /** Dithered glow drawn behind the hook at depth: diameter as a multiple of the hook's hitbox size. */
  glowSizePerHookPx: 7,
  /** Glow alpha relative to the fog alpha (a brighter halo the darker it gets). */
  glowAlphaPerFog: 0.55,
} as const

/** Index into HOOK_ART.variants of the drawing used for a hook of `sizePx`. */
export function hookVariantIndex(sizePx: number): number {
  let index = 0
  HOOK_ART.variants.forEach((v, i) => {
    if (sizePx >= v.minSizePx) index = i
  })
  return index
}
