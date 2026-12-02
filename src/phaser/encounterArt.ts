import type { EncounterKind } from '../game/config/areas'

/** Pixel drawings (one character per art px) for hazards and chests; generated into textures on first use. */
type SpriteKind = Exclude<EncounterKind, 'current'>

export const ENCOUNTER_COLORS: Readonly<Record<string, string>> = {
  k: '#161a22',
  p: '#e58bd0',
  l: '#f9c6ea',
  i: '#cfeaf7',
  w: '#ffffff',
  b: '#8fbfdc',
  o: '#8a5d38',
  d: '#6a4428',
  g: '#ffd46b',
}

const ice = (): string[] => {
  const top = ['......kkkkkkkkkkkkk.......', '....kkwwwwwwwiiiiiikkk....', '..kkwwwwwwiiiiiiiiiiiikk..']
  const middle = Array.from({ length: 10 }, (_, i) =>
    i % 4 === 1 ? 'kwwwwiiiiwwiiiiiiiiiiibbbk' : 'kwwwiiiiiiiiiiwiiiiiibbbbk',
  )
  return [
    ...top,
    ...middle,
    '.kiiiiiiiiiiiiiibbbbbbbbk.',
    '..kkiiiiiiiibbbbbbbbbbkk..',
    '....kkkbbbbbbbbbbbbkkk....',
    '.......kkkkkkkkkkkk.......',
  ]
}

export const ENCOUNTER_ART: Readonly<Record<SpriteKind, readonly string[]>> = {
  jellyfish: [
    '....kkkkk....',
    '..kkllllpkk..',
    '.klllllpppppk',
    '.kllllppppppk',
    'kllllpppppppk',
    'kllpppppppppk',
    'kpkppkppkppkk',
    '.k.kk.kk.kk..',
    '.p..p..p..p..',
    '..p.p..p.p...',
    '.p..p.p..p...',
    '.p.p..p...p..',
    '..p.p..p..p..',
    '..p..p.p.p...',
    '.p..p...p....',
    '....p...p....',
  ],
  ice: ice(),
  chest: [
    '..kkkkkkkkkkk..',
    '.koooooooooook.',
    'koooooooooooook',
    'koooookkkoooook',
    'kggggkgggkggggk',
    'kkkkkkgggkkkkkk',
    'kddddkkkkkddddk',
    'kdddddddddddddk',
    'kdddddddddddddk',
    'kgggggggggggggk',
    'kdddddddddddddk',
    '.kkkkkkkkkkkkk.',
  ],
}
