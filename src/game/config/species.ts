/** Rarity tiers, most common first. Species are tagged with one; the UI colours and labels it. */
export const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary'] as const
export type Rarity = (typeof RARITIES)[number]

export const RARITY_LABEL: Record<Rarity, string> = {
  common: 'Common',
  uncommon: 'Uncommon',
  rare: 'Rare',
  epic: 'Epic',
  legendary: 'Legendary',
}

export interface SpeciesDef {
  name: string
  rarity: Rarity
  /** Visible body length on screen, in px. A fish's length is rolled uniformly in [min, max]. */
  minLengthPx: number
  maxLengthPx: number
  /** Weight of a max-length fish. Weight scales with length³ (see `rollFishStats`). */
  maxWeightKg: number
  /** Swim speed, metres per second. */
  minSpeedMps: number
  maxSpeedMps: number
  /** Gold per kg. */
  valuePerKg: number
  /** Tint applied to the greyscale fish sprite and used for UI swatches. */
  color: number
}

export const SPECIES = {
  herring: {
    name: 'Herring',
    rarity: 'common',
    minLengthPx: 28,
    maxLengthPx: 44,
    maxWeightKg: 0.6,
    minSpeedMps: 3.5,
    maxSpeedMps: 7,
    valuePerKg: 8,
    color: 0xd8dde3,
  },
  whiting: {
    name: 'Whiting',
    rarity: 'common',
    minLengthPx: 32,
    maxLengthPx: 56,
    maxWeightKg: 1.5,
    minSpeedMps: 3,
    maxSpeedMps: 6,
    valuePerKg: 9,
    color: 0xe8d9b0,
  },
  mackerel: {
    name: 'Mackerel',
    rarity: 'common',
    minLengthPx: 34,
    maxLengthPx: 60,
    maxWeightKg: 1.5,
    minSpeedMps: 4,
    maxSpeedMps: 8,
    valuePerKg: 16,
    color: 0x6f9fe0,
  },
  atlantic_cod: {
    name: 'Atlantic Cod',
    rarity: 'uncommon',
    minLengthPx: 50,
    maxLengthPx: 96,
    maxWeightKg: 6,
    minSpeedMps: 1.5,
    maxSpeedMps: 3.5,
    valuePerKg: 12,
    color: 0xc4a878,
  },
  haddock: {
    name: 'Haddock',
    rarity: 'uncommon',
    minLengthPx: 40,
    maxLengthPx: 72,
    maxWeightKg: 3,
    minSpeedMps: 2,
    maxSpeedMps: 4,
    valuePerKg: 11,
    color: 0xa9b0b8,
  },
  pollock: {
    name: 'Pollock',
    rarity: 'common',
    minLengthPx: 44,
    maxLengthPx: 84,
    maxWeightKg: 4.5,
    minSpeedMps: 2.5,
    maxSpeedMps: 5,
    valuePerKg: 10,
    color: 0x7fa592,
  },
  flounder: {
    name: 'Flounder',
    rarity: 'uncommon',
    minLengthPx: 38,
    maxLengthPx: 64,
    maxWeightKg: 2.5,
    minSpeedMps: 1,
    maxSpeedMps: 2.5,
    valuePerKg: 18,
    color: 0xc98f5c,
  },
  sole: {
    name: 'Sole',
    rarity: 'rare',
    minLengthPx: 32,
    maxLengthPx: 52,
    maxWeightKg: 1.5,
    minSpeedMps: 0.8,
    maxSpeedMps: 2,
    valuePerKg: 26,
    color: 0xe0a070,
  },
  bass: {
    name: 'Sea Bass',
    rarity: 'rare',
    minLengthPx: 60,
    maxLengthPx: 110,
    maxWeightKg: 8,
    minSpeedMps: 2,
    maxSpeedMps: 4.5,
    valuePerKg: 22,
    color: 0x6cc28a,
  },
  tuna: {
    name: 'Bluefin Tuna',
    rarity: 'epic',
    minLengthPx: 96,
    maxLengthPx: 160,
    maxWeightKg: 25,
    minSpeedMps: 5,
    maxSpeedMps: 12,
    valuePerKg: 40,
    color: 0x7f9be0,
  },
} satisfies Record<string, SpeciesDef>

export type SpeciesId = keyof typeof SPECIES

export const SPECIES_IDS = Object.keys(SPECIES) as SpeciesId[]

/** Every species, rarest last, cheapest first within a rarity: the order the market board lists them. */
export const SPECIES_BY_RARITY: SpeciesId[] = [...SPECIES_IDS].sort(
  (a, b) =>
    RARITIES.indexOf(SPECIES[a].rarity) - RARITIES.indexOf(SPECIES[b].rarity) ||
    SPECIES[a].valuePerKg - SPECIES[b].valuePerKg,
)

export const getSpecies = (id: SpeciesId): SpeciesDef => SPECIES[id]
