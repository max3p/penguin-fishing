/** Crafting materials found in treasure chests and carried by special fish. Spent at the Workshop (later phase). */
export const MATERIALS = {
  driftwood: { name: 'Driftwood', color: 0xc08a52 },
  glacier_ice: { name: 'Glacier Ice', color: 0x8fd8ff },
  coral_shard: { name: 'Coral Shard', color: 0xff7a6b },
  rig_scrap: { name: 'Rig Scrap', color: 0xa8b2c2 },
  moon_silver: { name: 'Moon Silver', color: 0xd5ceff },
} satisfies Record<string, { name: string; color: number }>

export type MaterialId = keyof typeof MATERIALS

export const MATERIAL_IDS = Object.keys(MATERIALS) as MaterialId[]

/** Amount held per material (absent = none). */
export type MaterialCounts = Partial<Record<MaterialId, number>>
