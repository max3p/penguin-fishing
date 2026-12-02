import { describe, expect, it } from 'vitest'
import { TUNING } from './config/tuning'
import { FishingSession } from './session'
import type { FishState } from './sim/types'

const fish = (id: number, weightKg: number, value: number): FishState => ({
  id,
  species: 'mackerel',
  x: 0,
  y: 0,
  prevX: 0,
  prevY: 0,
  dir: 1,
  speedPx: 50,
  lengthPx: 50,
  weightKg,
  value,
  bobPhase: 0,
  hitboxW: 45,
  hitboxH: 19,
  scaredMs: 0,
})

describe('FishingSession', () => {
  it('starts empty', () => {
    const s = new FishingSession('frostbite_bay', 5)
    expect(s.fish).toEqual([])
    expect(s.weightKg).toBe(0)
    expect(s.value).toBe(0)
    expect(s.remainingKg).toBe(5)
    expect(s.isFull).toBe(false)
  })

  it('derives totals from the fish list', () => {
    const s = new FishingSession('shattered_glacier', 5)
    const a = s.add(fish(1001, 0.1, 3))
    s.add(fish(1002, 0.2, 5))
    expect(a).toEqual({ id: '1001-0', species: 'mackerel', weightKg: 0.1, value: 3 })
    expect(s.fish).toHaveLength(2)
    expect(s.weightKg).toBe(0.3) // no float drift (0.1 + 0.2)
    expect(s.value).toBe(8)
    expect(s.remainingKg).toBe(4.7)
    expect(s.canFit(4.7)).toBe(true)
    expect(s.canFit(4.71)).toBe(false)
  })

  it('gives unique bucket ids even for the same fish id', () => {
    const s = new FishingSession('frostbite_bay', 10)
    const a = s.add(fish(5, 1, 1))
    const b = s.add(fish(5, 1, 1))
    expect(a.id).not.toBe(b.id)
  })

  it('is full when not even a 0.05 kg fish fits', () => {
    const s = new FishingSession('frostbite_bay', 1)
    s.add(fish(1, 0.95, 10))
    expect(s.remainingKg).toBe(0.05)
    expect(s.isFull).toBe(false)
    expect(s.canFit(0.05)).toBe(true)
    s.add(fish(2, 0.01, 1))
    expect(s.isFull).toBe(true)
    expect(s.canFit(0.05)).toBe(false)
  })

  it('handles infinite capacity', () => {
    const s = new FishingSession('moonlit_abyss', Infinity)
    for (let i = 0; i < 100; i++) s.add(fish(i, 25, 1000))
    expect(s.weightKg).toBe(2500)
    expect(s.remainingKg).toBe(Infinity)
    expect(s.isFull).toBe(false)
    expect(s.canFit(1e9)).toBe(true)
  })

  describe('verdict', () => {
    it('lands a fish that is light enough for both the rod and the bucket', () => {
      expect(new FishingSession('frostbite_bay', 5, 3).verdict(2)).toBe('ok')
    })

    it('breaks free when the fish is heavier than the rod can land', () => {
      const s = new FishingSession('frostbite_bay', 50, 3)
      expect(s.verdict(3)).toBe('ok')
      expect(s.verdict(3.01)).toBe('tooBig')
    })

    it('reports no room when the rod is fine but the bucket is not', () => {
      const s = new FishingSession('frostbite_bay', 5, 30)
      s.add(fish(1, 4, 40))
      expect(s.verdict(2)).toBe('noRoom')
    })

    it('puts the rod limit first when both fail', () => {
      expect(new FishingSession('frostbite_bay', 1, 2).verdict(5)).toBe('tooBig')
    })

    it('has no rod limit by default', () => {
      expect(new FishingSession('frostbite_bay', Infinity).verdict(1000)).toBe('ok')
    })
  })

  it('counts fish already on the hook against the bucket', () => {
    const s = new FishingSession('frostbite_bay', 5, 30)
    expect(s.verdict(2, 3)).toBe('ok')
    expect(s.verdict(2.01, 3)).toBe('noRoom')
  })

  it('the line takes damage with a grace period, then snaps', () => {
    const s = new FishingSession('frostbite_bay', 5, 30, 2)
    expect(s.damageLine(1)).toBe(true)
    expect(s.damageLine(1)).toBe(false)
    expect(s.lineHp).toBe(1)
    s.tick(TUNING.encounters.graceMs / 1000)
    expect(s.damageLine(2)).toBe(true)
    expect(s.lineHp).toBe(0)
    expect(s.lineBroken).toBe(true)
  })

  it('special fish drop a material', () => {
    const s = new FishingSession('shattered_glacier', 50)
    s.add({ ...fish(1, 5, 50), species: 'wolffish' })
    s.add(fish(2, 1, 5))
    expect(s.loot).toEqual({ glacier_ice: 1 })
  })
})
