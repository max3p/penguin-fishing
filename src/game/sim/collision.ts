import type { BaitId } from '../config/baits'
import { getSpecies, type SpeciesId } from '../config/species'
import type { FishState } from './types'

/** Whether a species takes a hook carrying `bait`. */
export function bites(species: SpeciesId, bait: BaitId | null): boolean {
  const sp = getSpecies(species)
  return !sp.baitOnly || sp.bait === bait
}

/**
 * Catchable fish (not scared) whose hitbox overlaps the hook's square hitbox, or null.
 * Bait-only fish count only with their bait on the hook. Pass `prevY` to also catch what a fast hook swept past.
 * Both boxes are centred on their (x, y). When several overlap, the closest one wins.
 */
export function findCatch(
  hook: { x: number; y: number; sizePx: number; prevY?: number },
  fish: Iterable<FishState>,
  bait: BaitId | null = null,
): FishState | null {
  const prevY = hook.prevY ?? hook.y
  const midY = (hook.y + prevY) / 2
  const boxH = hook.sizePx + Math.abs(hook.y - prevY)
  let best: FishState | null = null
  let bestDist = Infinity
  for (const f of fish) {
    if (f.scaredMs > 0 || !bites(f.species, bait)) continue
    const dx = Math.abs(f.x - hook.x)
    const dy = Math.abs(f.y - midY)
    if (dx >= (hook.sizePx + f.hitboxW) / 2 || dy >= (boxH + f.hitboxH) / 2) continue
    const d = dx * dx + dy * dy
    if (d < bestDist) {
      bestDist = d
      best = f
    }
  }
  return best
}
