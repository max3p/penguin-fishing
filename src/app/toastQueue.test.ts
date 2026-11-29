import { describe, expect, it } from 'vitest'
import { addToast, msUntilNextExpiry, pruneToasts, type NewToast } from './toastQueue'

const opts = { max: 3, dedupeMs: 2000 }
const toast = (id: number, key = `k${id}`): NewToast => ({ id, key, text: key, durationMs: 3000 })

describe('toastQueue', () => {
  it('keeps the newest first and caps the list', () => {
    let list = addToast([], toast(1), 0, opts)
    list = addToast(list, toast(2), 10, opts)
    list = addToast(list, toast(3), 20, opts)
    list = addToast(list, toast(4), 30, opts)
    expect(list.map((t) => t.id)).toEqual([4, 3, 2])
  })

  it('collapses identical toasts within the dedupe window', () => {
    let list = addToast([], toast(1, 'full'), 0, opts)
    list = addToast(list, toast(2), 100, opts)
    list = addToast(list, toast(3, 'full'), 1500, opts)
    expect(list.map((t) => [t.id, t.count])).toEqual([
      [1, 2],
      [2, 1],
    ])
    expect(list[0].shownAt).toBe(1500)
  })

  it('replaces an identical toast seen outside the window', () => {
    let list = addToast([], toast(1, 'full'), 0, opts)
    list = addToast(list, toast(2, 'full'), 2500, opts)
    expect(list.map((t) => [t.id, t.count])).toEqual([[2, 1]])
  })

  it('prunes expired toasts and reports the next expiry', () => {
    const list = addToast(addToast([], toast(1), 0, opts), toast(2), 1000, opts)
    expect(msUntilNextExpiry(list, 500)).toBe(2500)
    expect(pruneToasts(list, 3000).map((t) => t.id)).toEqual([2])
    expect(pruneToasts(list, 100)).toBe(list)
    expect(msUntilNextExpiry([], 0)).toBeUndefined()
  })
})
