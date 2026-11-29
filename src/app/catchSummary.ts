import type { SpeciesId } from '../game/config/species'
import type { CaughtFish } from '../game/types'

export interface SpeciesSummary {
  species: SpeciesId
  count: number
  weightKg: number
  value: number
}

/** Group a catch by species, most valuable group first. */
export function summarizeCatch(fish: readonly CaughtFish[]): SpeciesSummary[] {
  const groups = new Map<SpeciesId, SpeciesSummary>()
  for (const f of fish) {
    const g = groups.get(f.species) ?? { species: f.species, count: 0, weightKg: 0, value: 0 }
    g.count += 1
    g.weightKg += f.weightKg
    g.value += f.value
    groups.set(f.species, g)
  }
  return [...groups.values()].sort((a, b) => b.value - a.value || b.count - a.count)
}
