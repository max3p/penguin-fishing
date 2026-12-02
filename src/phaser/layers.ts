/**
 * Draw order of every game object in the fishing world (higher draws on top).
 *
 * The fog sits above terrain and the free-swimming fish so they darken with depth; the line, hook and the
 * fish on the hook sit above the fog so the player can always read them, even in pitch-black water.
 * All UI is React DOM on top of the canvas, so there is no HUD layer here.
 */
export const Layer = {
  Sky: 0,
  Surface: 10,
  /** Current streaks: behind the rock. */
  Current: 15,
  Terrain: 20,
  Fish: 30,
  Fog: 40,
  HookGlow: 45,
  HookedFish: 50,
  Line: 60,
  Hook: 70,
  Boat: 80,
} as const
