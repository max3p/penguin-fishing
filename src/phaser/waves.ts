import { WATER_LEVEL_Y } from '../game/units'

/**
 * The water surface: two summed sine waves (the same shape the original prototype used to bob the boat).
 * Deterministic in (x, t) so the boat, rod tip and surface line always agree.
 */
export const WAVE = {
  amplitudePx: 3,
  wavelengthPx: 80,
  /** rad/s */
  speed: 2,
  secondary: { amplitudeScale: 0.5, wavelengthScale: 1.5, speedScale: 1.3 },
} as const

/** Largest possible displacement from the rest level, px. */
export const WAVE_MAX_AMPLITUDE_PX = WAVE.amplitudePx * (1 + WAVE.secondary.amplitudeScale)

/** World y of the water surface at world x and time t (seconds). */
export function surfaceYAt(x: number, timeS: number): number {
  const { amplitudePx, wavelengthPx, speed, secondary } = WAVE
  const primary = Math.sin(x / wavelengthPx + timeS * speed) * amplitudePx
  const second =
    Math.sin(x / (wavelengthPx * secondary.wavelengthScale) + timeS * speed * secondary.speedScale) *
    amplitudePx *
    secondary.amplitudeScale
  return WATER_LEVEL_Y + primary + second
}
