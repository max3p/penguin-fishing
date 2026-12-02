# Architecture

## Layers

```
React UI (src/app)  ──dispatch/select──▶  Redux store (src/state)  ──▶ localStorage
      │   ▲
      │   │ gameEvents (hud, fishCaught, notice, tripEnded)
      ▼   │
FishingController ──▶ Phaser (src/phaser) ──steps──▶ FishingTrip (src/game/trip.ts)
```

- **`src/game`** has no Phaser or React imports. Everything that decides _what happens_ lives here and is
  unit-tested: world generation, hook physics, fish spawning/behaviour, collision, hazards and loot, the
  rules of a trip (`FishingTrip`, with its bucket and line in `FishingSession`), derived stats (`loadout.ts`) and all configuration.
- **`src/phaser`** only _draws_ the fishing world and turns input into sim calls. `FishingScene` steps `FishingTrip` at a
  fixed 60 Hz (`FixedStepper`) and views interpolate between steps, so the game plays identically at any refresh rate.
- **`src/app`** is all UI: village, area select, shop, results, HUD, toasts and the dev debug panel. The canvas and
  every UI layer live inside one stage that shares the game's pixel grid (see _Pixel-art rendering_ below).
- **`src/state`** holds durable player state (gold, upgrades, materials, quests, cosmetics, stats, last trip) and UI routing (`screen`).
  Shop and trip rules are enforced in reducers (costs are looked up, never passed in).

## Trip lifecycle

1. Area select dispatches `startTrip(areaId)` → `screen = 'fishing'`.
2. `GameCanvas` calls `controller.startFishing({ areaId, loadout, look })` → `FishingScene` builds a fresh `FishingTrip`
   (world, hook, fish, hazards, session).
3. `FishingTrip.step()` returns what happened; the scene emits it, plus `hud` snapshots (only on change), `fishCaught` and deduplicated `notice` events;
   the React HUD renders them.
4. The HUD button, Esc, `controller.endTrip()` or a snapped line makes the scene emit `tripEnded` exactly once and stop.
5. React dispatches `tripCompleted(areaId, fish, { loot, chests, lineBroken, maxDepthM })`: gold is credited **immediately**,
   materials, quests, stats and lastTrip are updated, and
   the results screen is shown (it is informational only — nothing can lose the catch).

## Units & tuning

- Config is authored in metres; the world is simulated in pixels; convert only with `toPx`/`toMeters`
  (`PX_PER_METER = 10`).
- Every feel/balance number is in `src/game/config/tuning.ts`.
- Species, areas (palette, terrain, spawn table, depth floor, unlock level) and shop tiers (numeric stat per tier) are
  typed data in `src/game/config/`; IDs are derived types (`SpeciesId`, `AreaId`) so typos fail to compile.

## Pixel-art rendering

Everything on screen — the game **and** the menus — is drawn on one grid of **400 x 300 art pixels**
(`ART_WIDTH` x `ART_HEIGHT` in `src/game/units.ts`), then scaled up by a whole number with nearest-neighbour
filtering, so no element can end up higher- or lower-res than another.

- **Stage** (`src/app/pixelStage.ts`): picks the largest whole number of _device_ pixels per art pixel that fits the
  window, positions the stage on whole device pixels, and exposes one art pixel as the CSS variable `--px`. Windows
  smaller than 400 x 300 fall back to a fractional fit.
- **Phaser** renders into a canvas that is literally 400 x 300 (`pixelArt: true`, `roundPixels: true`). The
  simulation keeps its 800 x 600 world-px units; the camera zooms out by `1 / ART_PX` and is forced to round every
  sprite to whole canvas pixels (Phaser normally skips that at non-integer zoom — see `FishingCamera.ts`). The scroll
  is snapped to whole art pixels.
- **Sprites are never scaled to arbitrary sizes.** One texture pixel = one art pixel = `ART_PX` world px, so every
  sprite is drawn at scale `ART_PX`. Fish come in one texture per body length (the cod sheet is shrunk with an area
  filter at boot, `src/phaser/pixelArt.ts`); hooks swap to a bigger drawing instead of scaling; the deep-water glow is
  dithered. Lines and outlines are one art pixel wide. Hooked fish are the exception: they fan out on the hook at angles.
- **Menus** are React DOM sized only in multiples of `var(--px)` (see the header of `src/app/styles.css`). Text is
  Jersey 20, a pixel font finer than the art grid (the one thing off it), so it stays readable. Wood, frames and the village backdrop are PNGs in `src/assets/ui/`, drawn at 1 px per art px and upscaled with
  `image-rendering: pixelated`. The current ones are generated placeholders (`npm run art:placeholder`); the sizes
  and slice rules for replacing them are in [art-spec.md](art-spec.md).

## Saves

`persistence.ts` validates every field of a save before trusting it and migrates older versions. A save it cannot use
(corrupt, or from a newer version) is copied to a backup key before the new game overwrites it.

## Determinism

- Terrain is a pure function of `(seed, y)` (multi-octave value noise), so it is never stored or regenerated.
- Hazards and chests use the same chunks as fish, with their own seed.
- A chunk cut short by the surface or the floor holds proportionally fewer spawns (`sim/chunks.ts`).
- Fish spawn in vertical chunks seeded by `(seed, chunkIndex)`; chunks far from the camera are culled and respawn
  identically (minus fish already caught).

## Lifecycle rules (Phaser)

Phaser does not call scene methods named `shutdown`/`destroy`; per-trip state is created in `init`/`create`, and any
listener registered outside the scene's own input plugin is removed via `this.events.once(SHUTDOWN, …)`.
