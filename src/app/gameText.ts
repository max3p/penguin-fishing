import type { HookPhase } from '../game/bridge'
import { AREAS, type AreaId } from '../game/config/areas'
import { UPGRADES } from '../game/config/shop'

/** Contextual control hint shown at the bottom of the fishing HUD. */
export const PHASE_INSTRUCTIONS: Record<HookPhase, string> = {
  ready: 'Click to cast · Esc to return',
  casting: 'Casting…',
  falling: 'Move to steer · Click to reel in · Hold Space to sink faster',
  reeling: 'Reeling in… steer into more fish',
}

/** Name of the boat that unlocks an area (the boat tier whose value equals the required level). */
export function requiredBoatName(areaId: AreaId): string {
  const level = AREAS[areaId].requiredBoatLevel
  return UPGRADES.boat.find((tier) => tier.value === level)?.name ?? `a level ${level} boat`
}
