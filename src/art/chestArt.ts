/** The treasure chest, as pixel strings (one character per art px). Shared by the game and the results screen. */

export const CHEST_COLORS: Readonly<Record<string, string>> = {
  k: '#161a22',
  t: '#b9814f',
  o: '#8a5d38',
  d: '#6a4428',
  g: '#ffd46b',
  a: '#c8922f',
  y: '#fff3c4',
}

const W = 30

type Grid = string[][]

function rect(grid: Grid, x: number, y: number, w: number, h: number, c: string): void {
  for (let row = y; row < y + h; row++) for (let col = x; col < x + w; col++) grid[row][col] = c
}

const blank = (h: number): Grid => Array.from({ length: h }, () => Array<string>(W).fill('.'))
const toRows = (grid: Grid): readonly string[] => grid.map((row) => row.join(''))

/** Gold straps down both sides. */
function straps(grid: Grid, y: number, h: number): void {
  for (const x of [4, 23]) {
    rect(grid, x, y, 3, h, 'g')
    rect(grid, x + 2, y, 1, h, 'a')
  }
}

/** The box without its lid, 14 rows from `y`. */
function box(grid: Grid, y: number): void {
  rect(grid, 0, y, W, 13, 'k')
  rect(grid, 1, y + 13, W - 2, 1, 'k')
  rect(grid, 1, y + 1, W - 2, 12, 'o')
  rect(grid, 1, y + 6, W - 2, 1, 'd')
  rect(grid, 1, y + 11, W - 2, 2, 'd')
  straps(grid, y + 1, 12)
  rect(grid, 1, y + 1, W - 2, 2, 'g')
  rect(grid, 1, y + 2, W - 2, 1, 'a')
}

function lock(grid: Grid, y: number): void {
  rect(grid, 11, y, 8, 8, 'k')
  rect(grid, 12, y + 1, 6, 6, 'g')
  rect(grid, 17, y + 1, 1, 6, 'a')
  rect(grid, 14, y + 2, 2, 3, 'k')
}

function closed(): readonly string[] {
  const grid = blank(24)
  rect(grid, 3, 0, W - 6, 1, 'k')
  rect(grid, 1, 1, W - 2, 2, 'k')
  rect(grid, 0, 3, W, 8, 'k')
  rect(grid, 3, 1, W - 6, 2, 't')
  rect(grid, 1, 3, W - 2, 7, 'o')
  rect(grid, 1, 3, W - 2, 1, 't')
  rect(grid, 1, 6, W - 2, 1, 'd')
  straps(grid, 1, 9)
  box(grid, 10)
  lock(grid, 8)
  return toRows(grid)
}

/** Taller than the closed one: the lid stands up behind the box. */
function open(): readonly string[] {
  const grid = blank(32)
  rect(grid, 2, 0, W - 4, 1, 'k')
  rect(grid, 1, 1, W - 2, 17, 'k')
  rect(grid, 2, 1, W - 4, 2, 'g')
  rect(grid, 2, 3, W - 4, 7, 'd')
  rect(grid, 2, 10, W - 4, 4, 'a')
  rect(grid, 3, 14, W - 6, 4, 'g')
  rect(grid, 6, 12, W - 12, 6, 'y')
  straps(grid, 3, 7)
  box(grid, 18)
  lock(grid, 20)
  return toRows(grid)
}

export const CHEST_CLOSED = closed()
export const CHEST_OPEN = open()
