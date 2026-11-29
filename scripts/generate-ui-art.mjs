#!/usr/bin/env node
/**
 * Generates the PLACEHOLDER pixel art for the menus into src/assets/ui/.
 *
 *   node scripts/generate-ui-art.mjs
 *
 * Every image is drawn at one image pixel per art pixel (the 400x300 grid the whole game uses), and the
 * CSS scales them up with nearest-neighbour filtering. Replace any PNG with hand-drawn art of the SAME
 * SIZE (and, for 9-slice frames, the same slice width) and the UI picks it up unchanged — see
 * docs/art-spec.md. Re-running this script overwrites the files, so stop using it once real art exists.
 *
 * No dependencies: a tiny PNG encoder on top of node:zlib. Output is deterministic (seeded RNG).
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import zlib from 'node:zlib'

const OUT_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'assets', 'ui')

// ------------------------------------------------------------------ palette (keep in sync with styles.css)
const PALETTE = {
  // Panel planks are pale and low-contrast so charcoal text on them stays readable.
  panelHighlight: '#edcf9f',
  panelLight: '#e1bd86',
  panel: '#d9b37c',
  panelGrain: '#c49a64',
  panelShadow: '#a77c4c',
  woodHighlight: '#dcb07a',
  woodLight: '#c8955f',
  wood: '#b07f4e',
  woodDark: '#8a5d38',
  woodShadow: '#6a4428',
  woodGap: '#3e2615',
  wallHighlight: '#8c5f3a',
  wallLight: '#7a5132',
  wall: '#68442a',
  wallDark: '#553621',
  wallShadow: '#442a18',
  wallGap: '#25150b',
  charcoal: '#231c1a',
  charcoalSoft: '#3d3330',
  nail: '#9aa1a8',
  nailDark: '#4c5258',
  skyTop: '#4f8fbf',
  sky2: '#79b0d4',
  sky3: '#a6cfe3',
  skyHorizon: '#d3ebef',
  ice: '#e9f6fb',
  iceShade: '#b6d4e3',
  iceDeep: '#86aec6',
  sea1: '#2f74a3',
  sea2: '#235c88',
  sea3: '#1a476d',
  sea4: '#12334f',
  foam: '#9fd6ea',
  hutWall: '#7a4a2c',
  hutWallDark: '#5a341d',
  roof: '#f2f8fb',
  window: '#ffd46b',
}

// ------------------------------------------------------------------ tiny image + PNG encoder
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]

class Img {
  constructor(w, h) {
    this.w = w
    this.h = h
    this.data = new Uint8Array(w * h * 4)
  }
  /** Paint a pixel; a partly transparent colour is blended over what is already there ("source over"). */
  set(x, y, color, alpha = 255) {
    x = Math.round(x)
    y = Math.round(y)
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return
    const i = (y * this.w + x) * 4
    const [r, g, b] = hex(color)
    const sa = alpha / 255
    const da = this.data[i + 3] / 255
    const oa = sa + da * (1 - sa)
    if (oa === 0) {
      this.data.set([0, 0, 0, 0], i)
      return
    }
    const mix = (src, dst) => Math.round((src * sa + dst * da * (1 - sa)) / oa)
    this.data.set(
      [mix(r, this.data[i]), mix(g, this.data[i + 1]), mix(b, this.data[i + 2]), Math.round(oa * 255)],
      i,
    )
  }
  /** Make a pixel fully transparent. */
  clear(x, y) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return
    this.data.set([0, 0, 0, 0], (y * this.w + x) * 4)
  }
  rect(x, y, w, h, color, alpha) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, color, alpha)
  }
  /** Set (x mod w, y) so horizontal patterns tile seamlessly. */
  setWrapX(x, y, color, alpha) {
    this.set(((Math.round(x) % this.w) + this.w) % this.w, y, color, alpha)
  }
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
const crc32 = (buf) => {
  let c = 0xffffffff
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
const chunk = (type, data) => {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([len, body, crc])
}
function encodePng(img) {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(img.w, 0)
  ihdr.writeUInt32BE(img.h, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // RGBA
  const raw = Buffer.alloc((img.w * 4 + 1) * img.h)
  for (let y = 0; y < img.h; y++) {
    raw[y * (img.w * 4 + 1)] = 0 // filter: none
    Buffer.from(img.data.buffer, y * img.w * 4, img.w * 4).copy(raw, y * (img.w * 4 + 1) + 1)
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

function save(name, img) {
  mkdirSync(OUT_DIR, { recursive: true })
  writeFileSync(join(OUT_DIR, name), encodePng(img))
  console.log(`  ${name.padEnd(22)} ${img.w}x${img.h}`)
}

// ------------------------------------------------------------------ seeded RNG
function rng(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const randInt = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1))

const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
]
const bayer = (x, y) => (BAYER[y & 3][x & 3] + 0.5) / 16

// ------------------------------------------------------------------ wood planks (tile seamlessly)
/**
 * Horizontal boards, `boardH` px each including a 1 px gap line, with a highlight row, grain streaks,
 * knots and one butt joint per board. Tiles in both directions.
 */
function planks({ w, boards, boardH, seed, c, grainAlpha = 200, streakCount = [3, 5], seamShadow = true }) {
  const r = rng(seed)
  const img = new Img(w, boards * boardH)
  for (let b = 0; b < boards; b++) {
    const top = b * boardH
    const tone = r() < 0.5 ? c.light : c.base // alternate board shades a little
    img.rect(0, top, w, boardH, tone)
    for (let x = 0; x < w; x++) img.set(x, top, c.highlight)
    for (let x = 0; x < w; x++) img.set(x, top + boardH - 1, c.gap)
    if (seamShadow) for (let x = 0; x < w; x++) img.set(x, top + boardH - 2, c.dark, 110) // soft shadow above the gap
    // grain streaks
    const streaks = randInt(r, streakCount[0], streakCount[1])
    for (let s = 0; s < streaks; s++) {
      let y = top + randInt(r, 2, boardH - 3)
      const x0 = randInt(r, 0, w - 1)
      const len = randInt(r, Math.floor(w / 4), Math.floor(w * 0.8))
      for (let i = 0; i < len; i++) {
        if (r() < 0.06) y += r() < 0.5 ? -1 : 1
        y = Math.max(top + 1, Math.min(top + boardH - 3, y))
        if (r() < 0.85) img.setWrapX(x0 + i, y, c.dark, grainAlpha)
      }
    }
    // knot
    if (r() < 0.7) {
      const kx = randInt(r, 0, w - 1)
      const ky = top + randInt(r, 2, boardH - 4)
      img.setWrapX(kx, ky, c.shadow)
      img.setWrapX(kx + 1, ky, c.shadow)
      img.setWrapX(kx - 1, ky, c.dark)
      img.setWrapX(kx + 2, ky, c.dark)
      img.setWrapX(kx, ky + 1, c.dark)
      img.setWrapX(kx + 1, ky + 1, c.dark)
    }
    // butt joint
    const jx = randInt(r, 0, w - 1)
    for (let y = top + 1; y < top + boardH - 1; y++) {
      img.setWrapX(jx, y, c.gap)
      img.setWrapX(jx + 1, y, c.highlight)
    }
  }
  return img
}

// ------------------------------------------------------------------ plank frame (9-slice)
/**
 * A dark wooden rim with an outline and a nail in each corner; the centre is transparent (the panel's
 * plank background shows through). Slice = `rim` px on every side; edge pixels are uniform along the edge
 * so they repeat seamlessly at any length.
 */
function frame({ size, rim, c }) {
  const img = new Img(size, size)
  // depth -> colour, from the outside in
  const layers = [c.gap, c.highlight, c.light, c.base, c.dark, c.shadow]
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = Math.min(x, y, size - 1 - x, size - 1 - y)
      if (d >= rim) continue
      let color = layers[Math.min(d, layers.length - 1)]
      // shade the bottom and right rims a little darker (light from the top-left)
      const bottomRight =
        (y > size - 1 - rim && size - 1 - y === d) || (x > size - 1 - rim && size - 1 - x === d)
      if (bottomRight && d > 0 && d < rim - 1) color = d === 1 ? c.base : c.dark
      img.set(x, y, color)
    }
  }
  // round the outer corners off by one pixel
  for (const [x, y] of [
    [0, 0],
    [size - 1, 0],
    [0, size - 1],
    [size - 1, size - 1],
  ])
    img.clear(x, y)
  // nails
  const n = Math.floor(rim / 2) - 1
  for (const [x, y] of [
    [n, n],
    [size - 2 - n, n],
    [n, size - 2 - n],
    [size - 2 - n, size - 2 - n],
  ]) {
    img.set(x, y, PALETTE.nail)
    img.set(x + 1, y, PALETTE.nailDark)
    img.set(x, y + 1, PALETTE.nailDark)
    img.set(x + 1, y + 1, PALETTE.nailDark)
  }
  return img
}

