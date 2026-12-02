import type { AreaId } from './config/areas'
import type { FishState } from './sim/types'
import type { CaughtFish } from './types'

export type CatchVerdict = 'ok' | 'tooBig' | 'noRoom'

/** The lightest fish the game can produce, kg (see rollFishStats). */
export const MIN_FISH_WEIGHT_KG = 0.05

/** Per-trip state: what is in the bucket. Totals are derived, never stored. */
export class FishingSession {
  private readonly caught: CaughtFish[] = []
  private nextIndex = 0

  readonly areaId: AreaId
  /** May be Infinity. */
  readonly capacityKg: number
  /** Heaviest fish the rod can land, kg. May be Infinity. */
  readonly maxFishKg: number

  constructor(areaId: AreaId, capacityKg: number, maxFishKg = Infinity) {
    this.areaId = areaId
    this.capacityKg = capacityKg
    this.maxFishKg = maxFishKg
  }

  get fish(): readonly CaughtFish[] {
    return this.caught
  }
  /** Total bucket weight, rounded to 0.01 kg (fish weights are 0.01 kg multiples). */
  get weightKg(): number {
    const sum = this.caught.reduce((s, f) => s + f.weightKg, 0)
    return Math.round(sum * 100) / 100
  }
  get value(): number {
    return this.caught.reduce((s, f) => s + f.value, 0)
  }
  get remainingKg(): number {
    if (this.capacityKg === Infinity) return Infinity
    return Math.max(0, Math.round((this.capacityKg - this.weightKg) * 100) / 100)
  }
  /** True when not even the lightest possible fish (0.05 kg) would fit. */
  get isFull(): boolean {
    return this.remainingKg < MIN_FISH_WEIGHT_KG
  }
  canFit(weightKg: number): boolean {
    return weightKg <= this.remainingKg
  }
  /**
   * What happens when the hook touches a fish of this weight: it can be landed, it is too big for the rod
   * (it breaks free), or it does not fit in what is left of the bucket.
   */
  verdict(weightKg: number): CatchVerdict {
    if (weightKg > this.maxFishKg) return 'tooBig'
    return this.canFit(weightKg) ? 'ok' : 'noRoom'
  }
  /** Add a caught fish (caller must check canFit first). Returns the bucket entry. */
  add(fish: FishState): CaughtFish {
    const entry: CaughtFish = {
      id: `${String(fish.id)}-${String(this.nextIndex++)}`,
      species: fish.species,
      weightKg: fish.weightKg,
      value: fish.value,
    }
    this.caught.push(entry)
    return entry
  }
}
