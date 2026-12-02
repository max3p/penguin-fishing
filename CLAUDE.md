# CLAUDE.md

Penguin Fishing: a small browser fishing game. A penguin (Max) rows out from Frostbite Bay, drops a hook down a
procedurally generated cave, catches fish, and sells them to buy gear and reach deeper areas. Phaser 3 draws the
fishing world, React draws all UI, Redux Toolkit holds persistent player state, Vite bundles it.

## Commands

```bash
npm run dev            # Vite dev server, http://localhost:5173
npm run check          # typecheck + lint + test + format:check (run before finishing a task)
npm test               # Vitest, one run (src/**/*.test.ts, node environment)
npx vitest run src/game/sim/hook.test.ts   # a single test file
npm run typecheck      # tsc -b
npm run lint           # ESLint, type-aware
npm run format         # Prettier --write . (covers docs and markdown too)
npm run build          # tsc -b && vite build
npm run art:placeholder  # OVERWRITES src/assets/ui/ with generated placeholder art; don't run after replacing art
```

CI (`.github/workflows/ci.yml`) runs typecheck, lint, format:check, test and build on Node 22.

In dev builds, <kbd>`</kbd> toggles the debug panel (add gold, reset save).

## Architecture

```
React UI (src/app)  ──dispatch/select──▶  Redux store (src/state)  ──▶ localStorage
      │   ▲
      │   │ gameEvents (hud, fishCaught, notice, tripEnded)
      ▼   │
