import { describe, expect, it } from 'vitest'
import { COSMETIC_IDS, COSMETICS, PLAIN_LOOK } from '../game/config/cosmetics'
import { dressBoatSheet } from './boatArt'

const W = 256
const sheet = () => {
  const data = new Uint8ClampedArray(W * W * 4)
  data.set([65, 41, 12, 255], (80 * W + 40) * 4) // hull plank
  data.set([65, 41, 12, 255], (50 * W + 40) * 4) // same brown above the hull (the rod)
  return data
}

describe('dressBoatSheet', () => {
  it('leaves a plain look untouched and never mutates the source', () => {
    const src = sheet()
    expect(dressBoatSheet(src, W, PLAIN_LOOK)).toEqual(sheet())
    dressBoatSheet(src, W, { hat: 'crown', paint: 'red' })
    expect(src).toEqual(sheet())
  })

  it('paints hull planks only', () => {
    const out = dressBoatSheet(sheet(), W, { hat: null, paint: 'blue' })
    expect([...out.slice((80 * W + 40) * 4, (80 * W + 40) * 4 + 3)]).not.toEqual([65, 41, 12])
    expect([...out.slice((50 * W + 40) * 4, (50 * W + 40) * 4 + 3)]).toEqual([65, 41, 12])
  })

  it.each(COSMETIC_IDS)('%s changes every frame it should', (id) => {
    const look = { ...PLAIN_LOOK, [COSMETICS[id].kind]: id }
    const out = dressBoatSheet(sheet(), W, look)
    expect(out).not.toEqual(sheet())
    if (COSMETICS[id].kind !== 'hat') return
    for (const [fx, fy] of [
      [0, 0],
      [128, 0],
      [0, 128],
      [128, 128],
    ]) {
      let drawn = 0
      for (let y = 0; y < 45; y++)
        for (let x = 45; x < 85; x++) if (out[((fy + y) * W + fx + x) * 4 + 3]) drawn++
      expect(drawn).toBeGreaterThan(50)
    }
  })
})
