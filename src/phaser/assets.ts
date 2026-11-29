/**
 * Asset manifest and sprite metadata. Every texture / animation key and every measured fact about the art
 * lives here, so views never hard-code frame sizes or offsets.
 */
import penguinBoatUrl from '../assets/sprites/penguin-boat.png'
import fishSwimUrl from '../assets/sprites/fish-swim.png'

export const TEXTURES = {
  boat: 'penguin-boat',
  /** The original (brown cod) fish sheet as loaded. Only used to build `fish`. */
  fishSource: 'fish-swim-source',
  /** Greyscale + brightened copy of the fish sheet, so species tints show their true colour. */
  fish: 'fish-swim',
  hook: 'hook',
  hookGlow: 'hook-glow',
} as const

export const ANIMS = {
  boatIdle: 'penguin-boat-idle',
  fishSwim: 'fish-swim',
} as const

export interface Point {
  x: number
  y: number
}

/** Penguin in a rowboat: 256x256 sheet, four 128x128 frames. */
export const BOAT_SHEET = {
  url: penguinBoatUrl,
  frameWidth: 128,
  frameHeight: 128,
  frameCount: 4,
  frameRate: 4,
  /** The boat is drawn at an integer scale so the pixel art stays crisp. */
  scale: 2,
  /** Tip of the fishing rod, in frame pixels. */
  rodTipFrame: { x: 116, y: 50.5 },
  /** Row of the frame that sits on the water surface (lower planks of the hull). */
  waterlineFrameY: 86,
} as const

/** Cod swimming: 256x256 sheet, four 128x128 frames. The art faces left. */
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

/** Uniform sprite scale that makes the visible fish body exactly `lengthPx` long. */
export const fishScaleForLength = (lengthPx: number): number => lengthPx / FISH_SHEET.bodyBox.width

/**
 * Pixel-art hook, generated at boot. '#' = metal; a 1 px dark outline is added around it automatically,
 * so the texture is (width + 2) x (height + 2).
 */
const HOOK_PIXELS = [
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

export const HOOK_ART = {
  pixels: HOOK_PIXELS,
  outlinePx: 1,
  width: HOOK_PIXELS[0].length + 2,
  height: HOOK_PIXELS.length + 2,
  metalColor: 0xdfe4ec,
  outlineColor: 0x161a22,
  /** Centre of the eye (where the line ties on), texture pixels (outline included). */
  eye: { x: 4.5, y: 2.5 },
  /** Soft additive glow drawn behind the hook at depth. */
  glowTextureSize: 64,
  /** Glow diameter as a multiple of the hook's display width. */
  glowSizePerHookPx: 7,
  /** Glow alpha relative to the fog alpha (a brighter halo the darker it gets). */
  glowAlphaPerFog: 0.55,
} as const
