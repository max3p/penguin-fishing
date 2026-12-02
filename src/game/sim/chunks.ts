import { TUNING } from '../config/tuning'
import { toPx, WATER_LEVEL_Y } from '../units'
import type { Rng } from './rng'
import type { ViewRange } from './types'

/** Fish, hazards and chests spawn in vertical chunks; ids are `chunk * ID_STRIDE + index`. */
export const ID_STRIDE = 1000

export const chunkOfId = (id: number): number => Math.floor(id / ID_STRIDE)

/** Indices of the chunks near the view and above the depth limit, shallowest first. */
export function activeChunks(view: ViewRange, depthLimitPx: number): number[] {
  const { chunkPx, activeMarginPx } = TUNING.fish
  const top = Math.max(0, view.top - activeMarginPx - WATER_LEVEL_Y)
  const bottom = Math.min(view.bottom + activeMarginPx - WATER_LEVEL_Y, depthLimitPx)
  if (bottom <= top) return []
  const first = Math.floor(top / chunkPx)
  return Array.from({ length: Math.ceil(bottom / chunkPx) - first }, (_, i) => first + i)
}

/** Expected number of spawns in a full chunk. */
export const expectedPerChunk = (per100m: number): number => (per100m * TUNING.fish.chunkPx) / toPx(100)

/** Roll how many spawns a full chunk gets (the fraction is a chance of one more). */
export function rollChunkCount(per100m: number, rng: Rng): number {
  const expected = expectedPerChunk(per100m)
  const whole = Math.floor(expected)
  return whole + (rng() < expected - whole ? 1 : 0)
}
