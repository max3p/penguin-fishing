import type { AreaId } from './config/areas'
import type { MaterialCounts, MaterialId } from './config/materials'
import { getSpecies } from './config/species'
import { TUNING } from './config/tuning'
import { MIN_FISH_WEIGHT_KG } from './sim/fish'
import type { FishState } from './sim/types'
import type { CaughtFish } from './types'

export type CatchVerdict = 'ok' | 'tooBig' | 'noRoom'

/** Per-trip state: the bucket, the loot and the line. Totals are derived, never stored. */
export class FishingSession {
  private readonly caught: CaughtFish[] = []
  private nextIndex = 0
  private readonly found: MaterialCounts = {}
  private readonly foundChests: MaterialId[] = []
  private _lineHp: number
  private graceMs = 0

  readonly areaId: AreaId
  /** May be Infinity. */
  readonly capacityKg: number
  /** Heaviest fish the rod can land, kg. May be Infinity. */
  readonly maxFishKg: number
  readonly lineStrength: number

  constructor(areaId: AreaId, capacityKg: number, maxFishKg = Infinity, lineStrength = 1) {
    this.areaId = areaId
    this.capacityKg = capacityKg
    this.maxFishKg = maxFishKg
    this.lineStrength = lineStrength
    this._lineHp = lineStrength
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
  get loot(): MaterialCounts {
    return { ...this.found }
  }
  addLoot(material: MaterialId): void {
    this.found[material] = (this.found[material] ?? 0) + 1
  }
  /** What each chest hauled aboard holds. They stay shut until the trip is over. */
  get chests(): readonly MaterialId[] {
    return this.foundChests
  }
  addChest(contents: MaterialId): void {
    this.foundChests.push(contents)
  }
  get lineHp(): number {
    return this._lineHp
  }
  get lineBroken(): boolean {
    return this._lineHp <= 0
  }
  /** Advance the damage grace period. */
  tick(dt: number): void {
    this.graceMs = Math.max(0, this.graceMs - dt * 1000)
  }
  /** Hurt the line. Returns false (no damage) during the grace period after the previous hit. */
  damageLine(amount: number): boolean {
    if (this.graceMs > 0 || this.lineBroken) return false
    this.graceMs = TUNING.encounters.graceMs
    this._lineHp = Math.max(0, this._lineHp - amount)
    return true
  }
  canFit(weightKg: number): boolean {
    return weightKg <= this.remainingKg
  }
  /**
   * What happens when the hook touches a fish of this weight: it can be landed, it is too big for the rod
   * (it breaks free), or it does not fit in what is left of the bucket
   * once the fish already on the hook (`hookedKg`) are in it.
   */
  verdict(weightKg: number, hookedKg = 0): CatchVerdict {
    if (weightKg > this.maxFishKg) return 'tooBig'
    return this.canFit(Math.round((weightKg + hookedKg) * 100) / 100) ? 'ok' : 'noRoom'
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
    const drop = getSpecies(fish.species).drop
    if (drop) this.addLoot(drop)
    return entry
  }
}
