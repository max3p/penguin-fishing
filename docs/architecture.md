# Architecture

## Layers

```
React UI (src/app)  ──dispatch/select──▶  Redux store (src/state)  ──▶ localStorage
      │   ▲
      │   │ gameEvents (hud, fishCaught, notice, tripEnded)
      ▼   │
FishingController ──▶ Phaser (src/phaser) ──reads──▶ Simulation (src/game/sim)
```

- **`src/game`** has no Phaser or React imports. Everything that decides _what happens_ lives here and is
  unit-tested: world generation, hook physics, fish spawning/behaviour, collision, the per-trip bucket
  (`FishingSession`), derived stats (`loadout.ts`) and all configuration.
- **`src/phaser`** only _draws_ the fishing world and turns input into sim calls. `FishingScene` steps the sim at a
  fixed 60 Hz (`FixedStepper`) and views interpolate between steps, so the game plays identically at any refresh rate.
- **`src/app`** is all UI: village, area select, shop, results, HUD, toasts and the dev debug panel. The stage is a
  4:3 box sized to the viewport; the canvas and every UI layer live inside it and scale with container-query units.
- **`src/state`** holds durable player state (gold, upgrade levels, stats, last trip) and UI routing (`screen`).
  Shop and trip rules are enforced in reducers (costs are looked up, never passed in).

## Trip lifecycle

1. Area select dispatches `startTrip(areaId)` → `screen = 'fishing'`.
2. `GameCanvas` calls `controller.startFishing({ areaId, loadout })` → `FishingScene.init(data)` builds a fresh world,
   hook, fish population and `FishingSession`.
3. While fishing, the scene emits `hud` snapshots (only on change), `fishCaught` and deduplicated `notice` events;
   the React HUD renders them.
4. The HUD button, Esc, or `controller.endTrip()` makes the scene emit `tripEnded` exactly once and stop.
5. React dispatches `tripCompleted(areaId, fish)`: gold is credited **immediately**, stats/lastTrip are updated, and
   the results screen is shown (it is informational only — nothing can lose the catch).

## Units & tuning

- Config is authored in metres; the world is simulated in pixels; convert only with `toPx`/`toMeters`
  (`PX_PER_METER = 10`).
- Every feel/balance number is in `src/game/config/tuning.ts`.
- Species, areas (palette, terrain, spawn table, depth floor, unlock level) and shop tiers (numeric stat per tier) are
  typed data in `src/game/config/`; IDs are derived types (`SpeciesId`, `AreaId`) so typos fail to compile.

## Determinism

- Terrain is a pure function of `(seed, y)` (multi-octave value noise), so it is never stored or regenerated.
- Fish spawn in vertical chunks seeded by `(seed, chunkIndex)`; chunks far from the camera are culled and respawn
  identically (minus fish already caught).

## Lifecycle rules (Phaser)

Phaser does not call scene methods named `shutdown`/`destroy`; per-trip state is created in `init`/`create`, and any
listener registered outside the scene's own input plugin is removed via `this.events.once(SHUTDOWN, …)`.
