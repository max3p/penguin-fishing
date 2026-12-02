import { useEffect, useRef, useState } from 'react'
import { gameEvents } from '../../game/bridge'
import { RARITY_LABEL, SPECIES } from '../../game/config/species'
import { TUNING } from '../../game/config/tuning'
import { formatGold, formatKg, toCssColor, withArticle } from '../format'
import { addToast, msUntilNextExpiry, pruneToasts, type NewToast, type Toast } from '../toastQueue'

const QUEUE = { max: 3, dedupeMs: TUNING.ui.noticeDedupeMs }

/** Catch and notice toasts during a trip: newest first, at most three, auto-hiding. */
export function FishingToasts() {
  const [toasts, setToasts] = useState<Toast[]>([])
  const nextId = useRef(1)

  useEffect(() => {
    const push = (toast: Omit<NewToast, 'id'>) =>
      setToasts((list) => addToast(list, { ...toast, id: nextId.current++ }, Date.now(), QUEUE))

    const offFish = gameEvents.on('fishCaught', (fish) => {
      const species = SPECIES[fish.species]
      push({
        key: `fish:${fish.id}`,
        text: `Caught ${withArticle(species.name)} (${RARITY_LABEL[species.rarity]}) — ${formatKg(fish.weightKg)} · ${formatGold(fish.value)}`,
        swatch: toCssColor(species.color),
        durationMs: TUNING.ui.fishCaughtToastMs,
      })
    })
    const offNotice = gameEvents.on('notice', (notice) => {
      push({
        key: `notice:${notice.kind}:${notice.message}`,
        text: notice.message,
        durationMs: TUNING.ui.noticeToastMs,
      })
    })
    return () => {
      offFish()
      offNotice()
    }
  }, [])

  // One timer for the toast that expires next.
  useEffect(() => {
    const wait = msUntilNextExpiry(toasts, Date.now())
    if (wait === undefined) return
    const timer = window.setTimeout(() => setToasts((list) => pruneToasts(list, Date.now())), wait + 16)
    return () => window.clearTimeout(timer)
  }, [toasts])

  return (
    <ol className="toast-stack" role="status" aria-live="polite">
      {toasts.map((t) => (
        <li key={t.id} className={`toast plank${t.swatch ? '' : ' toast--notice'}`}>
          {t.swatch && <span className="swatch" style={{ backgroundColor: t.swatch }} />}
          <span>{t.text}</span>
          {t.count > 1 && <span className="toast__count">×{t.count}</span>}
        </li>
      ))}
    </ol>
  )
}
