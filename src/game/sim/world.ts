import { TUNING } from '../config/tuning'
import { toPx, WATER_LEVEL_Y, WORLD_WIDTH } from '../units'
import type { AreaDef } from '../config/areas'
import { valueNoise1D } from './noise'
import { hashSeed } from './rng'
import type { CreateWorld, Walls, WorldModel } from './types'

/** Narrowest open-water passage the generator allows, px. */
export const MIN_PASSAGE_PX = 240

/**
 * Shape of the detail octaves. These are properties of the noise algorithm, not balance knobs
 * (the per-area knobs are terrain.wavelengthM and terrain.roughness).
 */
const DETAIL_OCTAVES = 2
/** Each detail octave is this many times finer than the previous one. */
const DETAIL_LACUNARITY = 2
/** Relative amplitude of successive detail octaves (multiplied by roughness). */
const DETAIL_GAIN = 0.3

const SIDE_LEFT = 0x4c454654 // 'LEFT'
const SIDE_RIGHT = 0x52474854 // 'RGHT'

const smoothstep = (edge0: number, edge1: number, x: number): number => {
  if (edge1 <= edge0) return x >= edge1 ? 1 : 0
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

interface SideNoise {
  seeds: number[]
  amplitudes: number[]
  norm: number
}

function makeSideNoise(terrainSeed: number, side: number, roughness: number): SideNoise {
  const seeds = [hashSeed(terrainSeed, side, 0)]
  const amplitudes = [1]
  let amp = 1
  for (let o = 1; o <= DETAIL_OCTAVES; o++) {
    amp *= DETAIL_GAIN
    seeds.push(hashSeed(terrainSeed, side, o))
    amplitudes.push(Math.max(0, roughness) * amp)
  }
  const norm = amplitudes.reduce((s, a) => s + a, 0)
  return { seeds, amplitudes, norm }
}

/** Fractal noise in [0, 1] at `u` (main-octave lattice units). */
function sampleSide(noise: SideNoise, u: number): number {
  let sum = 0
  let freq = 1
  for (let o = 0; o < noise.seeds.length; o++) {
    sum += noise.amplitudes[o] * valueNoise1D(noise.seeds[o], u * freq)
    freq *= DETAIL_LACUNARITY
  }
  return sum / noise.norm
}

class World implements WorldModel {
  readonly area: AreaDef
  readonly depthLimitPx: number

  private readonly left: SideNoise
  private readonly right: SideNoise
  private readonly wavelengthPx: number
  private readonly easePx: number

  constructor(area: AreaDef, depthLimitM: number) {
    this.area = area
    this.depthLimitPx = toPx(depthLimitM)
    const { seed, roughness, wavelengthM } = area.terrain
    this.left = makeSideNoise(seed, SIDE_LEFT, roughness)
    this.right = makeSideNoise(seed, SIDE_RIGHT, roughness)
    this.wavelengthPx = Math.max(1, toPx(wavelengthM))
    this.easePx = toPx(TUNING.world.surfaceEaseM)
  }

  wallsAt(y: number): Walls {
    const depth = y - WATER_LEVEL_Y
    if (!(depth > 0)) return { left: 0, right: WORLD_WIDTH }
    const { minWallPx, maxWallPx } = this.area.terrain
    const ease = smoothstep(0, this.easePx, depth)
    const u = depth / this.wavelengthPx
    let left = (minWallPx + (maxWallPx - minWallPx) * sampleSide(this.left, u)) * ease
    let right = (minWallPx + (maxWallPx - minWallPx) * sampleSide(this.right, u)) * ease
    left = Math.max(0, left)
    right = Math.max(0, right)
    const maxRock = WORLD_WIDTH - MIN_PASSAGE_PX
    const rock = left + right
    if (rock > maxRock) {
      const k = maxRock / rock
      left *= k
      right *= k
    }
    return { left, right: WORLD_WIDTH - right }
  }

  clampX(x: number, y: number, padding: number = TUNING.fish.wallPaddingPx): number {
    const walls = this.wallsAt(y)
    const lo = walls.left + padding
    const hi = walls.right - padding
    if (lo > hi) return (walls.left + walls.right) / 2
    return Math.min(hi, Math.max(lo, x))
  }
}

export const createWorld: CreateWorld = (area, depthLimitM) => new World(area, depthLimitM)