FishingController ──▶ Phaser (src/phaser) ──steps──▶ FishingTrip (src/game/trip.ts)
```

- **`src/game/`**: engine-agnostic logic. **No Phaser or React imports.** World generation, hook physics, fish
  behaviour, collision, `FishingTrip` (every rule of a trip), `FishingSession` (its bucket, loot and line), `loadout.ts` (stats derived from upgrade levels), and all
  typed config in `config/` (`species`, `areas`, `shop`, `tuning`). Unit-tested.
- **`src/phaser/`**: only _draws_ the fishing world and turns input into sim calls. `FishingScene` steps the sim at a
  fixed 60 Hz (`FixedStepper`); views in `views/` interpolate between steps.
- **`src/app/`**: all UI (village, shop, area select, results, HUD, toasts, debug panel).
- **`src/state/`**: `playerSlice` (gold, upgrades, stats, last trip), `uiSlice` (which `screen` is shown),
  `persistence.ts` (localStorage save, versioned and validated on load).
- **`src/game/bridge.ts`** is the **only** channel between Phaser and React: Phaser → React via the typed
  `gameEvents` emitter; React → Phaser via the `FishingController` returned by `createGame()`. Neither side imports
  the other.

Full details are in [docs/architecture.md](docs/architecture.md).

### Trip lifecycle

`startTrip(areaId)` → `GameCanvas` calls `controller.startFishing({ areaId, loadout, look })` → the scene builds a
fresh `FishingTrip`, steps it, and emits `hud`, `fishCaught`, `notice` → HUD button / Esc / `controller.endTrip()` / a
snapped line makes the scene emit `tripEnded` exactly once → React dispatches `tripCompleted(areaId, fish, extras)`,
which credits gold **immediately** and routes to the results screen (informational only; nothing can lose the catch).

## Conventions and gotchas

### Code

- **Reducers own the rules.** Shop costs and trip values are looked up inside reducers, never passed in by the UI.
- **Units:** config is authored in metres, the world is simulated in pixels. Convert only with `toPx` / `toMeters`
  from `src/game/units.ts` (`PX_PER_METER = 10`); never multiply or divide by 10 inline.
- **Tuning:** every feel or balance number lives in `src/game/config/tuning.ts`. Don't hard-code magic numbers in
  the sim or views.
- **IDs are derived types** (`SpeciesId`, `AreaId`) from the config objects, so adding or misspelling one is
  compile-checked. Add new species, areas and shop tiers as data in `src/game/config/`.
- **Determinism:** terrain is a pure function of `(seed, y)`; fish spawn in vertical chunks seeded by
  `(seed, chunkIndex)` and respawn identically when culled and revisited. Use the seeded RNG in `sim/rng.ts`, never
  `Math.random()` in the sim.
- **Trip rules** (catches, hazards, line, loot) go in `src/game/trip.ts` with tests, never in `FishingScene`.
- **Phaser lifecycle:** Phaser never calls scene methods named `shutdown` / `destroy`. Create per-trip state in
  `init` / `create`, and remove any listener registered outside the scene's own input plugin with
  `this.events.once(SHUTDOWN, …)`.
- **Persistence:** changing the shape of `PlayerState` means bumping `SAVE_VERSION` and adding a case in
  `migrateSave` in `src/state/persistence.ts`.
- **Tests** sit next to the code (`foo.ts` / `foo.test.ts`), run in a node environment (no DOM), and cover `src/game`,
  `src/state` and the pure helpers in `src/app` and `src/phaser`. Logic that needs Phaser or the DOM should be
  pulled out into a pure module so it can be tested.

### Style and tooling

- TypeScript is strict with `noUnusedLocals`, `noUnusedParameters`, `verbatimModuleSyntax` (use `import type`) and
  `erasableSyntaxOnly` (no enums, no constructor parameter properties, no namespaces).
- Unused variables and args must be prefixed `_`. `console.log` warns; only `console.warn` / `console.error` are
  allowed.
- Prettier: no semicolons, single quotes, trailing commas, 110-column width. It also formats Markdown.
- Don't hand-edit `package-lock.json`.

### Pixel-art rules (easy to break)

Everything on screen, game and menus, is drawn on one grid of **400 × 300 art pixels** (`ART_WIDTH` × `ART_HEIGHT`,
`ART_PX = 2` world px per art pixel), then upscaled by a whole number with nearest-neighbour filtering.

- **Never scale sprites to arbitrary sizes.** One texture pixel = one art pixel; sprites are drawn at scale
  `ART_PX`. Fish use one texture per body length, hooks swap drawings, lines and outlines are one art pixel wide, and
  hooked fish are the one thing that rotates (they fan out on the hook, `hookedPose.ts`).
- Phaser's canvas is literally 400 × 300 (`pixelArt: true`, `roundPixels: true`); `FishingCamera.ts` forces
  rounding at fractional zoom. Snap scroll and positions with `snapToArt`.
- **Menus** are DOM sized only in multiples of `var(--px)` (see the header of `src/app/styles.css`). Text is the one thing off the
  grid: Jersey 20, a finer pixel font, for readability (16 art px, titles 26, HUD panels 11).
- UI art lives in `src/assets/ui/` as PNGs at 1 image px per art px; replacing one means a file of the **same size**
  (and same slice width for 9-slice images). Sprites are in `src/assets/sprites/`. Exact sizes are in
  [docs/art-spec.md](docs/art-spec.md). Icons are 9×9 pixel strings in `src/app/components/icons.tsx` and hook art
  is in `HOOK_ART` in `src/phaser/assets.ts`.

## Game design

Loop: fish → sell in the village → buy upgrades → unlock deeper areas. Each upgrade must change gameplay. Intended
behaviour (canon):

| Upgrade | Effect                                               |
| ------- | ---------------------------------------------------- |
| Rod     | Heaviest fish you can land (bigger ones break free)  |
| Line    | How deep the hook can go, and how many hits it takes |
| Hook    | Hook hitbox size and fish held per reel              |
| Bucket  | Carrying capacity (fish that don't fit swim away)    |
| Boat    | Which fishing grounds you can reach                  |
| Weight  | How deep you can cast                                |
| Lantern | How far you see in deep water                        |
| Bait    | Which baits you own (lures certain fish)             |

Fish are **sold automatically** when a trip ends (there is always a vendor buying in the story), so there is no
separate sell screen. The shop's Market tab is a read-only price board. Every species has a rarity (Common to
Legendary) and every area has named depth bands (`subZones`, deeper zones have more).

Village: quests, cosmetics and story triggers are data in `src/game/config/` (`quests`, `cosmetics`, `story`). The
market closing is derived from `stats.deepestM`, not stored. Upgrade tiers with `materials` are Workshop-only. Hats
and boat paint are baked into the boat sheet by `src/art/boatArt.ts`, shared by Phaser and the Wardrobe preview.

Chests are reeled in like weightless fish and stay shut during a trip (`chests` in the trip result); they are credited with the catch and opened with an
animation on the results screen.

Hazards and chests live in `src/game/sim/encounters.ts`, fish reactions in `sim/fish.ts`, and what
they do to the player in `trip.ts`.

The longer-term design is in [docs/idea.md](docs/idea.md) (boss leviathans, a fish
museum, the smuggler's workshop) and the cutscene script is in [docs/story.md](docs/story.md). Those docs are a
**wishlist**: they describe the intended game, and much of it is not built yet (see [docs/todo.md](docs/todo.md)
for what is). The five zones and five boats already use their story names; the `idea.md` zone table is marked
"to rework". Check the code before assuming a design-doc feature exists.

### Controls

Cast: click/tap the water. At the depth limit the hook rests (it still steers sideways) until Space or a click. Steer: pointer or ← → / A D. Sink faster: hold Space, Shift, ↓ or S. Reel in: click/tap
again. Back to village: HUD button or Esc.

## Docs

| File                                         | What it is                                                      |
| -------------------------------------------- | --------------------------------------------------------------- |
| [README.md](README.md)                       | Setup, scripts, controls, project layout                        |
| [docs/architecture.md](docs/architecture.md) | Layers, trip lifecycle, units, pixel-art rendering, determinism |
| [docs/art-spec.md](docs/art-spec.md)         | Exact size and slice rules for every image and font             |
| [docs/idea.md](docs/idea.md)                 | Game design vision and progression ideas                        |
| [docs/story.md](docs/story.md)               | Cutscene-by-cutscene script, characters, triggers               |
| [docs/todo.md](docs/todo.md)                 | Phased roadmap of what is left to build                         |

When you change architecture, art sizes or controls, update the matching doc in the same change.
