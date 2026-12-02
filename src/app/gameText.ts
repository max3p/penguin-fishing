import type { HookPhase, HudSnapshot } from '../game/bridge'
import { AREAS, type AreaId } from '../game/config/areas'
import { MATERIAL_IDS, MATERIALS, type MaterialCounts } from '../game/config/materials'
import { UPGRADES } from '../game/config/shop'

const PHASE_INSTRUCTIONS: Record<HookPhase, string> = {
  ready: 'Click to cast · Esc to return',
  casting: 'Casting…',
  falling: 'Click: reel in · Space: sink faster',
  resting: 'Press Space or click to reel in',
  reeling: 'Reeling in…',
}

/** Contextual control hint shown at the bottom of the fishing HUD. */
export const instructionFor = ({ phase, hookedCount, hookCapacity }: HudSnapshot): string =>
  phase === 'reeling' && hookedCount < hookCapacity
    ? 'Reeling in… steer into more fish'
    : PHASE_INSTRUCTIONS[phase]

/** Name of the boat that unlocks an area (the boat tier whose value equals the required level). */
export function requiredBoatName(areaId: AreaId): string {
  const level = AREAS[areaId].requiredBoatLevel
  return UPGRADES.boat.find((tier) => tier.value === level)?.name ?? `a level ${level} boat`
}

/** "Driftwood ×2, Coral Shard ×1", or "" when there is nothing. */
export const formatMaterials = (counts: MaterialCounts): string =>
  MATERIAL_IDS.filter((id) => counts[id])
    .map((id) => `${MATERIALS[id].name} ×${counts[id]}`)
    .join(', ')
