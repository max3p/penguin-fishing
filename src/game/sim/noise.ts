/**
 * Seeded 1D value noise.
 *
 * Output range: every function here returns values in [0, 1].
 * Lattice values are a pure hash of (seed, integer coordinate), so sampling is stateless and
 * deterministic for any x (negative included). Interpolation uses the quintic fade
 * 6t^5 - 15t^4 + 10t^3, which is C2-continuous — no visible creases at lattice points.
 */
import { hashSeed } from './rng'

/** Quintic smootherstep fade on t in [0, 1]. */
export const fade = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10)

/** Hashed lattice value in [0, 1] at integer coordinate i. */
export function latticeValue(seed: number, i: number): number {
  return hashSeed(seed, i) / 4294967295
}

/** Smooth value noise in [0, 1]. One lattice cell per unit of x. */
export function valueNoise1D(seed: number, x: number): number {
  const i = Math.floor(x)
  const t = fade(x - i)
  const a = latticeValue(seed, i)
  const b = latticeValue(seed, i + 1)
  return a + (b - a) * t
}

export interface FbmOptions {
  /** Number of octaves (>= 1). Default 4. */
  octaves?: number
  /** Frequency multiplier per octave. Default 2. */
  lacunarity?: number
  /** Amplitude multiplier per octave. Default 0.5. */
  gain?: number
}

/**
 * Fractal Brownian motion: a sum of value-noise octaves, each with its own derived seed, normalised by
 * the total amplitude so the result stays in [0, 1].
 */
export function fbm1D(seed: number, x: number, options: FbmOptions = {}): number {
  const octaves = Math.max(1, Math.floor(options.octaves ?? 4))
  const lacunarity = options.lacunarity ?? 2
  const gain = options.gain ?? 0.5
  let sum = 0
  let norm = 0
  let amplitude = 1
  let frequency = 1
  for (let o = 0; o < octaves; o++) {
    sum += amplitude * valueNoise1D(hashSeed(seed, o), x * frequency)
    norm += amplitude
    amplitude *= gain
    frequency *= lacunarity
  }
  return norm > 0 ? sum / norm : 0
}
