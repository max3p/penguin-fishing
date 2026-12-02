import type { MaterialId } from './materials'
import type { SpeciesId } from './species'

export type HazardKind = 'jellyfish' | 'ice' | 'current'
export type EncounterKind = HazardKind | 'chest'

export interface EncounterRule {
  kind: EncounterKind
  minDepthM: number
  maxDepthM: number
  /** Relative weight among the rules valid at a given depth. */
  weight: number
}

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

/** A named depth band of a zone. It runs from `startM` down to the next band's `startM` (or the area floor). */
export interface SubZoneDef {
  name: string
  /** Depth (m) where the band begins. The first band of every area starts at 0. */
  startM: number
}

export interface AreaDef {
  name: string
  description: string
  /** Boat upgrade level needed to travel here. */
  requiredBoatLevel: number
  /** Hard floor of the area in metres (the line upgrade may limit the player further). */
  depthLimitM: number
  /** Vertical sections of the zone, shallowest first. Deeper zones have more of them. */
  subZones: SubZoneDef[]
  /** Depth (m) at which the darkness overlay reaches TUNING.fog.maxAlpha. */
  fogMaxDepthM: number
  palette: AreaPalette
  terrain: TerrainDef
  fish: {
    /** Average fish per 100 m of depth. */
    densityPer100m: number
    spawns: SpawnRule[]
  }
  /** Hazards and treasure chests. */
  encounters: {
    /** Average number per 100 m of depth (fewer where no rule covers the depth). */
    per100m: number
    spawns: EncounterRule[]
    /** A chest holds one of these. */
    chestMaterials: MaterialId[]
  }
}

