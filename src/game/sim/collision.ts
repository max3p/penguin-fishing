import type { FishState } from './types'

/**
 * Catchable fish (not scared) whose hitbox overlaps the hook's square hitbox, or null.
 * Both boxes are centred on their (x, y). When several overlap, the closest one wins.
 */
export function findCatch(
  hook: { x: number; y: number; sizePx: number },
  fish: Iterable<FishState>,
): FishState | null {
  let best: FishState | null = null
  let bestDist = Infinity
  for (const f of fish) {
    if (f.scaredMs > 0) continue
    const dx = Math.abs(f.x - hook.x)
    const dy = Math.abs(f.y - hook.y)
    if (dx >= (hook.sizePx + f.hitboxW) / 2 || dy >= (hook.sizePx + f.hitboxH) / 2) continue
    const d = dx * dx + dy * dy
    if (d < bestDist) {
      bestDist = d
      best = f
    }
  }
  return best
}
