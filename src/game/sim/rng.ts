/**
 * Seeded randomness for the simulation. Nothing under src/game/sim may use Math.random — every random
 * decision flows from an Rng created here so areas, fish and terrain are reproducible from their seeds.
 */
export type Rng = () => number

/** Deterministic PRNG returning floats in [0, 1). */
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** murmur3 finaliser: avalanche all 32 bits. */
function fmix32(h: number): number {
  h ^= h >>> 16
  h = Math.imul(h, 0x85ebca6b)
  h ^= h >>> 13
  h = Math.imul(h, 0xc2b2ae35)
  h ^= h >>> 16
  return h >>> 0
}

const rotl32 = (x: number, r: number): number => (x << r) | (x >>> (32 - r))

/** Integer part of `n` as a 32-bit int; non-finite values map to fixed sentinels. */
function toInt32(n: number): number {
  if (Number.isNaN(n)) return 0x7fc00000 | 0
  if (n === Infinity) return 0x7f800000 | 0
  if (n === -Infinity) return 0xff800000 | 0
  // Fold the high bits of large integers in, so e.g. 2^32 and 0 hash differently.
  const t = Math.trunc(n)
  const lo = t | 0
  const hi = Math.floor(t / 4294967296) | 0
  return lo ^ Math.imul(hi, 0x9e3779b1)
}

/** Combine integers into a well-mixed 32-bit seed (murmur3-style block mixing + fmix). */
export function hashSeed(...parts: number[]): number {
  let h = 0x9e3779b9 ^ parts.length
  for (const part of parts) {
    let k = toInt32(part)
    k = Math.imul(k, 0xcc9e2d51)
    k = rotl32(k, 15)
    k = Math.imul(k, 0x1b873593)
    h ^= k
    h = rotl32(h, 13)
    h = (Math.imul(h, 5) + 0xe6546b64) | 0
  }
  h ^= parts.length * 4
  return fmix32(h)
}

/** Uniform float in [min, max). */
export function randRange(rng: Rng, min: number, max: number): number {
  return min + (max - min) * rng()
}

/** Weighted pick; returns undefined for an empty list or all-zero weights. */
export function pickWeighted<T>(rng: Rng, items: readonly T[], weight: (item: T) => number): T | undefined {
  let total = 0
  for (const item of items) total += Math.max(0, weight(item))
  if (!(total > 0)) return undefined
  let r = rng() * total
  let last: T | undefined
  for (const item of items) {
    const w = Math.max(0, weight(item))
    if (w <= 0) continue
    last = item
    if (r < w) return item
    r -= w
  }
  // Floating-point slack: fall back to the last item with a positive weight.
  return last
}