// ------------------------------------------------------------------ charcoal scribbles
/**
 * Plot a charcoal dot: mostly solid, sometimes a softer grey or skipped, so the stroke looks rubbed on.
 */
function charcoalDot(img, r, x, y, density = 0.92) {
  if (r() > density) return
  if (r() < 0.2) img.set(x, y, PALETTE.charcoalSoft, 220)
  else img.set(x, y, PALETTE.charcoal, 255)
}

/**
 * Wobble offsets for one edge: `corner` px of free wobble at each end and a middle that repeats with
 * period `period` (starts and ends on the baseline, so repeated tiles join without a step).
 */
function edgeWobble(r, length, corner, period) {
  const offs = new Array(length).fill(0)
  let y = r() < 0.5 ? -1 : 0
  for (let i = 0; i < corner; i++) {
    offs[i] = y
    if (r() < 0.3) y = y === 0 ? (r() < 0.5 ? -1 : 1) : 0
  }
  const pattern = []
  let p = 0
  for (let i = 0; i < period; i++) {
    pattern.push(p)
    if (i > 0 && i < period - 2 && r() < 0.35) p = p === 0 ? (r() < 0.5 ? -1 : 1) : 0
    if (i >= period - 2) p = 0
  }
  for (let i = corner; i < length - corner; i++) offs[i] = pattern[(i - corner) % period]
  y = 0
  for (let i = length - corner; i < length; i++) {
    offs[i] = y
    if (r() < 0.3) y = y === 0 ? (r() < 0.5 ? -1 : 1) : 0
  }
  return offs
}

