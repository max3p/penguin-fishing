import { gameEvents, type NoticeKind } from '../../game/bridge'
import { TUNING } from '../../game/config/tuning'

/** Emits `notice` events, dropping repeats of the same kind within TUNING.ui.noticeDedupeMs. */
export class NoticeThrottle {
  private readonly lastAt = new Map<NoticeKind, number>()

  emit(kind: NoticeKind, message: string): void {
    const now = performance.now()
    const last = this.lastAt.get(kind)
    if (last !== undefined && now - last < TUNING.ui.noticeDedupeMs) return
    this.lastAt.set(kind, now)
    gameEvents.emit('notice', { kind, message })
  }
}
