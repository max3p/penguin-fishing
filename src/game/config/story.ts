import { AREAS, type AreaId } from './areas'

/** Deepest point reached per area, m (absent = never fished). */
export type DeepestDepths = Partial<Record<AreaId, number>>

/** Linus shuts the market for good once Max has found the rigs (story 4.1: halfway down the Deep Ocean). */
export const MARKET_CLOSES_AT = { area: 'deep_ocean', depthM: AREAS.deep_ocean.depthLimitM / 2 } as const

/** True from Act 4 on: the Shop is closed and the Smuggler's Workshop is open. */
export const isMarketClosed = (deepestM: DeepestDepths): boolean =>
  (deepestM[MARKET_CLOSES_AT.area] ?? 0) >= MARKET_CLOSES_AT.depthM

/** Zone bosses, for the museum's leviathan hall. They become catchable with the boss fights (Phase 4). */
export const LEVIATHANS: readonly { name: string; areaId: AreaId }[] = [
  { name: 'Emperor Frostfin', areaId: 'frostbite_bay' },
  { name: 'Glacier Wyrm', areaId: 'shattered_glacier' },
  { name: 'Coral Serpent', areaId: 'coral_shallows' },
  { name: 'Rig-Corrupted Leviathan', areaId: 'deep_ocean' },
  { name: 'Thalassa', areaId: 'moonlit_abyss' },
]
