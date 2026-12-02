import { gameEvents, type NoticeKind } from '../../game/bridge'
import { TUNING } from '../../game/config/tuning'

/**
 * Emits `notice` events, dropping repeats of the same kind within TUNING.ui.noticeDedupeMs. Loot is never
 * dropped: each notice is a different find.
 */
export class NoticeThrottle {
  private readonly lastAt = new Map<NoticeKind, number>()

  emit(kind: NoticeKind, message: string): void {
    if (kind !== 'loot' && this.repeats(kind)) return
    gameEvents.emit('notice', { kind, message })
  }

  private repeats(kind: NoticeKind): boolean {
    const now = performance.now()
    const last = this.lastAt.get(kind)
    if (last !== undefined && now - last < TUNING.ui.noticeDedupeMs) return true
    this.lastAt.set(kind, now)
    return false
  }
}
