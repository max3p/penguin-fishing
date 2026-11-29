import type { SpeciesId } from './species'

export interface SpawnRule {
  species: SpeciesId
  /** Depth band in metres where this species can spawn. */
  minDepthM: number
  maxDepthM: number
  /** Relative weight among the rules valid at a given depth (not a probability). */
  weight: number
}

export interface AreaPalette {
  sky: number
  water: number
  rock: number
  rockOutline: number
}

export interface TerrainDef {
  seed: number
  /** Wall thickness range in px, measured from the world edge inwards (each side). */
  minWallPx: number
  maxWallPx: number
  /** 0..1 — amplitude of the fine detail octaves relative to the main shape. */
  roughness: number
  /** Wavelength of the main wall undulation, in metres. */
  wavelengthM: number
}

export interface AreaDef {
  name: string
  description: string
  /** Boat upgrade level needed to travel here. */
  requiredBoatLevel: number
  /** Hard floor of the area in metres (the line upgrade may limit the player further). */
  depthLimitM: number
  /** Depth (m) at which the darkness overlay reaches TUNING.fog.maxAlpha. */
  fogMaxDepthM: number
  palette: AreaPalette
  terrain: TerrainDef
  fish: {
    /** Average fish per 100 m of depth. */
    densityPer100m: number
    spawns: SpawnRule[]
  }
}

