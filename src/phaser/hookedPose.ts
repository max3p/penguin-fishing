/** Fish on the hook fan out around straight down, at most this far apart, radians. */
const FAN_STEP = 0.75
/** The whole fan never gets wider than this, radians. */
const FAN_MAX = 2.6
/** With company, each mouth is held this far out from the hook so small fish do not cover each other, world px. */
const SPREAD_PX = 8
/** Each fish swings this far either way as it is dragged, radians. */
const SWAY = 0.14
const SWAY_HZ = 1.6

export interface HookedPose {
  /** Sprite rotation (the art faces left, so a quarter turn points the mouth straight up). */
  rotation: number
  /** Sprite centre relative to the hook, so that the mouth is on it (or just off it, when sharing). */
  dx: number
  dy: number
}

/** How fish number `index` of `count` hangs from the hook by its mouth. */
export function hookedPose(index: number, count: number, lengthPx: number, timeS: number): HookedPose {
  const step = count > 1 ? Math.min(FAN_STEP, FAN_MAX / (count - 1)) : 0
  const fan = (index - (count - 1) / 2) * step
  // Each fish swings out of step with its neighbours.
  const sway = SWAY * Math.sin(timeS * SWAY_HZ * Math.PI * 2 + index * 1.9)
  const rotation = Math.PI / 2 + fan + sway
  const reach = lengthPx / 2 + (count > 1 ? SPREAD_PX : 0)
  return { rotation, dx: Math.cos(rotation) * reach, dy: Math.sin(rotation) * reach }
}
