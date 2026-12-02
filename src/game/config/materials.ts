/** Crafting materials found in treasure chests and carried by special fish. Spent at the Workshop (later phase). */
export const MATERIALS = {
  driftwood: { name: 'Driftwood' },
  glacier_ice: { name: 'Glacier Ice' },
  coral_shard: { name: 'Coral Shard' },
  rig_scrap: { name: 'Rig Scrap' },
  moon_silver: { name: 'Moon Silver' },
} satisfies Record<string, { name: string }>

export type MaterialId = keyof typeof MATERIALS

export const MATERIAL_IDS = Object.keys(MATERIALS) as MaterialId[]

/** Amount held per material (absent = none). */
export type MaterialCounts = Partial<Record<MaterialId, number>>
