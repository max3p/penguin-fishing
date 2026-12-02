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
    /**
     * Clicking this far below the surface (px) is a full-depth cast. Heavier weights stretch it: the click
     * depth is scaled up to the loadout's cast range.
     */
    castRangePx: 200,
    /** Casts land at most this far down the trip's depth limit (0..1), so there is always room to fish. */
    maxCastFraction: 0.8,
    /** Minimum cast target depth below the surface, px. */
    minCastDepthPx: 50,
    /** Hook never rises above this depth while falling, px below surface. */
    minFallDepthPx: 10,
    /** Reel speed, px/s; duration is clamped to [reelMinMs, reelMaxMs]. Slow enough to steer into more fish. */
    reelSpeedPxPerSec: 1200,
    reelMinMs: 400,
    reelMaxMs: 5000,
    /** How fast the hook can be steered sideways while reeling, px/s. */
    reelSteerSpeedPx: 260,
    /** Over the last part of the reel (from this fraction on) the hook homes in on the rod. */
    reelHomingFrom: 0.8,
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
    /** Skittish fish swim away from a falling hook within this radius, px. */
    fleeRadiusPx: 110,
    fleeSpeedMultiplier: 1.6,
    /** Aggressive fish rush a falling hook within this radius, px. */
    chargeRadiusPx: 200,
    chargeSpeedMultiplier: 3,
    /** Vertical speed while fleeing or charging, px/s. */
    reactSpeedYPx: 60,
    /** Fish that like the bait on the hook notice it from this far, px. */
    baitRadiusPx: 260,
    /** Minimum gap kept from the walls, px. */
    wallPaddingPx: 6,
  },

  encounters: {
    /** Hitboxes, px. */
    size: {
      jellyfish: { w: 26, h: 32 },
      ice: { w: 52, h: 36 },
      current: { w: 800, h: 130 },
      chest: { w: 60, h: 48 },
    },
    driftSpeedPx: { jellyfish: 18, ice: 30 },
    jellyBobPx: 24,
    jellyBobHz: 0.25,
    /** Sideways push of a current, px/s². */
    currentPushPx: 1800,
    /** Line strength lost per hit (a current strains the line repeatedly while the hook is inside). */
    damage: { jellyfish: 1, ice: 2, current: 0.5 },
    /** Line strength lost when an aggressive fish too big for the rod rams the hook. */
    ramDamage: 1,
    /** After a hit the line cannot be damaged again for this long, ms. */
    graceMs: 1500,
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
    /** Same, while reeling (faster, so the hook stays on screen). */
    reelLerpY: 0.5,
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
    /** Pause before each chest on the results screen starts to rattle, ms. */
    chestPauseMs: 700,
  },
} as const
