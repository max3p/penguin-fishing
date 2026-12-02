import { gameEvents, type HudSnapshot } from '../../game/bridge'

const FIELDS = [
  'areaId',
  'subZone',
  'depthM',
  'maxDepthM',
  'bucketKg',
  'capacityKg',
  'fishCount',
  'bucketValue',
  'phase',
  'bucketFull',
  'lineHp',
  'lineStrength',
  'hookedCount',
  'hookCapacity',
] as const satisfies readonly (keyof HudSnapshot)[]

/** Emits a `hud` event only when some field of the snapshot actually changed. */
export class HudReporter {
  private last: HudSnapshot | null = null

  report(next: HudSnapshot): void {
    const last = this.last
    if (last && FIELDS.every((key) => last[key] === next[key])) return
    this.last = next
    gameEvents.emit('hud', next)
  }
}
