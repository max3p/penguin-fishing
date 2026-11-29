import { describe, expect, it } from 'vitest'
import { summarizeCatch } from './catchSummary'

describe('summarizeCatch', () => {
  it('groups by species, most valuable first', () => {
    const groups = summarizeCatch([
      { id: '1', species: 'herring', weightKg: 0.4, value: 3 },
      { id: '2', species: 'atlantic_cod', weightKg: 3, value: 36 },
      { id: '3', species: 'herring', weightKg: 0.5, value: 4 },
    ])
    expect(groups.map((g) => [g.species, g.count, g.value])).toEqual([
      ['atlantic_cod', 1, 36],
      ['herring', 2, 7],
    ])
    expect(groups[1].weightKg).toBeCloseTo(0.9)
  })

  it('handles an empty catch', () => {
    expect(summarizeCatch([])).toEqual([])
  })
})
