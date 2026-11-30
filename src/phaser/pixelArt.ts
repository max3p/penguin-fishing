/**
 * Pure helpers for building pixel-art textures at load time. They work on plain RGBA buffers (the shape of
 * ImageData), so they run in unit tests without a canvas.
 */

export interface RgbaImage {
  width: number
  height: number
  /** Row-major RGBA, 4 bytes per pixel. */
  data: Uint8ClampedArray
}

export const createImage = (width: number, height: number): RgbaImage => ({
  width,
  height,
  data: new Uint8ClampedArray(width * height * 4),
})

/** Copy a rectangle out of `src` (pixels outside `src` come out transparent). */
export function crop(src: RgbaImage, x: number, y: number, width: number, height: number): RgbaImage {
  const out = createImage(width, height)
  for (let row = 0; row < height; row++) {
    const sy = y + row
    if (sy < 0 || sy >= src.height) continue
    for (let col = 0; col < width; col++) {
      const sx = x + col
      if (sx < 0 || sx >= src.width) continue
      const si = (sy * src.width + sx) * 4
      const di = (row * width + col) * 4
      out.data[di] = src.data[si]
      out.data[di + 1] = src.data[si + 1]
      out.data[di + 2] = src.data[si + 2]
      out.data[di + 3] = src.data[si + 3]
    }
  }
  return out
}

interface Tap {
  index: number
  weight: number
}

/** For each destination pixel along one axis, the source pixels it covers and by how much (sums to 1). */
function areaTaps(srcSize: number, dstSize: number): Tap[][] {
  const scale = srcSize / dstSize
  const taps: Tap[][] = []
  for (let d = 0; d < dstSize; d++) {
    const a = d * scale
    const b = (d + 1) * scale
    const list: Tap[] = []
    for (let s = Math.floor(a); s < Math.ceil(b) && s < srcSize; s++) {
      const weight = (Math.min(b, s + 1) - Math.max(a, s)) / scale
      if (weight > 0) list.push({ index: s, weight })
    }
    taps.push(list)
  }
  return taps
}

/**
 * Shrink with an area (box) filter on premultiplied alpha: every destination pixel is the exact average of
 * the source area it covers. Unlike nearest-neighbour this never drops thin outlines entirely.
 */
export function downscale(src: RgbaImage, width: number, height: number): RgbaImage {
  const out = createImage(width, height)
  const xs = areaTaps(src.width, width)
  const ys = areaTaps(src.height, height)
  for (let dy = 0; dy < height; dy++) {
    for (let dx = 0; dx < width; dx++) {
      let r = 0
      let g = 0
      let b = 0
      let a = 0
      for (const ty of ys[dy]) {
        for (const tx of xs[dx]) {
          const i = (ty.index * src.width + tx.index) * 4
          const w = ty.weight * tx.weight
          const alpha = (src.data[i + 3] / 255) * w
          r += src.data[i] * alpha
          g += src.data[i + 1] * alpha
          b += src.data[i + 2] * alpha
          a += alpha
        }
      }
      const o = (dy * width + dx) * 4
      if (a > 0) {
        out.data[o] = r / a
        out.data[o + 1] = g / a
        out.data[o + 2] = b / a
      }
      out.data[o + 3] = a * 255
    }
  }
  return out
}

/** Make every pixel fully opaque or fully transparent (pixel art has no soft edges). Mutates `img`. */
export function hardenAlpha(img: RgbaImage, threshold = 128): RgbaImage {
  for (let i = 3; i < img.data.length; i += 4) img.data[i] = img.data[i] >= threshold ? 255 : 0
  return img
}

const isOpaque = (img: RgbaImage, x: number, y: number): boolean =>
  x >= 0 && y >= 0 && x < img.width && y < img.height && img.data[(y * img.width + x) * 4 + 3] > 0

/**
 * Darken every opaque pixel that touches transparency (4-neighbourhood) to at most `level` (0..255 per
 * channel), giving the sprite a crisp 1 px outline. Mutates `img`.
 */
export function outlineEdges(img: RgbaImage, level: number): RgbaImage {
  const edges: number[] = []
  for (let y = 0; y < img.height; y++) {
    for (let x = 0; x < img.width; x++) {
      if (!isOpaque(img, x, y)) continue
      if (
        !isOpaque(img, x - 1, y) ||
        !isOpaque(img, x + 1, y) ||
        !isOpaque(img, x, y - 1) ||
        !isOpaque(img, x, y + 1)
      )
        edges.push((y * img.width + x) * 4)
    }
  }
  for (const i of edges) {
    img.data[i] = Math.min(img.data[i], level)
    img.data[i + 1] = Math.min(img.data[i + 1], level)
    img.data[i + 2] = Math.min(img.data[i + 2], level)
  }
  return img
}

/** Copy `src` into `dst` with its top-left corner at (x, y). */
export function blit(src: RgbaImage, dst: RgbaImage, x: number, y: number): void {
  for (let row = 0; row < src.height; row++) {
    const start = row * src.width * 4
    dst.data.set(src.data.subarray(start, start + src.width * 4), ((y + row) * dst.width + x) * 4)
  }
}

/**
 * Brightened greyscale: luminance divided by the given percentile of the opaque pixels' luminance (so the
 * body becomes near-white), then gamma-corrected. Tinting the result shows a species' true colour.
 * Mutates `img`.
 */
export function toBrightGreyscale(img: RgbaImage, whitePercentile: number, gamma: number): RgbaImage {
  const data = img.data
  const luminance = (i: number) => 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]
  const opaque: number[] = []
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 0) opaque.push(luminance(i))
  opaque.sort((a, b) => a - b)
  const white = Math.max(1, opaque[Math.floor((opaque.length - 1) * whitePercentile)] ?? 255)
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue
    const v = Math.round(255 * Math.min(1, luminance(i) / white) ** gamma)
    data[i] = v
    data[i + 1] = v
    data[i + 2] = v
  }
  return img
}

/** 4x4 ordered-dither thresholds in (0, 1). */
const BAYER_4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
].map((row) => row.map((v) => (v + 0.5) / 16))

export const bayerThreshold = (x: number, y: number): number => BAYER_4[y & 3][x & 3]

/**
 * A white disc whose density falls off from the centre, drawn with ordered dithering instead of soft alpha
 * (every pixel is fully on or off), the classic pixel-art way to draw a glow.
 */
export function ditheredGlow(diameter: number, falloffPower = 1.6): RgbaImage {
  const img = createImage(diameter, diameter)
  const r = diameter / 2
  for (let y = 0; y < diameter; y++) {
    for (let x = 0; x < diameter; x++) {
      const d = Math.hypot(x + 0.5 - r, y + 0.5 - r) / r
      const intensity = d >= 1 ? 0 : (1 - d) ** falloffPower
      if (intensity <= bayerThreshold(x, y)) continue
      const i = (y * diameter + x) * 4
      img.data[i] = 255
      img.data[i + 1] = 255
      img.data[i + 2] = 255
      img.data[i + 3] = 255
    }
  }
  return img
}
