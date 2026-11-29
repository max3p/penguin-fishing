/**
 * World units.
 *
 * The world is simulated and rendered in pixels. All gameplay config (depths, ranges) is authored in
 * metres and converted with these helpers — never multiply/divide by 10 inline.
 */
export const PX_PER_METER = 10

export const toPx = (meters: number): number => meters * PX_PER_METER
export const toMeters = (px: number): number => px / PX_PER_METER

/** Logical game resolution (Phaser scales this to fit the viewport). */
export const VIEW_WIDTH = 800
export const VIEW_HEIGHT = 600

/** The world is exactly one view wide; x runs 0..WORLD_WIDTH. */
export const WORLD_WIDTH = 800

/** World y of the water surface. Depth (px) = y - WATER_LEVEL_Y. */
export const WATER_LEVEL_Y = 0
