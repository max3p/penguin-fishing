import type { CSSProperties } from 'react'

interface PixelArtProps {
  /** One character per art px; characters missing from `colors` are transparent. */
  rows: readonly string[]
  colors: Readonly<Record<string, string>>
}

/** A pixel-string drawing at one art px per pixel. Decorative: pair it with text. */
export function PixelArt({ rows, colors }: PixelArtProps) {
  const width = rows[0].length
  const style = {
    width: `calc(${width} * var(--px))`,
    height: `calc(${rows.length} * var(--px))`,
  } as CSSProperties
  return (
    <svg
      style={style}
      viewBox={`0 0 ${width} ${rows.length}`}
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
    >
      {Object.entries(colors).map(([char, color]) => (
        <path key={char} fill={color} d={runsOf(rows, char)} />
      ))}
    </svg>
  )
}

/** One path covering every horizontal run of `char`. */
function runsOf(rows: readonly string[], char: string): string {
  let d = ''
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] !== char) continue
      const start = x
      while (row[x + 1] === char) x++
      d += `M${start} ${y}h${x + 1 - start}v1h${start - x - 1}z`
    }
  })
  return d
}
