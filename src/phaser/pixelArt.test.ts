import { describe, expect, it } from 'vitest'
import { FISH_ART, fishArtHeight, fishArtLength, hookVariantIndex, HOOK_ART } from './assets'
import { SPECIES } from '../game/config/species'
import { ART_PX } from '../game/units'
import {
  blit,
  createImage,
  crop,
  ditheredGlow,
  downscale,
  hardenAlpha,
  outlineEdges,
  toBrightGreyscale,
  type RgbaImage,
} from './pixelArt'

const fill = (img: RgbaImage, rgba: [number, number, number, number]) => {
  for (let i = 0; i < img.data.length; i += 4) img.data.set(rgba, i)
  return img
}
const px = (img: RgbaImage, x: number, y: number) => [
  ...img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 4),
]

describe('downscale', () => {
  it('averages the covered area exactly', () => {
    const img = createImage(2, 1)
    img.data.set([0, 0, 0, 255, 200, 100, 50, 255])
    expect(px(downscale(img, 1, 1), 0, 0)).toEqual([100, 50, 25, 255])
  })

  it('ignores the colour of transparent pixels (premultiplied)', () => {
    const img = createImage(2, 1)
    img.data.set([255, 255, 255, 0, 10, 20, 30, 255])
    expect(px(downscale(img, 1, 1), 0, 0)).toEqual([10, 20, 30, 128])
  })

  it('handles non-integer ratios', () => {
    const img = fill(createImage(7, 5), [40, 80, 120, 255])
    const out = downscale(img, 3, 2)
    expect(out.width).toBe(3)
    expect(out.height).toBe(2)
    for (let y = 0; y < 2; y++) for (let x = 0; x < 3; x++) expect(px(out, x, y)).toEqual([40, 80, 120, 255])
  })
})

describe('hardenAlpha + outlineEdges', () => {
  it('snaps alpha to 0/255 and darkens only the edge of the shape', () => {
    const img = fill(createImage(4, 4), [200, 200, 200, 200])
    img.data[3] = 50 // top-left pixel becomes transparent
    hardenAlpha(img, 128)
    expect(px(img, 0, 0)[3]).toBe(0)
    expect(px(img, 1, 1)[3]).toBe(255)
    outlineEdges(img, 60)
    expect(px(img, 1, 0)).toEqual([60, 60, 60, 255]) // touches the transparent pixel and the border
    expect(px(img, 1, 1)).toEqual([200, 200, 200, 255]) // interior
  })
})

describe('crop + blit', () => {
  it('round-trips a region and pads outside the source with transparency', () => {
    const img = fill(createImage(3, 3), [1, 2, 3, 255])
    const part = crop(img, 2, 2, 2, 2)
    expect(px(part, 0, 0)).toEqual([1, 2, 3, 255])
    expect(px(part, 1, 1)).toEqual([0, 0, 0, 0])
    const dst = createImage(4, 4)
    blit(part, dst, 1, 1)
    expect(px(dst, 1, 1)).toEqual([1, 2, 3, 255])
    expect(px(dst, 0, 0)).toEqual([0, 0, 0, 0])
  })
})

describe('toBrightGreyscale', () => {
  it('produces grey pixels and leaves transparent ones alone', () => {
    const img = createImage(2, 1)
    img.data.set([120, 60, 30, 255, 9, 9, 9, 0])
    toBrightGreyscale(img, 0.9, 0.75)
    const [r, g, b] = px(img, 0, 0)
    expect(r).toBe(g)
    expect(g).toBe(b)
    expect(r).toBe(255) // the only opaque pixel is the white point
    expect(px(img, 1, 0)).toEqual([9, 9, 9, 0])
  })
})

describe('ditheredGlow', () => {
  it('is fully on/off, symmetric, denser in the middle and empty at the corners', () => {
    const d = 16
    const glow = ditheredGlow(d)
    let centre = 0
    let ring = 0
    for (let y = 0; y < d; y++) {
      for (let x = 0; x < d; x++) {
        const a = px(glow, x, y)[3]
        expect(a === 0 || a === 255).toBe(true)
        const r = Math.hypot(x + 0.5 - d / 2, y + 0.5 - d / 2)
        if (r < 3) centre += a / 255
        else if (r > 5 && r < 8) ring += a / 255
      }
    }
    expect(px(glow, 0, 0)[3]).toBe(0)
    expect(centre / (Math.PI * 9)).toBeGreaterThan(ring / (Math.PI * (64 - 25)))
  })
})

describe('fish art sizes', () => {
  it('covers every length any species can roll, one texture px per art px', () => {
    for (const sp of Object.values(SPECIES)) {
      expect(fishArtLength(sp.minLengthPx)).toBe(Math.round(sp.minLengthPx / ART_PX))
      expect(fishArtLength(sp.maxLengthPx)).toBe(Math.round(sp.maxLengthPx / ART_PX))
    }
    expect(fishArtLength(0)).toBe(FISH_ART.minLength)
    expect(fishArtLength(1e6)).toBe(FISH_ART.maxLength)
    expect(fishArtHeight(FISH_ART.minLength)).toBeGreaterThanOrEqual(3)
  })
})

describe('hook variants', () => {
  it('picks the large drawing only for big hooks', () => {
    expect(hookVariantIndex(10)).toBe(0)
    expect(hookVariantIndex(26)).toBe(HOOK_ART.variants.length - 1)
  })
})
