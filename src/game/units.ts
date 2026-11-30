/**
 * World units.
 *
 * The world is simulated and rendered in pixels. All gameplay config (depths, ranges) is authored in
 * metres and converted with these helpers — never multiply/divide by 10 inline.
 */
export const PX_PER_METER = 10

export const toPx = (meters: number): number => meters * PX_PER_METER
export const toMeters = (px: number): number => px / PX_PER_METER

/** Visible area of the world, in world px (the camera always shows exactly this much). */
export const VIEW_WIDTH = 800
export const VIEW_HEIGHT = 600

/**
 * Pixel-art resolution. Everything — the game canvas *and* the React UI — is drawn on one grid of
 * ART_WIDTH x ART_HEIGHT "art pixels", which the page then scales up by a whole number with
 * nearest-neighbour filtering. One art pixel covers ART_PX x ART_PX world px, so sprites are drawn at
 * scale ART_PX (one texture pixel = one art pixel) and the simulation keeps its world-px units.
 */
export const ART_PX = 2
export const ART_WIDTH = VIEW_WIDTH / ART_PX
export const ART_HEIGHT = VIEW_HEIGHT / ART_PX

/** Snap a world coordinate to the art-pixel grid. */
export const snapToArt = (worldPx: number): number => Math.round(worldPx / ART_PX) * ART_PX

/** The world is exactly one view wide; x runs 0..WORLD_WIDTH. */
export const WORLD_WIDTH = 800

/** World y of the water surface. Depth (px) = y - WATER_LEVEL_Y. */
export const WATER_LEVEL_Y = 0
