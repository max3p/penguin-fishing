export type CosmeticKind = 'hat' | 'paint'

export interface CosmeticDef {
  kind: CosmeticKind
  name: string
  /** Gold price, or null when it is only a quest reward. */
  cost: number | null
}

export const COSMETICS = {
  beanie: { kind: 'hat', name: 'Beanie', cost: 150 },
  captain: { kind: 'hat', name: "Captain's Hat", cost: 600 },
  crown: { kind: 'hat', name: 'Crown', cost: 3000 },
  souwester: { kind: 'hat', name: "Sou'wester", cost: null },
  kraken_cap: { kind: 'hat', name: 'Kraken Cap', cost: null },
  red: { kind: 'paint', name: 'Festival Red', cost: 200 },
  blue: { kind: 'paint', name: 'Bay Blue', cost: 200 },
  coral: { kind: 'paint', name: 'Reef Coral', cost: null },
  silver: { kind: 'paint', name: 'Moon Silver', cost: null },
} satisfies Record<string, CosmeticDef>

export type CosmeticId = keyof typeof COSMETICS

export const COSMETIC_IDS = Object.keys(COSMETICS) as CosmeticId[]

export const getCosmetic = (id: CosmeticId): CosmeticDef => COSMETICS[id]

/** What Max wears and how the boat is painted (null = plain). Worn cosmetics are always owned ones. */
export interface Look {
  hat: CosmeticId | null
  paint: CosmeticId | null
}

export const PLAIN_LOOK: Look = { hat: null, paint: null }

export const BOAT_NAME_MAX = 16
