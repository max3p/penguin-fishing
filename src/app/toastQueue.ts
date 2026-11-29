/** Pure list logic for the fishing toasts (kept out of the component so it can be unit-tested). */

export interface Toast {
  id: number
  /** Toasts with the same key are collapsed into one. */
  key: string
  text: string
  /** CSS colour of the species swatch, if any. */
  swatch?: string
  /** How many identical events this toast represents. */
  count: number
  /** When the toast was last (re)shown, ms. */
  shownAt: number
  durationMs: number
}

export type NewToast = Omit<Toast, 'count' | 'shownAt'>

export interface ToastQueueOptions {
  max: number
  dedupeMs: number
}

/**
 * Add a toast, newest first. An identical toast (same key) shown within `dedupeMs` is refreshed and
 * moved to the front instead of being duplicated; an older identical one is replaced.
 */
export function addToast(
  list: readonly Toast[],
  incoming: NewToast,
  now: number,
  { max, dedupeMs }: ToastQueueOptions,
): Toast[] {
  const existing = list.find((t) => t.key === incoming.key)
  const rest = list.filter((t) => t.key !== incoming.key)
  const next: Toast =
    existing && now - existing.shownAt < dedupeMs
      ? { ...existing, count: existing.count + 1, shownAt: now, durationMs: incoming.durationMs }
      : { ...incoming, count: 1, shownAt: now }
  return [next, ...rest].slice(0, max)
}

/** Drop expired toasts. Returns the same array if nothing expired. */
export function pruneToasts(list: Toast[], now: number): Toast[] {
  const kept = list.filter((t) => t.shownAt + t.durationMs > now)
  return kept.length === list.length ? list : kept
}

/** Time until the next toast expires, or undefined if the list is empty. */
export function msUntilNextExpiry(list: readonly Toast[], now: number): number | undefined {
  if (list.length === 0) return undefined
  return Math.max(0, Math.min(...list.map((t) => t.shownAt + t.durationMs)) - now)
}