export const AREAS = {
  shallow_waters: {
    name: 'Shallow Waters',
    description: 'A sheltered cove just outside the village. Calm, clear, and full of small fish.',
    requiredBoatLevel: 1,
    depthLimitM: 150,
    fogMaxDepthM: 220,
    palette: { sky: 0x87ceeb, water: 0x4eabc7, rock: 0x8b7355, rockOutline: 0x654321 },
    terrain: { seed: 12345, minWallPx: 60, maxWallPx: 125, roughness: 0.25, wavelengthM: 30 },
    fish: {
      densityPer100m: 12,
      spawns: [
        { species: 'herring', minDepthM: 2, maxDepthM: 60, weight: 6 },
        { species: 'mackerel', minDepthM: 5, maxDepthM: 80, weight: 3 },
        { species: 'whiting', minDepthM: 10, maxDepthM: 120, weight: 4 },
        { species: 'atlantic_cod', minDepthM: 20, maxDepthM: 150, weight: 3 },
        { species: 'haddock', minDepthM: 40, maxDepthM: 150, weight: 2 },
        { species: 'flounder', minDepthM: 60, maxDepthM: 150, weight: 2 },
      ],
    },
  },
  coral_reef: {
    name: 'Coral Reef',
    description: 'A warm reef past the headland. Colourful, crowded and worth the trip.',
    requiredBoatLevel: 2,
    depthLimitM: 250,
    fogMaxDepthM: 380,
    palette: { sky: 0x9fd8ef, water: 0x3fb2ad, rock: 0xc98270, rockOutline: 0x8c4f40 },
    terrain: { seed: 77777, minWallPx: 60, maxWallPx: 150, roughness: 0.4, wavelengthM: 20 },
    fish: {
      densityPer100m: 13,
      spawns: [
        { species: 'herring', minDepthM: 2, maxDepthM: 60, weight: 4 },
        { species: 'mackerel', minDepthM: 5, maxDepthM: 120, weight: 4 },
        { species: 'whiting', minDepthM: 10, maxDepthM: 150, weight: 3 },
        { species: 'flounder', minDepthM: 30, maxDepthM: 200, weight: 3 },
        { species: 'bass', minDepthM: 60, maxDepthM: 250, weight: 2 },
        { species: 'sole', minDepthM: 120, maxDepthM: 250, weight: 2 },
      ],
    },
  },
  deep_caverns: {
    name: 'Deep Caverns',
    description: 'Dark caves below the cliffs. Bigger fish, but you will need a long line.',
    requiredBoatLevel: 3,
    depthLimitM: 600,
    fogMaxDepthM: 420,
    palette: { sky: 0x6f8796, water: 0x2e5984, rock: 0x5d5f66, rockOutline: 0x34363b },
    terrain: { seed: 54321, minWallPx: 40, maxWallPx: 170, roughness: 0.6, wavelengthM: 25 },
    fish: {
      densityPer100m: 10,
      spawns: [
        { species: 'herring', minDepthM: 2, maxDepthM: 80, weight: 2 },
        { species: 'mackerel', minDepthM: 5, maxDepthM: 120, weight: 2 },
        { species: 'pollock', minDepthM: 40, maxDepthM: 400, weight: 4 },
        { species: 'atlantic_cod', minDepthM: 100, maxDepthM: 600, weight: 2 },
        { species: 'haddock', minDepthM: 60, maxDepthM: 500, weight: 3 },
        { species: 'sole', minDepthM: 150, maxDepthM: 600, weight: 2 },
        { species: 'bass', minDepthM: 250, maxDepthM: 600, weight: 2 },
      ],
    },
  },
  narrow_canyon: {
    name: 'Narrow Canyon',
    description: 'A tight crack in the sea floor. Thick walls, strong fish, rare tuna.',
    requiredBoatLevel: 4,
    depthLimitM: 900,
    fogMaxDepthM: 500,
    palette: { sky: 0x7fa6c4, water: 0x3a5f8a, rock: 0x7a6f66, rockOutline: 0x4c443d },
    // Thick walls -> narrow passage (the old config had this inverted).
    terrain: { seed: 99999, minWallPx: 140, maxWallPx: 240, roughness: 0.5, wavelengthM: 18 },
    fish: {
      densityPer100m: 9,
      spawns: [
        { species: 'herring', minDepthM: 2, maxDepthM: 60, weight: 2 },
        { species: 'pollock', minDepthM: 40, maxDepthM: 400, weight: 3 },
        { species: 'atlantic_cod', minDepthM: 100, maxDepthM: 500, weight: 2 },
        { species: 'bass', minDepthM: 150, maxDepthM: 700, weight: 3 },
        { species: 'sole', minDepthM: 200, maxDepthM: 700, weight: 2 },
        { species: 'tuna', minDepthM: 400, maxDepthM: 900, weight: 1 },
      ],
    },
  },
  abyssal_trench: {
    name: 'Abyssal Trench',
    description: 'The deepest water anyone has fished. Pitch black below a few hundred metres.',
    requiredBoatLevel: 5,
    depthLimitM: 2000,
    fogMaxDepthM: 600,
    palette: { sky: 0x3c4a6b, water: 0x1f2f66, rock: 0x2b2b33, rockOutline: 0x15151a },
    terrain: { seed: 66666, minWallPx: 80, maxWallPx: 210, roughness: 0.8, wavelengthM: 15 },
    fish: {
      densityPer100m: 8,
      spawns: [
        { species: 'herring', minDepthM: 2, maxDepthM: 60, weight: 1 },
        { species: 'pollock', minDepthM: 50, maxDepthM: 500, weight: 2 },
        { species: 'haddock', minDepthM: 100, maxDepthM: 800, weight: 2 },
        { species: 'sole', minDepthM: 300, maxDepthM: 1200, weight: 2 },
        { species: 'bass', minDepthM: 400, maxDepthM: 1500, weight: 2 },
        { species: 'tuna', minDepthM: 700, maxDepthM: 2000, weight: 2 },
      ],
    },
  },
} satisfies Record<string, AreaDef>

export type AreaId = keyof typeof AREAS

/** Display / unlock order. */
export const AREA_ORDER: AreaId[] = [
  'shallow_waters',
  'coral_reef',
  'deep_caverns',
  'narrow_canyon',
  'abyssal_trench',
]

export const getArea = (id: AreaId): AreaDef => AREAS[id]

export const isAreaId = (value: unknown): value is AreaId =>
  typeof value === 'string' && Object.prototype.hasOwnProperty.call(AREAS, value)
