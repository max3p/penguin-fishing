import { useSyncExternalStore } from 'react'
import { ART_HEIGHT, ART_WIDTH } from '../game/units'

/** Size and position of the stage, in CSS px. */
export interface StageLayout {
  /** CSS px per art pixel (the `--px` unit every UI size is written in). */
  px: number
  /** True when one art pixel is a whole number of device pixels (the normal case). */
  exact: boolean
  left: number
  top: number
}

/**
 * Fit the ART_WIDTH x ART_HEIGHT pixel grid into the viewport at the largest WHOLE number of device pixels
 * per art pixel, centred on whole device pixels. Whole-number scaling is what keeps every art pixel the
 * same size on screen (otherwise some come out one device pixel wider than others and the art shimmers
 * when it moves). Viewports smaller than the art resolution fall back to a fractional fit.
 */
export function computeStageLayout(viewportW: number, viewportH: number, dpr: number): StageLayout {
  const ratio = dpr > 0 ? dpr : 1
  const fitCss = Math.min(viewportW / ART_WIDTH, viewportH / ART_HEIGHT)
  const devicePerArt = Math.floor(fitCss * ratio)
  const exact = devicePerArt >= 1
  const px = exact ? devicePerArt / ratio : fitCss
  const centre = (viewport: number, size: number) =>
    exact ? Math.floor(((viewport - size) / 2) * ratio) / ratio : (viewport - size) / 2
  return {
    px,
    exact,
    left: centre(viewportW, ART_WIDTH * px),
    top: centre(viewportH, ART_HEIGHT * px),
  }
}

// --- live viewport (resize and zoom both fire `resize`; DPR changes on zoom / moving between screens) ---

let cached: StageLayout | null = null
let cachedKey = ''

function readLayout(): StageLayout {
  const key = `${window.innerWidth}x${window.innerHeight}@${window.devicePixelRatio}`
  if (!cached || key !== cachedKey) {
    cachedKey = key
    cached = computeStageLayout(window.innerWidth, window.innerHeight, window.devicePixelRatio)
  }
  return cached
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener('resize', onChange)
  let media: MediaQueryList | null = null
  const watchDpr = () => {
    media?.removeEventListener('change', onDprChange)
    media = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`)
    media.addEventListener('change', onDprChange)
  }
  const onDprChange = () => {
    watchDpr()
    onChange()
  }
  watchDpr()
  return () => {
    window.removeEventListener('resize', onChange)
    media?.removeEventListener('change', onDprChange)
  }
}

/** The current stage layout; re-renders when the viewport size or device pixel ratio changes. */
export function useStageLayout(): StageLayout {
  return useSyncExternalStore(subscribe, readLayout)
}
