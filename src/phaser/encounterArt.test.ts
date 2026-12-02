import { describe, expect, it } from 'vitest'
import { TUNING } from '../game/config/tuning'
import { ART_PX } from '../game/units'
import { ENCOUNTER_ART, ENCOUNTER_COLORS } from './encounterArt'

type Kind = keyof typeof ENCOUNTER_ART

describe('encounter art', () => {
  it.each(Object.keys(ENCOUNTER_ART) as Kind[])(
    '%s is rectangular, uses known colours, fits its hitbox',
    (kind) => {
      const rows = ENCOUNTER_ART[kind]
      const { w, h } = TUNING.encounters.size[kind]
      for (const row of rows) {
        expect(row).toHaveLength(w / ART_PX)
        for (const c of row) expect(c === '.' || c in ENCOUNTER_COLORS).toBe(true)
      }
      expect(Math.abs(rows.length - h / ART_PX)).toBeLessThanOrEqual(1)
    },
  )
})
