import { describe, expect, it } from 'vitest'
import { CHEST_CLOSED, CHEST_COLORS, CHEST_OPEN } from './chestArt'

describe('chest art', () => {
  it.each([CHEST_CLOSED, CHEST_OPEN])('is rectangular and uses known colours', (...rows) => {
    for (const row of rows) {
      expect(row).toHaveLength(30)
      for (const c of row) expect(c === '.' || c in CHEST_COLORS).toBe(true)
    }
  })
})