export const AREAS = {
  frostbite_bay: {
    name: 'Frostbite Bay',
    description: 'The icy waters just outside the village. Calm, clear and full of small fish.',
    requiredBoatLevel: 1,
    depthLimitM: 150,
    subZones: [
      { name: 'Harbour Shallows', startM: 0 },
      { name: 'Kelp Beds', startM: 40 },
      { name: 'Ice Shelf Drop', startM: 90 },
    ],
    fogMaxDepthM: 220,
    palette: { sky: 0xb7d9ec, water: 0x5aa9c9, rock: 0x8e9db0, rockOutline: 0x5a6878 },
    terrain: { seed: 12345, minWallPx: 60, maxWallPx: 125, roughness: 0.25, wavelengthM: 30 },
    fish: {
      densityPer100m: 12,
      spawns: [
        { species: 'herring', minDepthM: 2, maxDepthM: 60, weight: 6 },
        { species: 'capelin', minDepthM: 2, maxDepthM: 70, weight: 4 },
        { species: 'mackerel', minDepthM: 5, maxDepthM: 80, weight: 3 },
        { species: 'whiting', minDepthM: 10, maxDepthM: 120, weight: 4 },
        { species: 'atlantic_cod', minDepthM: 20, maxDepthM: 150, weight: 3 },
        { species: 'haddock', minDepthM: 40, maxDepthM: 150, weight: 2 },
        { species: 'flounder', minDepthM: 60, maxDepthM: 150, weight: 2 },
        { species: 'icefish', minDepthM: 50, maxDepthM: 150, weight: 1 },
      ],
    },
    encounters: {
      per100m: 0.7,
      spawns: [{ kind: 'chest', minDepthM: 30, maxDepthM: 150, weight: 1 }],
      chestMaterials: ['driftwood'],
    },
  },
  shattered_glacier: {
    name: 'Shattered Glacier',
    description: 'Towering ice cliffs and drifting bergs. Heavy fish lurk below the frozen walls.',
    requiredBoatLevel: 2,
    depthLimitM: 250,
    subZones: [
      { name: 'Floe Edge', startM: 0 },
      { name: 'Blue Ice Caves', startM: 50 },
      { name: 'Crevasse Walls', startM: 110 },
      { name: 'Frozen Depths', startM: 180 },
    ],
    fogMaxDepthM: 380,
    palette: { sky: 0xc9dbe8, water: 0x3a86b8, rock: 0xa9c6dd, rockOutline: 0x5f86a6 },
    terrain: { seed: 77777, minWallPx: 60, maxWallPx: 150, roughness: 0.4, wavelengthM: 20 },
    fish: {
      densityPer100m: 13,
      spawns: [
        { species: 'herring', minDepthM: 2, maxDepthM: 60, weight: 4 },
        { species: 'mackerel', minDepthM: 5, maxDepthM: 120, weight: 4 },
        { species: 'whiting', minDepthM: 10, maxDepthM: 150, weight: 3 },
        { species: 'arctic_char', minDepthM: 20, maxDepthM: 180, weight: 3 },
        { species: 'flounder', minDepthM: 30, maxDepthM: 200, weight: 3 },
        { species: 'bass', minDepthM: 60, maxDepthM: 250, weight: 1 },
        { species: 'sole', minDepthM: 120, maxDepthM: 250, weight: 2 },
        { species: 'wolffish', minDepthM: 110, maxDepthM: 250, weight: 2 },
        { species: 'halibut', minDepthM: 180, maxDepthM: 250, weight: 1 },
      ],
    },
    encounters: {
      per100m: 2,
      spawns: [
        { kind: 'ice', minDepthM: 15, maxDepthM: 250, weight: 5 },
        { kind: 'chest', minDepthM: 60, maxDepthM: 250, weight: 1 },
      ],
      chestMaterials: ['driftwood', 'glacier_ice'],
    },
  },
  coral_shallows: {
    name: 'Coral Shallows',
    description: 'Warm, colourful waters where the coral grows thick. Watch out for the drifting jellyfish.',
    requiredBoatLevel: 3,
    depthLimitM: 600,
    subZones: [
      { name: 'Sunlit Reef', startM: 0 },
      { name: 'Anemone Gardens', startM: 80 },
      { name: 'Wreck Ridge', startM: 200 },
      { name: 'Coral Caverns', startM: 350 },
      { name: 'Twilight Slope', startM: 500 },
    ],
    fogMaxDepthM: 420,
    palette: { sky: 0x9fe0e0, water: 0x2fb5ae, rock: 0xd98a78, rockOutline: 0x9a5444 },
    terrain: { seed: 54321, minWallPx: 40, maxWallPx: 170, roughness: 0.6, wavelengthM: 25 },
    fish: {
      densityPer100m: 10,
      spawns: [
        { species: 'parrotfish', minDepthM: 2, maxDepthM: 350, weight: 5 },
        { species: 'mackerel', minDepthM: 5, maxDepthM: 120, weight: 3 },
        { species: 'lionfish', minDepthM: 40, maxDepthM: 500, weight: 3 },
        { species: 'flounder', minDepthM: 30, maxDepthM: 350, weight: 2 },
        { species: 'bass', minDepthM: 120, maxDepthM: 600, weight: 2 },
        { species: 'sole', minDepthM: 150, maxDepthM: 600, weight: 2 },
        { species: 'moray', minDepthM: 200, maxDepthM: 600, weight: 2 },
        { species: 'grouper', minDepthM: 350, maxDepthM: 600, weight: 1 },
      ],
    },
    encounters: {
      per100m: 1.8,
      spawns: [
        { kind: 'jellyfish', minDepthM: 20, maxDepthM: 600, weight: 5 },
        { kind: 'chest', minDepthM: 80, maxDepthM: 600, weight: 1 },
      ],
      chestMaterials: ['coral_shard', 'driftwood'],
    },
  },
  deep_ocean: {
    name: 'Deep Ocean',
    description: 'Dark, cold water with strong currents and glowing fish. Something is digging down here.',
    requiredBoatLevel: 4,
    depthLimitM: 900,
    subZones: [
      { name: 'Open Water', startM: 0 },
      { name: 'Cold Currents', startM: 120 },
      { name: 'Lamplit Ridge', startM: 280 },
      { name: 'The Rigs', startM: 450 },
      { name: 'Black Water', startM: 650 },
      { name: 'Silt Plains', startM: 800 },
    ],
    fogMaxDepthM: 500,
    palette: { sky: 0x5a7391, water: 0x1f4575, rock: 0x4a5468, rockOutline: 0x262d3c },
    // Thick walls -> narrow passage (the old config had this inverted).
    terrain: { seed: 99999, minWallPx: 140, maxWallPx: 240, roughness: 0.5, wavelengthM: 18 },
    fish: {
      densityPer100m: 9,
      spawns: [
        { species: 'lanternfish', minDepthM: 2, maxDepthM: 900, weight: 3 },
        { species: 'pollock', minDepthM: 2, maxDepthM: 400, weight: 4 },
        { species: 'atlantic_cod', minDepthM: 100, maxDepthM: 500, weight: 2 },
        { species: 'bass', minDepthM: 150, maxDepthM: 700, weight: 3 },
        { species: 'sole', minDepthM: 200, maxDepthM: 700, weight: 2 },
        { species: 'anglerfish', minDepthM: 280, maxDepthM: 900, weight: 2 },
        { species: 'krakenfish', minDepthM: 200, maxDepthM: 900, weight: 0.5 },
        { species: 'tuna', minDepthM: 400, maxDepthM: 900, weight: 1 },
        { species: 'ironjaw', minDepthM: 450, maxDepthM: 900, weight: 1 },
        { species: 'oarfish', minDepthM: 500, maxDepthM: 900, weight: 1 },
      ],
    },
    encounters: {
      per100m: 1.5,
      spawns: [
        { kind: 'current', minDepthM: 120, maxDepthM: 900, weight: 4 },
        { kind: 'jellyfish', minDepthM: 280, maxDepthM: 900, weight: 2 },
        { kind: 'chest', minDepthM: 120, maxDepthM: 900, weight: 1 },
      ],
      chestMaterials: ['rig_scrap', 'coral_shard'],
    },
  },
  moonlit_abyss: {
    name: 'Moonlit Abyss',
    description: 'A silver-lit trench at the bottom of the world, where the legendary fish drift like stars.',
    requiredBoatLevel: 5,
    depthLimitM: 2000,
    subZones: [
      { name: 'Silver Shallows', startM: 0 },
      { name: 'Starlit Drift', startM: 250 },
      { name: 'Pale Canyons', startM: 600 },
      { name: 'Moonwell', startM: 1000 },
      { name: 'Lunar Trench', startM: 1400 },
      { name: 'Hollow Dark', startM: 1700 },
      { name: 'The Cradle', startM: 1900 },
    ],
    fogMaxDepthM: 600,
    palette: { sky: 0x4b5880, water: 0x232e66, rock: 0x6b7194, rockOutline: 0x333757 },
    terrain: { seed: 66666, minWallPx: 80, maxWallPx: 210, roughness: 0.8, wavelengthM: 15 },
    fish: {
      densityPer100m: 8,
      spawns: [
        { species: 'lanternfish', minDepthM: 2, maxDepthM: 600, weight: 3 },
        { species: 'starfin', minDepthM: 2, maxDepthM: 2000, weight: 4 },
        { species: 'sole', minDepthM: 300, maxDepthM: 1200, weight: 2 },
        { species: 'moonray', minDepthM: 250, maxDepthM: 2000, weight: 3 },
        { species: 'anglerfish', minDepthM: 600, maxDepthM: 2000, weight: 2 },
        { species: 'tuna', minDepthM: 700, maxDepthM: 2000, weight: 2 },
        { species: 'ghost_koi', minDepthM: 600, maxDepthM: 2000, weight: 1 },
        { species: 'silver_emperor', minDepthM: 1400, maxDepthM: 2000, weight: 0.5 },
      ],
    },
    encounters: {
      per100m: 1.2,
      spawns: [
        { kind: 'current', minDepthM: 250, maxDepthM: 2000, weight: 3 },
        { kind: 'jellyfish', minDepthM: 100, maxDepthM: 2000, weight: 3 },
        { kind: 'chest', minDepthM: 250, maxDepthM: 2000, weight: 1 },
      ],
      chestMaterials: ['moon_silver', 'rig_scrap'],
    },
  },
} satisfies Record<string, AreaDef>

export type AreaId = keyof typeof AREAS

/** Display / unlock order. */
export const AREA_ORDER: AreaId[] = [
  'frostbite_bay',
  'shattered_glacier',
  'coral_shallows',
  'deep_ocean',
  'moonlit_abyss',
]

export const getArea = (id: AreaId): AreaDef => AREAS[id]

export const isAreaId = (value: unknown): value is AreaId =>
  typeof value === 'string' && Object.prototype.hasOwnProperty.call(AREAS, value)

/** Index of the sub-zone containing `depthM` (the deepest band that has already started). */
export function subZoneIndexAt(area: AreaDef, depthM: number): number {
  let index = 0
  for (let i = 1; i < area.subZones.length; i++) {
    if (depthM >= area.subZones[i].startM) index = i
    else break
  }
  return index
}

export const subZoneAt = (area: AreaDef, depthM: number): SubZoneDef =>
  area.subZones[subZoneIndexAt(area, depthM)]
