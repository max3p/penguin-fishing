/**
 * Dresses the boat sheet (four 128x128 frames, 2x2): repaints the hull planks and draws a hat on Max's head.
 * Pure pixel work on RGBA bytes, shared by the fishing scene and the wardrobe preview.
 */
import type { CosmeticId, Look } from '../game/config/cosmetics'

const FRAME = 128
const COLUMNS = 2

/** Centre x and first row of Max's head in each frame (measured from the sheet). */
const HEAD_TOP = [
  { x: 65, y: 34 },
  { x: 61, y: 33 },
  { x: 65, y: 34 },
  { x: 65, y: 33 },
] as const

/** Hull plank browns of the source art, darkest first, and the rows of a frame the hull occupies. */
const PLANKS = ['50,32,11', '65,41,12', '80,51,15', '134,88,32'] as const
const HULL_ROWS = { from: 57, to: 103 } as const
/** Rows of the hat that sit over the head (the rest rises above it). */
const HAT_OVERLAP = 5

type Rgb = readonly [number, number, number]

/** Four shades per paint, matching PLANKS. */
const PAINTS: Partial<Record<CosmeticId, readonly Rgb[]>> = {
  red: [
    [84, 20, 22],
    [122, 29, 30],
    [150, 38, 36],
    [204, 78, 62],
  ],
  blue: [
    [20, 42, 84],
    [28, 60, 116],
    [36, 78, 144],
    [86, 140, 204],
  ],
  coral: [
    [120, 50, 48],
    [176, 80, 72],
    [208, 104, 90],
    [244, 164, 138],
  ],
  silver: [
    [74, 80, 104],
    [112, 120, 148],
    [146, 156, 184],
    [214, 222, 240],
  ],
}

const INK: Readonly<Record<string, Rgb>> = {
  k: [0, 0, 0],
  r: [196, 60, 52],
  w: [240, 240, 236],
  n: [32, 46, 84],
  g: [252, 188, 15],
  o: [213, 160, 20],
  y: [236, 200, 60],
  p: [150, 86, 170],
  l: [206, 150, 220],
}

const HATS: Partial<Record<CosmeticId, readonly string[]>> = {
  beanie: [
    '.........kkk.........',
    '........kwwwk........',
    '........kwwwk........',
    '......kkkkkkkkk......',
    '....kkrrrrrrrrrkk....',
    '...krrrrrrrrrrrrrk...',
    '..krrrrrrrrrrrrrrrk..',
    '.kkkkkkkkkkkkkkkkkkk.',
    '.kwwwwwwwwwwwwwwwwwk.',
    '.kkkkkkkkkkkkkkkkkkk.',
  ],
  captain: [
    '....kkkkkkkkkkkkk....',
    '..kkwwwwwwwwwwwwwkk..',
    '.kwwwwwwwwgwwwwwwwwk.',
    '.kwwwwwwwgggwwwwwwwk.',
    '..kkwwwwwwgwwwwwwkk..',
    '...knnnnnnnnnnnnnk...',
    '...knnnnnnnnnnnnnkkk.',
    '....kkkkkkkkkkkkkkkkk',
  ],
  crown: [
    '...k.....kkk.....k...',
    '..kgk....kgk....kgk..',
    '..kggk..kgggk..kggk..',
    '..kgggkkgggggkkgggk..',
    '..kgggggggggggggggk..',
    '..kggrgggggrgggggok..',
    '..kooooooooooooooook.',
    '..kkkkkkkkkkkkkkkkk..',
  ],
  souwester: [
    '......kkkkkkkkk......',
    '....kkyyyyyyyyykk....',
    '...kyyyyyyyyyyyyyk...',
    '...kyyyyyyyyyyyyyk...',
    '...kooooooooooooook..',
    '.kkyyyyyyyyyyyyyyykk.',
    'kyyyyyyyyyyyyyyyyyyyk',
    'kkkkkkkkkkkkkkkkkkkkk',
  ],
  kraken_cap: [
    '.......kkkkkkk.......',
    '.....kkpppppppkk.....',
    '....kplplplplplpk....',
    '...kpplplplplplppk...',
    '...kpwkppppppwkppk...',
    '...kppppppppppppppk..',
    '..kppkppkppkppkppkk..',
    '..kpk.kpk.kpk.kpk....',
    '..kk..kk..kk..kk.....',
  ],
}

/** Returns a dressed copy of the sheet's RGBA bytes (`width` px wide). */
export function dressBoatSheet(src: Uint8ClampedArray, width: number, look: Look): Uint8ClampedArray {
  const out = new Uint8ClampedArray(src)
  const paint = look.paint ? PAINTS[look.paint] : undefined
  if (paint) {
    for (let i = 0; i < out.length; i += 4) {
      const row = Math.floor(i / 4 / width) % FRAME
      if (out[i + 3] === 0 || row < HULL_ROWS.from || row > HULL_ROWS.to) continue
      const shade = (PLANKS as readonly string[]).indexOf(`${out[i]},${out[i + 1]},${out[i + 2]}`)
      if (shade >= 0) out.set(paint[shade], i)
    }
  }
  const hat = look.hat ? HATS[look.hat] : undefined
  if (hat) {
    HEAD_TOP.forEach((head, f) => {
      const left = (f % COLUMNS) * FRAME + head.x - Math.floor(hat[0].length / 2)
      const top = Math.floor(f / COLUMNS) * FRAME + head.y + HAT_OVERLAP - hat.length
      hat.forEach((line, y) => {
        for (let x = 0; x < line.length; x++) {
          const ink = INK[line[x]]
          if (ink) out.set([...ink, 255], ((top + y) * width + left + x) * 4)
        }
      })
    })
  }
  return out
}