/**
 * A hand-scribbled rectangle for 9-slice use: two loose passes of a charcoal line whose ends overshoot the
 * corners, like a quick sketch. `variant` changes the seed (three variants are cycled to make the lines
 * "boil").
 */
function scribbleBox({ size, slice, variant }) {
  const img = new Img(size, size)
  const period = size - slice * 2
  for (let pass = 0; pass < 2; pass++) {
    const r = rng(1000 + variant * 31 + pass * 7)
    const inset = 3 + pass // second pass sits one pixel further in
    const density = pass === 0 ? 0.95 : 0.55
    const over = (k) => randInt(r, 0, 2) + k // overshoot past the corner
    // top + bottom
    for (const [base, sign] of [
      [inset, 1],
      [size - 1 - inset, -1],
    ]) {
      const wob = edgeWobble(r, size, slice, period)
      const start = inset - over(1)
      const end = size - 1 - inset + over(1)
      for (let x = Math.max(0, start); x <= Math.min(size - 1, end); x++)
        charcoalDot(img, r, x, base + sign * 0 + wob[x], density)
    }
    // left + right
    for (const base of [inset, size - 1 - inset]) {
      const wob = edgeWobble(r, size, slice, period)
      const start = inset - over(1)
      const end = size - 1 - inset + over(1)
      for (let y = Math.max(0, start); y <= Math.min(size - 1, end); y++)
        charcoalDot(img, r, base + wob[y], y, density)
    }
  }
  return img
}

/** A wavy charcoal underline that repeats horizontally. */
function underline({ w, variant }) {
  const img = new Img(w, 4)
  const r = rng(2000 + variant * 13)
  for (let x = 0; x < w; x++) {
    const y = 1 + Math.round(Math.sin(((x + variant * 3) / w) * Math.PI * 2) * 0.7)
    charcoalDot(img, r, x, y, 0.97)
    if (r() < 0.35) charcoalDot(img, r, x, y + 1, 0.9)
  }
  return img
}

/** Diagonal charcoal hatching (for meter fills), 4x4 tile. */
function hatch() {
  const img = new Img(4, 4)
  for (let i = 0; i < 4; i++) img.set(3 - i, i, PALETTE.charcoal, 110)
  return img
}

/** Light specks to clip into charcoal text, so letters look rubbed on rather than printed. */
function grain() {
  const img = new Img(16, 16)
  const r = rng(77)
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) if (r() < 0.12) img.set(x, y, '#5a4a40', randInt(r, 120, 220))
  return img
}

