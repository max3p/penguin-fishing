import { gameEvents, type HudSnapshot } from '../../game/bridge'

const keysOf = (hud: HudSnapshot) => Object.keys(hud) as (keyof HudSnapshot)[]

/** Emits a `hud` event only when some field of the snapshot actually changed. */
export class HudReporter {
  private last: HudSnapshot | null = null

  report(next: HudSnapshot): void {
    const last = this.last
    if (last && keysOf(next).every((key) => last[key] === next[key])) return
    this.last = next
    gameEvents.emit('hud', next)
  }
}
