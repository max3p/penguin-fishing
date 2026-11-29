import { describe, expect, it } from 'vitest'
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
    const s = new FishingSession('shallow_waters', 5)
    expect(s.fish).toEqual([])
    expect(s.weightKg).toBe(0)
    expect(s.value).toBe(0)
    expect(s.remainingKg).toBe(5)
    expect(s.isFull).toBe(false)
  })

  it('derives totals from the fish list', () => {
    const s = new FishingSession('coral_reef', 5)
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
    const s = new FishingSession('shallow_waters', 10)
    const a = s.add(fish(5, 1, 1))
    const b = s.add(fish(5, 1, 1))
    expect(a.id).not.toBe(b.id)
  })

  it('is full when not even a 0.05 kg fish fits', () => {
    const s = new FishingSession('shallow_waters', 1)
    s.add(fish(1, 0.95, 10))
    expect(s.remainingKg).toBe(0.05)
    expect(s.isFull).toBe(false)
    expect(s.canFit(0.05)).toBe(true)
    s.add(fish(2, 0.01, 1))
    expect(s.isFull).toBe(true)
    expect(s.canFit(0.05)).toBe(false)
  })

  it('handles infinite capacity', () => {
    const s = new FishingSession('abyssal_trench', Infinity)
    for (let i = 0; i < 100; i++) s.add(fish(i, 25, 1000))
    expect(s.weightKg).toBe(2500)
    expect(s.remainingKg).toBe(Infinity)
    expect(s.isFull).toBe(false)
    expect(s.canFit(1e9)).toBe(true)
  })
})
