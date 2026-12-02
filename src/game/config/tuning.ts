/**
 * Every balance / feel knob in one place. Units are noted per field.
 * Values here were tuned against the original prototype running at 60 fps.
 */
export const TUNING = {
  economy: {
    startingGold: 0,
  },

  sim: {
    /** Fixed simulation rate. Rendering may run faster; views interpolate. */
    stepHz: 60,
    /** Frame deltas larger than this are clamped (tab switches, debugger pauses). */
    maxFrameMs: 100,
  },

  hook: {
    /** Spring constant pulling the hook toward the steering target (1/s²). */
    springStrength: 10,
    /** Fraction of the spring applied on the vertical axis. */
    verticalInfluence: 0.2,
    /** Velocity retained per 1/60 s. Apply as `v *= dampingPer60 ** (dt * 60)`. */
    dampingPer60: 0.85,
    /** Extra damping factor (per 1/60 s) while the steering target is above water / absent. */
    idleDampingPer60: 0.9,
    /** Downward acceleration, px/s². */
    gravity: 1200,
    /** Gravity multiplier while fast-sink is held. */
    fastSinkMultiplier: 2.5,
    maxVelocityX: 2000,
    maxVelocityY: 1500,
    /** Casting arc. */
    castDurationMs: 900,
    castArcMaxPx: 100,
    /** Deepest a cast can land below the surface, px (the line and the area floor may cap it further). */
    castRangePx: 200,
    /** Minimum cast target depth below the surface, px. */
    minCastDepthPx: 50,
    /** Hook never rises above this depth while falling, px below surface. */
    minFallDepthPx: 10,
    /** Reel speed, px/s; duration is clamped to [reelMinMs, reelMaxMs]. */
    reelSpeedPxPerSec: 3000,
    reelMinMs: 400,
    reelMaxMs: 2500,
    /** If the reel distance exceeds this many px, the camera fades instead of whipping. */
    reelFadeThresholdPx: 2400,
  },

  fish: {
    /** Fish are spawned in vertical chunks of this height, px. */
    chunkPx: 600,
    /** Chunks within this distance of the view are kept alive; farther ones are culled, px. */
    activeMarginPx: 900,
    /** Fish never spawn shallower than this, metres. */
    minSpawnDepthM: 2,
    /** Random ± fraction applied to weight and value. */
    weightVariation: 0.1,
    valueVariation: 0.1,
    bobAmplitudePx: 2,
    /** Fish within this radius of a falling hook swim toward it, px. */
    attractRadiusPx: 80,
    /** Max speed toward the hook while attracted, px/s. */
    attractSpeedPx: 25,
    /** How long a fish flees after being rejected (too heavy), ms. */
    scaredMs: 2500,
    /** Flee speed multiplier. */
    scaredSpeedMultiplier: 2.5,
    /** Minimum gap kept from the walls, px. */
    wallPaddingPx: 6,
  },

  world: {
    /** Walls ramp in from zero thickness at the surface over this depth, metres. */
    surfaceEaseM: 60,
    /** Terrain views sample `wallsAt` every this many px. */
    sampleStepPx: 8,
  },

  camera: {
    /** Vertical lerp factor for following the hook (0..1 per frame at 60 fps). */
    followLerpY: 0.15,
    /** Where the boat sits on screen at rest, as a fraction of view height from the top. */
    restBoatScreenY: 0.32,
  },

  fog: {
    /** Darkness overlay alpha at area.fogMaxDepthM and below. */
    maxAlpha: 0.85,
  },

  ui: {
    /** Identical notices within this window are collapsed, ms. */
    noticeDedupeMs: 2000,
    fishCaughtToastMs: 2500,
    noticeToastMs: 3000,
  },
} as const
