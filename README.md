# Penguin Fishing

A small fishing game: a penguin rows out from Frostbite Bay, drops a hook down a procedurally generated
cave, catches fish, and sells them in the village to buy better gear and reach deeper, darker fishing grounds.

Built with [Phaser 3](https://phaser.io) (the fishing world), React (all UI) and Redux Toolkit (persistent
player state), bundled with Vite.

## Getting started

```bash
npm install
npm run dev        # http://localhost:5173
```

| Script                    | What it does                                                            |
| ------------------------- | ----------------------------------------------------------------------- |
| `npm run dev`             | Dev server with HMR                                                     |
| `npm run build`           | Type-check and build to `dist/`                                         |
| `npm test`                | Unit tests (Vitest)                                                     |
| `npm run lint`            | ESLint (type-aware)                                                     |
| `npm run format`          | Prettier                                                                |
| `npm run check`           | Everything CI runs                                                      |
| `npm run art:placeholder` | Regenerate the placeholder menu art in `src/assets/ui/` (overwrites it) |

## Controls

| Action                | Mouse / touch                  | Keyboard                  |
| --------------------- | ------------------------------ | ------------------------- |
| Cast                  | Click / tap the water          | —                         |
| Steer the hook        | Move the pointer (touch: drag) | ← → / A D                 |
| Sink faster           | —                              | Hold Space, Shift, ↓ or S |
| Reel in               | Click / tap again              | —                         |
| Return to the village | HUD button                     | Esc                       |

In development builds, press <kbd>`</kbd> to toggle the debug panel (add gold, reset the save).

## Progression

Every shop upgrade changes gameplay:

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

Progress is saved to `localStorage` automatically.

## Project layout

```
src/
  main.tsx            React entry
  app/                React UI: screens, HUD, toasts, debug panel
  state/              Redux store, slices, selectors, save/load
  game/               Engine-agnostic game logic (no Phaser imports)
    config/           Species, areas, shop tiers, tuning — all typed data
    sim/              Fixed-timestep simulation: world gen, hook, fish, collision
    bridge.ts         Typed event channel between Phaser and React
  art/                Pixel work shared by the game and the menus (boat paint, hats)
  phaser/             Rendering of the fishing world (scenes, views, input)
  assets/             Sprites (game) and ui/ (menu art — see docs/art-spec.md)
```

See [docs/architecture.md](docs/architecture.md) for how the pieces fit together (including how the pixel-art
rendering works), [docs/art-spec.md](docs/art-spec.md) for the exact size of every piece of art, and
[docs/plan.md](docs/plan.md) for the refactor plan this structure came from.