// ------------------------------------------------------------------ village backdrop
function village() {
  const W = 400
  const H = 300
  const HORIZON = 132
  const img = new Img(W, H)
  const r = rng(5)

  // dithered sky: blend between colour bands with a Bayer pattern
  const sky = [PALETTE.skyTop, PALETTE.sky2, PALETTE.sky3, PALETTE.skyHorizon]
  for (let y = 0; y < HORIZON; y++) {
    const t = (y / HORIZON) * (sky.length - 1)
    const i = Math.min(sky.length - 2, Math.floor(t))
    const f = t - i
    for (let x = 0; x < W; x++) img.set(x, y, f > bayer(x, y) ? sky[i + 1] : sky[i])
  }

  // distant ice mountains
  const ridge = (x0, x1, peak, height) => {
    for (let x = x0; x <= x1; x++) {
      const t = (x - peak) / (x < peak ? peak - x0 : x1 - peak)
      const top = Math.round(HORIZON - height * (1 - Math.abs(t)) - (r() < 0.3 ? 1 : 0))
      for (let y = top; y < HORIZON; y++) img.set(x, y, x > peak ? PALETTE.iceShade : PALETTE.ice)
      img.set(x, top, x > peak ? PALETTE.iceDeep : PALETTE.ice)
    }
  }
  ridge(-10, 90, 40, 34)
  ridge(60, 170, 120, 22)
  ridge(230, 330, 290, 40)
  ridge(300, 420, 370, 26)

  // sea bands with dithered transitions
  const sea = [PALETTE.sea1, PALETTE.sea2, PALETTE.sea3, PALETTE.sea4]
  for (let y = HORIZON; y < H; y++) {
    const t = ((y - HORIZON) / (H - HORIZON)) ** 0.8 * (sea.length - 1)
    const i = Math.min(sea.length - 2, Math.floor(t))
    const f = t - i
    for (let x = 0; x < W; x++) img.set(x, y, f > bayer(x, y) ? sea[i + 1] : sea[i])
  }
  // wave glints
  for (let k = 0; k < 140; k++) {
    const y = HORIZON + 2 + Math.floor(r() ** 1.6 * (H - HORIZON - 4))
    const x = randInt(r, 0, W - 1)
    const len = randInt(r, 2, 6)
    for (let i = 0; i < len; i++) img.set(x + i, y, PALETTE.foam, y < HORIZON + 40 ? 255 : 170)
  }

  // ice shelf with a village on it (right) and a floe (left)
  const shelf = (x0, x1, y0, thick) => {
    for (let x = x0; x <= x1; x++) {
      const edge = x === x0 || x === x1 ? 1 : 0
      for (let y = y0 + edge; y < y0 + thick; y++)
        img.set(x, y, y === y0 + edge ? PALETTE.ice : PALETTE.iceShade)
      img.set(x, y0 + thick, PALETTE.iceDeep)
    }
  }
  shelf(282, 400, HORIZON - 1, 7)
  shelf(30, 74, 220, 5)
  shelf(318, 356, 252, 4)

  // huts
  const hut = (x, w, h) => {
    const base = HORIZON - 1
    img.rect(x, base - h, w, h, PALETTE.hutWall)
    img.rect(x + w - 2, base - h, 2, h, PALETTE.hutWallDark)
    for (let i = 0; i <= Math.ceil(w / 2) + 1; i++) {
      img.rect(x - 1 + i, base - h - i, w + 2 - i * 2, 1, PALETTE.roof)
    }
    img.rect(x + 2, base - h + 3, 2, 2, PALETTE.window)
    img.rect(x + Math.floor(w / 2), base - 4, 2, 4, PALETTE.hutWallDark)
  }
  hut(300, 12, 8)
  hut(318, 16, 10)
  hut(342, 12, 7)
  // pier
  img.rect(356, HORIZON + 2, 34, 2, PALETTE.hutWall)
  for (const px of [358, 368, 378, 388]) img.rect(px, HORIZON + 4, 1, 5, PALETTE.hutWallDark)

  return img
}

// ------------------------------------------------------------------ write everything
const PANEL = {
  highlight: PALETTE.panelHighlight,
  light: PALETTE.panelLight,
  base: PALETTE.panel,
  dark: PALETTE.panelGrain,
  shadow: PALETTE.panelShadow,
  gap: PALETTE.panelGrain,
}
const RIM = {
  highlight: PALETTE.woodHighlight,
  light: PALETTE.wood,
  base: PALETTE.woodDark,
  dark: PALETTE.woodShadow,
  shadow: PALETTE.woodGap,
  gap: PALETTE.woodGap,
}
const WALL = {
  highlight: PALETTE.wallHighlight,
  light: PALETTE.wallLight,
  base: PALETTE.wall,
  dark: PALETTE.wallDark,
  shadow: PALETTE.wallShadow,
  gap: PALETTE.wallGap,
}

console.log(`Writing placeholder UI art to ${OUT_DIR}`)
// Panels: wide, calm boards (text sits on these, so the grain stays faint and the seams soft).
save(
  'planks.png',
  planks({
    w: 128,
    boards: 2,
    boardH: 20,
    seed: 11,
    c: PANEL,
    grainAlpha: 90,
    streakCount: [2, 4],
    seamShadow: false,
  }),
)
save('wall.png', planks({ w: 128, boards: 4, boardH: 12, seed: 23, c: WALL }))
save('frame.png', frame({ size: 24, rim: 6, c: RIM }))
for (let v = 0; v < 3; v++) save(`scribble-${v}.png`, scribbleBox({ size: 32, slice: 10, variant: v }))
for (let v = 0; v < 3; v++) save(`underline-${v}.png`, underline({ w: 24, variant: v }))
save('hatch.png', hatch())
save('grain.png', grain())
save('village.png', village())
