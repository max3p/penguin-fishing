/**
 * Pixel-art icons on a 9x9 grid ('#' = filled, drawn in currentColor). Each renders as an SVG of 1x1
 * squares with crisp edges, sized to 9 art pixels by CSS, so it lands exactly on the UI's pixel grid.
 * Always aria-hidden: pair them with text.
 */

type Bitmap = readonly string[]

/** One SVG path made of horizontal runs of '#' (far fewer nodes than one rect per pixel). */
function bitmapPath(rows: Bitmap): string {
  let d = ''
  rows.forEach((row, y) => {
    let x = 0
    while (x < row.length) {
      if (row[x] !== '#') {
        x++
        continue
      }
      const start = x
      while (row[x] === '#') x++
      d += `M${start} ${y}h${x - start}v1h${start - x}z`
    }
  })
  return d
}

function makeIcon(rows: Bitmap) {
  const d = bitmapPath(rows)
  const size = rows.length
  const Icon = () => (
    <svg
      className="icon"
      viewBox={`0 0 ${size} ${size}`}
      shapeRendering="crispEdges"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      <path d={d} />
    </svg>
  )
  return Icon
}

export const IconCoin = makeIcon([
  '..#####..',
  '.#.....#.',
  '#..###..#',
  '#.#...#.#',
  '#.#...#.#',
  '#.#...#.#',
  '#..###..#',
  '.#.....#.',
  '..#####..',
])

export const IconFish = makeIcon([
  '.........',
  '....###..',
  '#..#####.',
  '##.###.##',
  '.########',
  '##.######',
  '#..#####.',
  '....###..',
  '.........',
])

export const IconBoat = makeIcon([
  '....#....',
  '....##...',
  '....###..',
  '....####.',
  '....#....',
  '#########',
  '.#######.',
  '..#####..',
  '.........',
])

export const IconBag = makeIcon([
  '...###...',
  '..#...#..',
  '..#...#..',
  '.#######.',
  '.#######.',
  '.###.###.',
  '.#######.',
  '.#######.',
  '..#####..',
])

export const IconMuseum = makeIcon([
  '....#....',
  '..#####..',
  '.#######.',
  '.........',
  '.#.#.#.#.',
  '.#.#.#.#.',
  '.#.#.#.#.',
  '.........',
  '#########',
])

export const IconWrench = makeIcon([
  '.#####...',
  '########.',
  '.#####...',
  '...#.....',
  '...#.....',
  '...#.....',
  '...#.....',
  '...#.....',
  '..###....',
])

export const IconBack = makeIcon([
  '.........',
  '...#.....',
  '..##.....',
  '.#######.',
  '########.',
  '.#######.',
  '..##.....',
  '...#.....',
  '.........',
])

export const IconLock = makeIcon([
  '...###...',
  '..#...#..',
  '..#...#..',
  '.#######.',
  '.###.###.',
  '.###.###.',
  '.#######.',
  '.#######.',
  '.........',
])

export const IconCheck = makeIcon([
  '.........',
  '........#',
  '.......##',
  '#.....##.',
  '##...##..',
  '.##.##...',
  '..###....',
  '...#.....',
  '.........',
])

export const IconHome = makeIcon([
  '....#....',
  '...###...',
  '..#####..',
  '.#######.',
  '#########',
  '.#.....#.',
  '.#.###.#.',
  '.#.#.#.#.',
  '.###.###.',
])

export const IconQuest = makeIcon([
  '...###...',
  '...###...',
  '...###...',
  '...###...',
  '....#....',
  '....#....',
  '.........',
  '...###...',
  '...###...',
])

export const IconHat = makeIcon([
  '.........',
  '...###...',
  '..#####..',
  '..#####..',
  '..#####..',
  '.........',
  '#########',
  '.#######.',
  '.........',
])
