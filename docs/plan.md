# Penguin Fishing — Refactor Plan

Audit of the codebase as of commit `c159078` ("implemented store and redux state management").
Every source file was read; `tsc -b` passes, `eslint .` reports 10 errors.

Severity tags used below:

- **[BUG]** — observable incorrect behaviour today
- **[LEAK]** — resource/listener/memory leak
- **[ARCH]** — structural problem that will make future work painful
- **[DEBT]** — cleanup, dead code, naming, typing
- **[GAP]** — something the game needs that doesn't exist yet

---

## 0. Verdict & recommended direction

**Don't write a custom engine — keep Phaser.** The "engine" problems here are not Phaser's; they're the game's own
architecture (frame-dependent physics, no simulation/render split, scene lifecycle misuse, state duplicated in 3–4
places). Phaser 3.90 is fine for this game. (3.90 is the final Phaser 3 release — if you're going to rewrite the
gameplay layer anyway, it's worth an afternoon to evaluate Phaser 4 first.)

**Do rewrite the gameplay layer and the UI layer.** Roughly:

| Area                                                                      | Recommendation                                                          |
| ------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Config/data (`FishSpecies`, `FishSettings`, `AreaSettings`, `SHOP_ITEMS`) | **Keep**, but retype and dedupe (§9)                                    |
| Assets                                                                    | **Keep**                                                                |
| `FishingScene` + managers                                                 | **Rewrite** around a fixed-timestep, Phaser-independent simulation (§1) |
| `VillageScene`, `ShopScene`, `UIManager`, results modal                   | **Rewrite** — ideally as React DOM overlays (§6)                        |
| Redux store + `phaserBridge`                                              | **Rewrite** the store shape and drop the bridge (§7)                    |
| React shell                                                               | **Fix** (§10)                                                           |

The single biggest decision you need to make up front is **where UI lives** (§6.1). Everything else follows from it.

### Top 10 things to fix first

1. Hook physics is frame-rate dependent — plays differently at 60 Hz vs 144 Hz (§2.1).
2. Results modal lets clicks fall through to the menu behind it → player can **lose the whole catch's gold** (§6.3).
3. Shop upgrades do nothing; bucket capacity is hard-coded to 10 kg (§8.1).
4. `shutdown()` / `pause()` / `resume()` / `destroy()` scene methods are never called by Phaser → Redux subscriptions leak on every Village/Shop visit (§1.2).
5. Units (pixels vs. metres) are mixed with a magic `10` scattered across 5 files; `depthLimit` is documented as pixels but used as metres (§1.5).
6. No collision between hook/fish and rock walls; hard-coded `100..700` play bounds don't match the generated walls (§4.1).
7. Fish are never culled — every fish ever spawned is updated every frame forever (§3.4).
8. Species selection isn't weighted — earlier entries in a spawn list are heavily favoured (herring was 8 of 13 fish in the live test) and `spawnChance` doesn't mean what it says (§3.1).
9. Every game object, including the HUD, is on depth `100`, so fish/rocks can draw over UI (§5.1).
10. No persistence — refreshing the page wipes all progress (§8.4).

---

## 1. Architecture / "engine"

### 1.1 No simulation/render separation — [ARCH]

Game logic lives directly on Phaser display objects (`hook.x += ...`, `fishSprite.setPosition`, `fish.data.x`).
There is no model you can unit-test, replay, or step deterministically.

- [ ] Introduce plain-TS simulation modules (`HookSim`, `FishSim`, `WorldGen`) that own state and step with a fixed `dt`.
- [ ] Phaser "view" classes read sim state each render frame and position sprites (optionally interpolate).
- [ ] Use a fixed-timestep accumulator (e.g. 60 Hz) in `FishingScene.update(time, delta)`; clamp `delta` (e.g. ≤ 100 ms) to survive tab switches.
- [ ] Add Vitest and cover the sim modules (hook settles, depth limit triggers reel, spawn weights, bucket overflow).

### 1.2 Scene lifecycle is misused — [BUG] [LEAK]

Phaser does **not** call methods named `shutdown`, `pause`, `resume` or `destroy` on a Scene subclass — it only
emits `Phaser.Scenes.Events.SHUTDOWN` / `PAUSE` / `RESUME` / `DESTROY`. So all of these are dead code:

- `VillageScene.shutdown()` / `pause()` — [VillageScene.ts:357-372](../src/phaser/scenes/VillageScene.ts#L357-L372)
- `ShopScene.resume()` / `shutdown()` / `pause()` — [ShopScene.ts:57-90](../src/phaser/scenes/ShopScene.ts#L57-L90)
- `FishingScene.destroy()` — [FishingScene.ts:352-360](../src/phaser/scenes/FishingScene.ts#L352-L360) (none of the manager `destroy()`s ever run)

Consequences:

- [ ] **[LEAK]** Each visit to Village/Shop adds a new store subscription that is never removed ([VillageScene.ts:204-213](../src/phaser/scenes/VillageScene.ts#L204-L213), [ShopScene.ts:63-72](../src/phaser/scenes/ShopScene.ts#L63-L72)). Fix: `this.events.once(Phaser.Scenes.Events.SHUTDOWN, unsubscribe)`.
- [ ] **[LEAK]** `VillageScene.menuButtons` is a class field that's never cleared, so it grows by 4 destroyed containers on every visit ([VillageScene.ts:24](../src/phaser/scenes/VillageScene.ts#L24), [:182](../src/phaser/scenes/VillageScene.ts#L182)).
- [ ] Scene instances are reused across `scene.start()`, so class-field initialisers only run once. That's why `FishingScene.resetScene()` exists. Move per-run state into `init(data)` (or a fresh session object), not class fields.

### 1.3 Per-session state is duplicated and scattered — [ARCH] [BUG]

Bucket weight exists in `FishingScene.bucketWeight`, `HookManager.bucketWeight`, and the max in
`HookManager.maxBucketWeight` and `GAME_CONSTANTS.BUCKET_MAX_WEIGHT`, all synced by hand
([FishingScene.ts:30,215-218](../src/phaser/scenes/FishingScene.ts#L215-L218), [HookManager.ts:16-17](../src/phaser/managers/HookManager.ts#L16-L17)).
Catch totals are kept in the scene (`totalFishCaught`, `totalValue`, `caughtFish[]`) and then recomputed in
`VillageScene`.

- [ ] One `FishingSession` object (catch list, bucket capacity, area) created on scene start; everything else derives from it.
- [ ] `totalValue`, `fishCaught` and bucket weight should be derived (`sum`/`length`), not stored counters.

### 1.4 Managers are tightly coupled through untyped string events — [ARCH]

`HookManager` owns the boat, `FishManager` holds a `HookManager` reference to do collision, the scene listens for
`"fishCaught"` / `"bucketFull"` with `any` payloads ([FishingScene.ts:180-234](../src/phaser/scenes/FishingScene.ts#L180-L234)).

- [ ] Split responsibilities: `Boat`, `Hook`, `FishSchool`, `World`, `CollisionSystem`, `Hud`. Collision belongs to the scene/system, not `FishManager`.
- [ ] Replace string events with a typed event map (e.g. `mitt<Events>()` or a typed wrapper over `Phaser.Events.EventEmitter`).
- [ ] The `eventListenersSet` + `off()`-then-`on()` dance ([FishingScene.ts:180-202](../src/phaser/scenes/FishingScene.ts#L180-L202)) goes away once listeners are registered in `create` and removed on `SHUTDOWN`.

### 1.5 Units are inconsistent (pixels vs. metres) — [BUG] [ARCH]

The 10 px = 1 m ratio is a magic number repeated in:
[HookManager.ts:294](../src/phaser/managers/HookManager.ts#L294), [FishManager.ts:47-48,77-78](../src/phaser/managers/FishManager.ts#L47-L48),
[UIManager.ts:79](../src/phaser/managers/UIManager.ts#L79), [WaterManager.ts:46](../src/phaser/managers/WaterManager.ts#L46),
[FishingScene.ts:271](../src/phaser/scenes/FishingScene.ts#L271).
`RockGenerationSettings.depthLimit` is commented as "pixels" ([GameTypes.ts:10](../src/phaser/types/GameTypes.ts#L10)) but treated as metres.
`AREA_SYSTEM_README.md` calls the limit "1000m" — that's 10,000 px of scrolling at the current scale.

- [ ] Define `PX_PER_METER` once; config is always in metres, and there's a single `toPx()`/`toMeters()` pair.
- [ ] Revisit the depth limits for gameplay (1000–3000 m is very deep at this scale).

### 1.6 Hard-coded resolution everywhere — [ARCH]

`800`, `600`, `400`, `100`, `700` are literal throughout (world width, centre, play bounds, UI positions).

- [ ] `GAME_WIDTH`/`GAME_HEIGHT` constants; UI positioned from `this.scale` / camera; play bounds derived from world-gen walls.

### 1.7 Misc engine config — [DEBT]

- [ ] Arcade physics is enabled but never used ([main.ts:15-17](../src/phaser/main.ts#L15-L17)) — remove it, or actually use it for collisions.
- [ ] No Boot/Preload scene; `FishingScene.preload` loads assets on every entry (it's cached, but there's no loading UI and no single asset manifest).
- [ ] Animations are created in `FishingScene.create()` on every entry, so Phaser logs `Animation key exists` each time ([FishingScene.ts:130-150](../src/phaser/scenes/FishingScene.ts#L130-L150)). Create them once in Boot.
- [ ] `resetScene()` removes a `"waterGradient"` texture that no longer exists ([FishingScene.ts:68-70](../src/phaser/scenes/FishingScene.ts#L68-L70)).

---

## 2. Controls & hook physics

### 2.1 Physics is frame-rate dependent — [BUG] (high)

`DAMPING = 0.85` is applied **per frame** ([HookManager.ts:250-251, 266-267](../src/phaser/managers/HookManager.ts#L250-L251)),
while forces and gravity are scaled by `dt`. Terminal velocity and "feel" change with refresh rate: at 144 Hz the hook
is much more damped than at 60 Hz.

- [ ] Use exponential damping `v *= Math.pow(DAMPING, dt * 60)` or `v *= Math.exp(-k * dt)`, inside a fixed timestep (§1.1).
- [ ] Use the `delta` passed to `update(time, delta)` rather than `scene.game.loop.delta` ([HookManager.ts:211](../src/phaser/managers/HookManager.ts#L211), [FishManager.ts:145](../src/phaser/managers/FishManager.ts#L145)).

### 2.2 Cast tween fights itself — [BUG]

The cast tween animates `x`/`y` with `Power2.easeInOut` **and** overwrites `x`/`y` in `onUpdate` using linear
`tween.progress` ([HookManager.ts:102-123](../src/phaser/managers/HookManager.ts#L102-L123)). The easing is effectively
discarded. Pick one: drive a dummy `t` value with the ease and compute the arc from it.

### 2.3 Clicks bleed through UI — [BUG]

`HookManager` listens to scene-wide `pointerdown` ([HookManager.ts:67](../src/phaser/managers/HookManager.ts#L67)), so
clicking the "🏠 Village" button also casts/reels the hook. Any future HUD buttons will have the same problem.

- [ ] Ignore pointer events that hit an interactive UI object (check `currentlyOver`), or put the HUD in its own scene/DOM layer.

### 2.4 Control scheme is mouse-only and implicit — [GAP]

- [ ] "Move mouse to guide hook" doesn't work on touch (no hover). Decide on touch support (drag-to-steer?).
- [ ] No keyboard/gamepad alternative for steering or reeling.
- [ ] When the pointer leaves the canvas, `activePointer` keeps its last position and the hook keeps steering towards it.
- [ ] Introduce a small input abstraction (`steerX`, `steerY`, `castPressed`, `reelPressed`) so controls can be remapped and tested.

### 2.5 Hook rules — [BUG]

- [ ] `canCatchFish()` only checks the bucket _before_ hooking, so the last fish can overflow capacity (UI then turns red) ([HookManager.ts:336-338](../src/phaser/managers/HookManager.ts#L336-L338)). Decide on a rule — reject, or allow overflow with a penalty — and enforce it.
- [ ] Each click with a full bucket spawns another stacked "Bucket is Full!" notification ([HookManager.ts:69-70](../src/phaser/managers/HookManager.ts#L69-L70), [FishingScene.ts:240-261](../src/phaser/scenes/FishingScene.ts#L240-L261)). Debounce it, or reuse one notification.
- [ ] Pressing ESC / Village mid-reel throws away the hooked fish silently.
- [ ] `HookManager.reset()` calls `scene.tweens.killAll()`, which kills unrelated UI tweens ([HookManager.ts:348](../src/phaser/managers/HookManager.ts#L348)). (It's never called today.)
- [ ] `adjustPhysics()` mutates `readonly` fields via `as any` ([HookManager.ts:362-380](../src/phaser/managers/HookManager.ts#L362-L380)). Move tunables into a config object (and expose them in a debug panel if useful).
- [ ] Mouse world point is computed twice per frame ([HookManager.ts:214-221](../src/phaser/managers/HookManager.ts#L214-L221)).

### 2.6 Camera — [DEBT]

- [ ] Camera hard-locks to the hook every frame ([FishingScene.ts:283](../src/phaser/scenes/FishingScene.ts#L283)). Use `startFollow(hook, true, 0, lerpY)` with bounds instead, for smoothing.
- [ ] `setDeadzone` / `setFollowOffset` in `setupCamera()` do nothing because the camera never follows ([FishingScene.ts:172-178](../src/phaser/scenes/FishingScene.ts#L172-L178)). The comment there describes a 600 px world, which is wrong.
- [ ] At rest, half the screen is sky because the camera is centred on the rod tip.

---

## 3. Fish system

### 3.1 Species selection is biased — [BUG]

`selectSpeciesByChance` walks the rules **in array order** and returns the first that passes `Math.random() < spawnChance`
([FishManager.ts:122-137](../src/phaser/managers/FishManager.ts#L122-L137)). The first-listed species dominates; a rule's
real probability depends on its position. When nothing passes, there's a flat 10% fallback, otherwise _no fish spawns_.
In the live test, herring (listed first, 0.6) made up 8 of the 13 fish spawned in Shallow Waters. Dropped spawns are
rare in areas with many rules (13/13 succeeded in Shallow Waters, 9/11 in Coral Reef). They matter more for
sparse rule lists, and near species depth boundaries.

- [ ] Replace with weighted random selection (`spawnChance` → `weight`), filtered by the spawn point's actual depth.
- [ ] Pick the spawn depth first, then choose from the species valid _at that depth_. Today eligibility is checked against the whole 1200 px chunk, then the depth is clamped.

### 3.2 Fish behaviour — [BUG] [DEBT]

- [ ] All fish bob in phase: the phase seed is `id.charCodeAt(0)`, which is always `'f'` from `"fish_N"` ([Fish.ts:45](../src/phaser/entities/Fish.ts#L45)). Store a random phase per fish.
- [ ] Fish turn around at hard-coded `x=100/700`, not at the rock walls ([Fish.ts:53-56](../src/phaser/entities/Fish.ts#L53-L56)). In narrow areas they swim through rock; in wide ones they never use the edges.
- [ ] Fish spawn X is `100..700` regardless of the walls ([FishManager.ts:139-142](../src/phaser/managers/FishManager.ts#L139-L142)), so fish can spawn inside rock.
- [ ] No reaction to the hook (attraction, fleeing, bite chance). Catching is pure AABB overlap — fine for a prototype, but it's the core loop.
- [ ] `Fish` keeps both a `FishData` copy _and_ the sprite position; `data.height` and `data.spawned` are never used ([FishManager.ts:102,105](../src/phaser/managers/FishManager.ts#L102)).

### 3.3 Collision — [BUG]

- [ ] Fish hitbox = `sprite.getBounds()` of the full 128×128 frame, transparent padding included ([Fish.ts:64-66](../src/phaser/entities/Fish.ts#L64-L66)). The hitbox is much larger than the visible fish. Use an explicit per-species hitbox.
- [ ] Collision runs _before_ fish move each frame ([FishManager.ts:148-153](../src/phaser/managers/FishManager.ts#L148-L153)), so it's always one frame stale.

### 3.4 Performance — [LEAK]

- [ ] Fish are never despawned. Every fish ever generated stays in the map and is updated every frame. Cull/pool fish more than ~1 screen above or below the camera, or generate them in chunks and unload chunks.

### 3.5 Weight/value model — [DEBT] (design)

- [ ] Weight is linear in sprite pixel width (`size * 0.04`) ([FishManager.ts:88-90](../src/phaser/managers/FishManager.ts#L88-L90)). Real fish scale roughly with length³. Define `minWeightKg`/`maxWeightKg` per species and derive visual size from weight (or vice versa) with a curve.
- [ ] Value is rounded in three different places (catch, UI notification, village). Round once, at catch time.

---

## 4. World generation (rocks / terrain)

### 4.1 No collision with terrain — [BUG] [GAP]

The hook and fish pass straight through the rock walls. The play area is a static `100..700` clamp in four
places ([HookManager.ts:88,226,278-284](../src/phaser/managers/HookManager.ts#L278-L284), [FishManager.ts:141](../src/phaser/managers/FishManager.ts#L141), [Fish.ts:53-56](../src/phaser/entities/Fish.ts#L53-L56)),
unrelated to the actual walls (which range from ~10 px to ~125 px wide depending on area).

- [ ] Expose `world.getWallsAt(y): { left, right }` from the generator, and use it for hook clamping, fish spawning and fish turning.

### 4.2 Generation quality — [DEBT]

- [ ] `seededRandom` is `frac(sin(seed) * 10000)` ([MathUtils.ts:4-7](../src/phaser/utils/MathUtils.ts#L4-L7)). It's low quality and per-sample independent, so walls are white-noise jagged, not cave-like. Use a proper seeded PRNG (mulberry32 / sfc32) plus 1D value/simplex noise for smooth walls, with octaves for roughness.
- [ ] Seeds are `seed + depth*0.1`. Adjacent samples use near-identical seeds, and left/right differ only by a `+1000` offset.
- [ ] `RockGenerationSettings.seed` and `FishingArea.seed` are duplicated; only the rock one is used.
- [ ] Fish placement uses `Math.random`/`Phaser.Math` (unseeded), so areas aren't reproducible. Seed fish too if you want deterministic areas.

### 4.3 Rendering cost — [LEAK]

- [ ] `drawRocks()` clears and redraws the **entire** wall polygon (every point from the surface down) **every frame** ([FishingScene.ts:308](../src/phaser/scenes/FishingScene.ts#L308), [RockManager.ts:56-84](../src/phaser/managers/RockManager.ts#L56-L84)). The point arrays grow without bound. Draw once per generated chunk (one Graphics or baked texture per chunk), and destroy off-screen chunks.

---

## 5. Graphics & rendering

### 5.1 Depth/layering is broken — [BUG]

Boat, hook, line, rocks, fish **and** HUD text all use `setDepth(100)` ([UIManager.ts:29,39,49](../src/phaser/managers/UIManager.ts#L29), [HookManager.ts:50,60,63](../src/phaser/managers/HookManager.ts#L50), [Fish.ts:24](../src/phaser/entities/Fish.ts#L24), [RockManager.ts:22](../src/phaser/managers/RockManager.ts#L22), [FishingScene.ts:94](../src/phaser/scenes/FishingScene.ts#L94)).
Draw order among them is creation order, so fish created later draw over the HUD.

- [ ] Define a `Layer` enum (`Sky, Water, Terrain, Fish, Hook, Boat, DepthFog, Hud, Modal`) and use it everywhere. Better still, put the HUD in a separate scene or DOM.

### 5.2 Depth darkening is a full-screen tint — [BUG] (visual)

`WaterManager` darkens a single 800×50,000 black rectangle uniformly, based on _hook_ depth ([WaterManager.ts:32-53](../src/phaser/managers/WaterManager.ts#L32-L53)).
Because rocks/fish/boat sit above it, only the flat water colour darkens; fish and rocks stay fully lit at 500 m.
The max-darkness depth (`5000` px) is hard-coded rather than per-area.

- [ ] Put a darkness layer _above_ terrain/fish, alpha keyed to camera depth, per-area `clarity`. Alternatively use a vertical gradient texture, or Phaser's Light2D for a "lantern on the hook" effect (a nice gameplay hook for deep areas).
- [ ] The 50,000 px water rectangle ([WaterManager.ts:27](../src/phaser/managers/WaterManager.ts#L27)) isn't needed: set the camera background colour, or use a screen-space rectangle (`setScrollFactor(0)`).
- [ ] `waterSurface` Graphics is created and never drawn ([WaterManager.ts:17](../src/phaser/managers/WaterManager.ts#L17)). There's no visible surface or waves, even though the boat bobs on a wave function.

### 5.3 Sprites & art pipeline — [DEBT]

- [ ] All 10 species use the cod sprite with `setTint()` ([Fish.ts:18-34](../src/phaser/entities/Fish.ts#L18-L34)). Tint multiplies, so light colours (Whiting `0xF5F5DC`) barely change and dark ones (Tuna `0x191970`) turn nearly invisible on dark water. Each species needs its own sprite, or at least a greyscale base sprite for tinting.
- [ ] `pixelArt: true`, but fish are scaled by arbitrary non-integer factors (e.g. 30/128 ≈ 0.23) → nearest-neighbour shimmer/aliasing. Author fish at their display sizes, or use integer scales only.
- [ ] Mixed styles: pixel-art sprites next to vector `Graphics` rocks, an 8×8 grey rectangle as the hook ([HookManager.ts:52-58](../src/phaser/managers/HookManager.ts#L52-L58)), Arial text and emoji (`🏠`, `🔒`, `✓`). Emoji rendering differs per OS. Pick a pixel font and an icon set.
- [ ] `max-idle.png` is loaded under the key `boat_idle`. Rename the assets to match what they are.
- [ ] `src/assets/backgrounds/sky1.jpg` (1920×960) is unused.
- [ ] The rod-tip offset (`ROD_OFFSET_X/Y = 104/-27`) is tied to the sprite at 2× scale ([HookManager.ts:20-21](../src/phaser/managers/HookManager.ts#L20-L21)). Store it with the sprite metadata.

### 5.4 Fishing line — [GAP]

- [ ] The line is a straight segment ([HookManager.ts:301-307](../src/phaser/managers/HookManager.ts#L301-L307)). A slack/tension curve (quadratic Bézier sagging by velocity) is cheap and adds a lot of feel.

---

## 6. UI / HUD / menus

### 6.1 Decide where UI lives — [ARCH] (decision needed)

The project ships React + Redux, but React only renders a debug panel. All menus are hand-laid-out Phaser
rectangles and text (~800 lines across `VillageScene`, `ShopScene`, `UIManager`), with duplicated button code and no
layout system.

- **Option A (recommended):** Phaser renders only the fishing world. Village, Shop, Results and HUD are React components overlaid on the canvas, reading the store directly. You get real layout, scrolling lists, accessibility, and much less code.
- **Option B:** Drop React/Redux entirely, stay all-Phaser, and build a small reusable UI kit (`Button`, `Panel`, `List`, `Modal` with input blocking).

Either way, delete the current duplicated widget code.

### 6.2 Fishing HUD (`UIManager`) — [BUG]

- [ ] `statsText` is declared but never created. `updateStats()` and `destroy()` would throw if called ([UIManager.ts:9,93-95,148](../src/phaser/managers/UIManager.ts#L93-L95)).
- [ ] The catch notification's fish icon is always grey: it reads `fishInfo.species?.color`, but `getDisplayInfo()` has no `species` field ([UIManager.ts:110](../src/phaser/managers/UIManager.ts#L110), [Fish.ts:84-91](../src/phaser/entities/Fish.ts#L84-L91)).
- [ ] Children are looked up by index (`container.list[1]`, `[3]`) ([UIManager.ts:106-108](../src/phaser/managers/UIManager.ts#L106-L108)). Keep typed references.
- [ ] `updateInstructions` / `updateBucket` / `updateDepth` call `setText` every frame even when nothing changed. Only update on change.
- [ ] `showFishCaught(fishInfo: any)` — type it.
- [ ] Bucket max is shown from `GAME_CONSTANTS`, not the player's bucket upgrade (§8.1).

### 6.3 Village results modal — [BUG] (high)

[VillageScene.ts:215-343](../src/phaser/scenes/VillageScene.ts#L215-L343)

- [ ] **Clicks fall through the modal.** The modal background isn't interactive, so clicking anywhere on it hits the menu buttons underneath. The Shop button at y=180 sits under the fish list, and Fishing Boat at y=440–520 sits around the Continue button. Fishing results are cleared from Redux as soon as the modal opens ([:226](../src/phaser/scenes/VillageScene.ts#L226)), and gold is only added on Continue ([:324](../src/phaser/scenes/VillageScene.ts#L324)). So a misclick **loses all the gold from the trip**.
  - Fix: credit gold when the trip ends (in the reducer), and treat the modal as display-only. Make the modal block input (interactive full-screen backdrop).
- [ ] The fish list has no scrolling or summarising. Rows are `200 + i*30`, so more than ~8 fish overflow into the total text and off the panel. Group by species ("Herring ×4 — 3.2 kg — 16 g").
- [ ] `setFishingResults()` and `updateGoldDisplay()` are unused ([:345-354](../src/phaser/scenes/VillageScene.ts#L345-L354)).

### 6.4 Village menu — [DEBT]

- [ ] The "Fishing Boat" button starts `FishingScene` without updating `currentScene` in Redux, so the debug panel says `VillageScene` while you're fishing ([VillageScene.ts:116](../src/phaser/scenes/VillageScene.ts#L116)). (This disappears if the scene is derived rather than stored, §7.)
- [ ] There's no area selection. Areas can only be changed via a compile-time constant (§9.3).
- [ ] The gold label background rectangle is placed by guesswork and doesn't line up with the text ([VillageScene.ts:199-201](../src/phaser/scenes/VillageScene.ts#L199-L201)). The same applies in the Shop ([ShopScene.ts:119-121](../src/phaser/scenes/ShopScene.ts#L119-L121)).
- [ ] The background grid code is copy-pasted between Village and Shop.

### 6.5 Shop — [DEBT]

- [ ] The category list and display names are defined three times ([ShopScene.ts:125-132, 229, 378-387](../src/phaser/scenes/ShopScene.ts#L125-L132)).
- [ ] `selectCategory` finds children via `getAt(0)` / `getAt(1)` casts.
- [ ] The whole item list is rebuilt on every purchase, which works but is fragile. It should be driven by state.
- [ ] The "Purchased X!" toast at y=100 overlaps the category bar at y=120, and stacks on repeated purchases.
- [ ] Gold is rounded in Village but not in Shop (inconsistent formatting). Use one `formatGold()`.
- [ ] Bonus text (e.g. "+25% casting distance") describes effects that don't exist (§8.1).

---

## 7. State management (Redux + bridge)

### 7.1 `phaserBridge` — [ARCH] [BUG]

[phaserBridge.ts](../src/store/phaserBridge.ts)

- [ ] A singleton class wrapping a module-level singleton store adds nothing. Every method wraps its call in `try/catch` and `console.error`s, swallowing real bugs, and checks `state && state.game && …` on a store that is always defined.
- [ ] `subscribe()` uses **one shared** `updateTimeout` for all subscribers ([:164-183](../src/store/phaserBridge.ts#L164-L183)). With two subscribers (which happens, thanks to §1.2) one callback cancels the other. The `setTimeout(16)` "debounce" also makes UI lag a frame behind state.
- [ ] `cleanup()` clears that shared timeout for everyone, and is only "called" from dead `shutdown()` methods.
- [ ] The default inventory is duplicated twice in the bridge, plus once in the slice.
- [ ] `setFishingResults` silently refuses empty results with a `console.warn`.

**Fix:** delete the bridge. Phaser code imports `store`, uses `store.getState()` with selectors, dispatches actions, and
subscribes with a proper unsubscribe on `SHUTDOWN`. Alternatively, use a lighter store (Zustand/Valtio) if you pick UI Option B.

### 7.2 Slice design — [ARCH] [BUG]

[gameSlice.ts](../src/store/gameSlice.ts)

- [ ] `purchaseUpgrade` takes `cost` and `level` from the caller ([:58-62](../src/store/gameSlice.ts#L58-L62)). Validation lives in the bridge, and it allows skipping tiers. The reducer should take `{ category }`, look up the next tier's cost from `SHOP_ITEMS`, and reject the purchase if the player can't afford it.
- [ ] `updateGold` (absolute set) shouldn't exist for gameplay code.
- [ ] `showFishingResultsModal` is never read. `currentScene` is UI routing state, which belongs in a router or UI slice (or should be derived), not hand-synced from scenes.
- [ ] `fishingResults` acts as a cross-scene mailbox. Replace it with a `tripCompleted(catch)` action that credits gold, records stats/museum entries, and stores `lastTrip` for display.
- [ ] Starting gold is `1000` ([:38](../src/store/gameSlice.ts#L38)), which looks like a debug value. Make it a config constant (and a dev cheat).
- [ ] `ignoredActions: ['persist/PERSIST', ...]` refers to redux-persist, which isn't installed ([store/index.ts:13](../src/store/index.ts#L13)).
- [ ] `PlayerInventory` is imported from `phaser/types/ShopTypes`, so the store depends on the Phaser folder. Move domain types to `src/game/` (shared, engine-agnostic).

---

## 8. Gameplay, economy & progression

### 8.1 Upgrades have no effect — [BUG] (high)

None of the five upgrade categories are read by gameplay code:

- **Bucket:** capacity is always `GAME_CONSTANTS.BUCKET_MAX_WEIGHT = 10` ([GameConstants.ts:12](../src/phaser/config/GameConstants.ts#L12)), though the shop sells 5/10/20/35/∞ kg. Level 1 says "5 kg" but you get 10.
- **Rod:** "casting distance" — there's no cast-distance mechanic.
- **Line:** "line strength" — there's no tension/snap mechanic.
- **Hook:** "effectiveness" — catching is a guaranteed overlap.
- **Boat:** "travel speed" / area access — there's no travel or area selection.

- [ ] Make `SHOP_ITEMS` tiers carry **numeric stats** (`bucketCapacityKg`, `maxDepthM`, `lineStrengthKg`, …) instead of free-text `bonus` strings, and derive the bonus text from them.
- [ ] Decide which mechanics are real. A good minimal set: bucket = capacity, line = max depth, hook = hitbox/bite chance, boat = area unlocks.

### 8.2 Core loop gaps — [GAP]

- [ ] There's no fail state, tension or skill element when reeling. A fish is caught the instant the hook touches it, and it's reeled in automatically.
- [ ] There's no reason to go deeper beyond value per kg, and no risk.
- [ ] Areas exist in config but are inaccessible in-game.
- [ ] Museum and Workshop are placeholder menu entries.

### 8.3 Balance knobs scattered — [DEBT]

Tuning values live in `GameConstants`, `HookManager` private readonlies, `FishManager` literals (0.04, 0.8–1.2,
0.9–1.1, fallback 0.1, buffer 400), `RockManager` (buffer 600), and `WaterManager` (5000, 0.9). Consolidate them into
one `tuning.ts`.

### 8.4 Persistence — [GAP]

- [ ] No save. Persist the store (gold, upgrades, unlocks, stats) to `localStorage` with a schema version and migration. redux-persist, or a 20-line custom subscriber.

---

## 9. Config & data

### 9.1 Types are bypassed — [DEBT]

- [ ] `FishAreaSettings` entries are cast `as FishGenerationSettings` while missing the required `spawnPadding` ([FishSettings.ts:52](../src/phaser/config/FishSettings.ts#L52), etc.). Use `satisfies`. `spawnPadding` is never used anyway, so delete it.
- [ ] All IDs are bare `string`: `speciesId: 'atlantic_cod'`, area keys, `CURRENT_TEST_AREA`. A typo silently spawns nothing ([FishManager.ts:64-74](../src/phaser/managers/FishManager.ts#L64-L74) does a linear search over `FISH_SPECIES` matching the lowercase `id` against the UPPERCASE keys). Key records by the ID itself and derive `type SpeciesId = keyof typeof FISH_SPECIES` with `as const satisfies Record<…>`.
- [ ] `FishAreaSettings[currentArea.id as keyof typeof FishAreaSettings]` with a runtime fallback ([FishingScene.ts:160-167](../src/phaser/scenes/FishingScene.ts#L160-L167)). With typed IDs this lookup can't fail.

### 9.2 Duplicated or dead fields — [DEBT]

- [ ] `FishingArea.fishDensity` is unused; `FishAreaSettings[...].density` is the one used.
- [ ] `FishingArea.seed` duplicates `rockSettings.seed`.
- [ ] `RockGenerationSettings.gradientStartColor` is unused (leftover from the removed gradient).
- [ ] `depthLimit` is a gameplay rule stored under "rock settings".
- [ ] Merge `AreaSettings` + `FishAreaSettings` + `RockSettings` into one `areas.ts` with one entry per area (visuals, terrain, spawn table, depth limit, unlock requirement).
- [ ] `SHOP_ITEMS` (data) lives in `types/ShopTypes.ts`; the `ShopItem` interface there is unused.
- [ ] The `CaughtFish` interface is defined three times with different shapes ([FishingScene.ts:16](../src/phaser/scenes/FishingScene.ts#L16), [VillageScene.ts:12](../src/phaser/scenes/VillageScene.ts#L12), [gameSlice.ts:6](../src/store/gameSlice.ts#L6)). `value` and `totalValue` are always equal.

### 9.3 Area switching — [BUG] [DEBT]

- [ ] The area is a compile-time constant `CURRENT_TEST_AREA` ([AreaSettings.ts:8](../src/phaser/config/AreaSettings.ts#L8)). Pass `areaId` via `scene.start('FishingScene', { areaId })` and read it in `init`.
- [ ] `FishingScene.updateAreaSettings()` is never called, and it's broken: `WaterManager.updateAreaSettings` creates a _new_ 50,000 px water rect and fog rect without destroying the old ones ([WaterManager.ts:55-63](../src/phaser/managers/WaterManager.ts#L55-L63)), and it doesn't reset the hook. Delete it; restarting the scene with new data is simpler.
- [ ] `AreaTester` is never imported, so `window.AreaTester` (documented in the README) doesn't exist ([AreaTester.ts:74-76](../src/phaser/utils/AreaTester.ts#L74-L76)).

---

## 10. React shell & app bootstrap

- [ ] **StrictMode double-mount:** in dev, the effect runs → `initGame()` → cleanup `destroy(true)` → `initGame()` again ([App.tsx:10-23](../src/react/App.tsx#L10-L23)). Phaser's destroy is deferred to the next frame, so two games briefly share `#game-container`. Pass the container via a `ref` rather than an id string, and guard against or await destruction.
- [ ] The game container is fixed at `800×600px` while Phaser uses `Scale.FIT` ([App.tsx:41-43](../src/react/App.tsx#L41-L43), [main.ts:19-22](../src/phaser/main.ts#L19-L22)), so scaling never happens. Let the container fill the viewport and let Phaser fit inside it.
- [ ] The Redux debug panel (`GameStateDisplay`) always renders, including in production builds ([App.tsx:46](../src/react/App.tsx#L46)). Gate it behind `import.meta.env.DEV` or a toggle key.
- [ ] `App.css` is unused Vite boilerplate; `import React` in `App.tsx` is unused.
- [ ] The favicon `max.ico` is declared as `type="image/svg+xml"` ([index.html:5](../index.html#L5)).
- [ ] `gameRef` uses the global `Phaser` namespace type without importing it.

---

## 11. Tooling, build & code quality

- [ ] **Lint fails** — 10 errors (`no-explicit-any` ×7, unused vars ×3). Fix them, then turn on type-aware rules (`recommendedTypeChecked`).
- [ ] `noUnusedLocals` / `noUnusedParameters` were switched **off** to silence warnings ([tsconfig.app.json:20-21](../tsconfig.app.json#L20-L21)). Turn them back on.
- [ ] The Vite alias `phaser → phaser/dist/phaser.js` ([vite.config.ts:9](../vite.config.ts#L9)) forces the prebuilt UMD bundle. Check whether it's still needed with Phaser 3.90's ESM build. Either way, consider `build.rollupOptions.output.manualChunks` to split Phaser into its own chunk.
- [ ] There are no tests. Add Vitest (§1.1).
- [ ] There's no CI. Add a GitHub Action: `npm ci && npm run lint && npx tsc -b && npm test && npm run build`.
- [ ] Add Prettier (or similar). Formatting is inconsistent: semicolons and indentation vary between files.
- [ ] Remove the `// src/...` path header comments on every file.
- [ ] Logging: there's lots of `console.log` in hot paths (every catch, every results check, depth limit). Use a small `debug()` helper gated by a flag.
- [ ] Dependencies are a few minor versions behind (`npm outdated`). Bump them while you're rewriting.

---

## 12. Dead code to delete

| What                                                                                                   | Where                                                                     |
| ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| `setRockSettings` (deprecated stub)                                                                    | [FishingScene.ts:314-317](../src/phaser/scenes/FishingScene.ts#L314-L317) |
| `updateAreaSettings` chain (scene + 3 managers)                                                        | §9.3                                                                      |
| `getFishingStats`, `getFishCountBySpecies`, `getAllFish`, `getFishCount`, `removeFish`                 | FishingScene / FishManager                                                |
| `getCurrentRockSettings` import (unused)                                                               | [FishingScene.ts:8](../src/phaser/scenes/FishingScene.ts#L8)              |
| `adjustPhysics`                                                                                        | [HookManager.ts:362-380](../src/phaser/managers/HookManager.ts#L362-L380) |
| `HookManager.reset()`                                                                                  | [HookManager.ts:345-354](../src/phaser/managers/HookManager.ts#L345-L354) |
| `UIManager.updateStats` / `statsText`                                                                  | [UIManager.ts](../src/phaser/managers/UIManager.ts)                       |
| `WaterManager.reset()`, `waterSurface`                                                                 | [WaterManager.ts](../src/phaser/managers/WaterManager.ts)                 |
| `RockManager.redrawRocks()` (just calls `drawRocks`)                                                   | [RockManager.ts:102-104](../src/phaser/managers/RockManager.ts#L102-L104) |
| Scene `shutdown`/`pause`/`resume`/`destroy` methods                                                    | §1.2                                                                      |
| `VillageScene.setFishingResults`, `updateGoldDisplay`                                                  | §6.3                                                                      |
| `ShopItem` interface, `spawnPadding`, `FishData.height`/`spawned`, `gradientStartColor`, `fishDensity` | §9                                                                        |
| `"waterGradient"` texture removal                                                                      | [FishingScene.ts:68-70](../src/phaser/scenes/FishingScene.ts#L68-L70)     |
| `AreaTester` (or turn it into a real dev console)                                                      | [AreaTester.ts](../src/phaser/utils/AreaTester.ts)                        |
| `App.css`, `sky1.jpg` (unless you plan to use it)                                                      |                                                                           |

---

## 13. Documentation

- [ ] `README.md` is the unmodified Vite template. Replace it with: what the game is, how to run it, the project layout, and controls.
- [ ] `src/phaser/config/AREA_SYSTEM_README.md` is largely fiction. It documents fields that don't exist (`waterClarity`, `currentStrength`, `temperature`, `difficulty`, `requiredLevel`, `fishVariety`), fish species that don't exist (Grouper, Anglerfish, …), and a console API that isn't registered. Delete it, or rewrite it after §9.
- [ ] Add a short `docs/architecture.md` once the new structure lands (sim/view split, state ownership, scene flow).

---

## 14. Proposed target structure

```
src/
  main.tsx                 # React root
  app/                     # React UI (if Option A): Village, Shop, Results, Hud, DebugPanel
  state/                   # store, slices (player, progression), persistence, selectors
  game/                    # engine-agnostic domain logic — unit tested
    config/                # areas.ts, species.ts, shop.ts, tuning.ts (typed IDs, metres)
    sim/                   # hookSim.ts, fishSim.ts, worldGen.ts, collision.ts, rng.ts
    session.ts             # FishingSession (catch list, capacity, derived totals)
    units.ts               # PX_PER_METER, toPx/toMeters
  phaser/
    createGame.ts
    scenes/                # BootScene (assets+anims), FishingScene (thin: wires sim ↔ views)
    views/                 # BoatView, HookView, LineView, FishView (pooled), TerrainChunkView, DepthFog
    input/                 # InputController (pointer/touch/keyboard → intents)
    layers.ts              # depth constants
```

Scene flow: `Boot → (React Village/Shop UI) → FishingScene({ areaId, loadout }) → dispatch(tripCompleted) → back to Village UI`.

---

## 15. Browser test results (2026-11-29)

I ran the game in Chrome (`npm run dev`, 144 Hz display) and inspected the live scene via the dev console.

### 15.1 Confirmed in the running game

| Plan item                         | What was observed                                                                                                                                                                                                                                                                              |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| §2.1 Frame-rate dependent physics | Live hook after 1 s at 144 fps: x 200→328, sank 68 px. A replay of the exact `updateHookMovement` math reproduces that number and gives the other rates: **60 fps → sinks 155 px, x→444; 30 fps → sinks 278 px, x→565; 240 fps → 42 px**. The game plays ~2.3× faster at 60 Hz than at 144 Hz. |
| §3.1 Spawn order bias             | Herring 8 / whiting 3 / cod 1 / flounder 1 in the first chunk of Shallow Waters.                                                                                                                                                                                                               |
| §3.3 Hitbox includes padding      | `getBounds()` is always square (`width × width`), although fish are drawn ~0.3–0.6× as tall.                                                                                                                                                                                                   |
| §5.1 Fish draw over HUD           | All 25 fish sprites sit after the HUD texts in the display list. A fish parked under "Depth:" visibly covers the label. (The boat does **not** cover the HUD; it's created before the UI.)                                                                                                     |
| §5.2 Depth fog                    | At 457 m the water is ~82% black, while rocks and fish stay fully lit.                                                                                                                                                                                                                         |
| §4.2 White-noise walls            | Walls are visibly sawtooth (very obvious in Coral Reef).                                                                                                                                                                                                                                       |
| §4.1 Walls vs. hard-coded bounds  | Coral Reef left wall spans x 59–122, but hook/fish clamp at 100, so up to ~20 px inside rock.                                                                                                                                                                                                  |
| §2.5 Bucket overflow              | Bucket reached **12.0/10.0 kg** (shown in red).                                                                                                                                                                                                                                                |
| §2.5 Stacked notifications        | 3 clicks on a full bucket → 3 overlapping "Bucket is Full!" texts.                                                                                                                                                                                                                             |
| §2.3 Clicks bleed through UI      | Clicking "🏠 Village" also fired the hook's pointer handler (a `bucketFull` event was emitted).                                                                                                                                                                                                |
| §6.3 Results modal loses gold     | Clicking the fish list (over the hidden Shop button) went straight to the Shop. **The 158 g catch was lost**, gold stayed 1000 and results were cleared.                                                                                                                                       |
| §6.3 List overflow                | 12 small fish: rows overlap the total and the Continue button, and spill below the panel.                                                                                                                                                                                                      |
| §6.2 Grey catch icon              | The notification icon is `0x808080` for every species.                                                                                                                                                                                                                                         |
| §1.2 Subscription leak            | After 5 Village/Shop entries: 5 active store subscriptions, 0 removed.                                                                                                                                                                                                                         |
| §6.4 `currentScene` wrong         | The debug panel reads `VillageScene` throughout fishing.                                                                                                                                                                                                                                       |
| §9.3 `updateAreaSettings` leak    | Calling it once doubled the 50,000 px water/fog rectangles (2 → 4).                                                                                                                                                                                                                            |
| §1.7 Animation warnings           | `AnimationManager key already exists: boat-idle` / `cod-swimming` on every fishing entry.                                                                                                                                                                                                      |
| §10 StrictMode double init        | "Phaser v3.90.0" banner logged twice, and the Village scene ran twice on load. Only one canvas survives.                                                                                                                                                                                       |
| §10 No scaling                    | At a 680×351 viewport the canvas stays 800×600 at (-58,-122): the HUD and Village button are cropped off-screen with no scrolling, and the debug panel covers the game.                                                                                                                        |
| §6.5 Shop layout                  | The "Purchased …!" toast covers the category tabs.                                                                                                                                                                                                                                             |
| §8.1 Upgrades unused              | After buying Reinforced Rod (−100 g) nothing changes. The Bucket Lv1 tier says "5 kg" while the HUD shows 10 kg.                                                                                                                                                                               |
| Depth limit                       | Works: the hook auto-reels at 1000 m in Shallow Waters.                                                                                                                                                                                                                                        |

### 15.2 New issues found in the browser

**Gameplay / feel**

- [ ] **[BUG]** The reel tween is a fixed 800 ms regardless of distance ([HookManager.ts:138](../src/phaser/managers/HookManager.ts#L138)). From the 1000 m limit the camera whips ~10,000 px in 0.8 s. Scale duration with distance (cap it), or fade/cut the camera.
- [ ] **[DEBT]** Pacing: at 144 Hz the hook sinks at ~7 m/s, so reaching the 1000 m limit takes over 2 minutes of waiting. Revisit once §2.1 is fixed. Consider a hold-to-sink or "drop fast" control.
- [ ] **[DEBT]** In the `ready` state the hook is never re-anchored to the bobbing rod tip. It stays at a fixed y while the boat bobs ±4.5 px.

**Fishing scene visuals**

- [ ] **[BUG]** "Bucket is Full!" is drawn at a fixed (400, 250), directly over the penguin ([FishingScene.ts:242](../src/phaser/scenes/FishingScene.ts#L242)).
- [ ] **[DEBT]** At rest, the top ~half of the view is flat sky (the camera is centred on the rod tip). Combined with tiny fish (20–40 px, tinted brown/grey) and an 8 px grey hook, the screen reads as mostly empty.
- [ ] **[DEBT]** Coral Reef's palette (0x00BFFF sky, 0x00CED1 water, tomato-red rock) clashes strongly with the pixel-art boat. Do an art pass on the area palettes.

**Village / results modal**

- [ ] **[BUG]** The modal is semi-transparent, so the menu buttons show through it. The bottom of the "Fishing Boat" button sticks out below the modal frame, right under the Continue button.
- [ ] **[DEBT]** The "Fishing Results!" title (y=150) crowds the column headers (y=170).
- [ ] **[DEBT]** The gold label's background rectangle is offset from the text and shows as a separate pale box (Village and Shop).
- [ ] **[DEBT]** Low contrast: the green ✓ on the blue menu buttons, and the grey-on-grey text of the disabled Museum/Workshop entries.

**Shop**

- [ ] **[BUG]** Cost text runs into the status column: "2000g" touches the 🔒 icon, and "100g" touches the BUY button.
- [ ] **[BUG]** Row borders render only partially (some rows show only the right or bottom edge), so the list looks broken.
- [ ] **[DEBT]** Gold-yellow cost text (`#FFD700`) on the near-white panel, and the 11 px italic orange bonus text, are hard to read.

---

## 16. Suggested order of work

1. **Groundwork (½–1 day):** fix lint, re-enable `noUnused*`, add Prettier, Vitest and CI. Replace the README. Delete the dead code in §12.
2. **Decide the UI layer** (§6.1) and the store shape (§7). Write the new slices: `player` (gold, upgrades), `progression` (unlocked areas, stats), `lastTrip`. Add persistence.
3. **Config rewrite** (§9): one typed `areas.ts`, `species.ts` keyed by ID, `shop.ts` with numeric stats, `tuning.ts`, `units.ts`.
4. **Simulation core** (§1.1, §2.1, §3, §4): fixed timestep, hook sim with dt-correct damping, seeded RNG + smooth noise world gen with `getWallsAt(y)`, weighted spawns, culling, collision against walls. Unit test it all.
5. **Fishing scene rebuild** (§5): thin scene, views, layer constants, chunked terrain rendering, proper depth fog, camera follow, Boot scene for assets/anims.
6. **UI rebuild** (§6): HUD, results (credit-on-trip-end, grouped list), shop driven by state, area selection.
7. **Wire up upgrades** (§8.1) so every shop item changes gameplay.
8. **Then new gameplay:** reel tension/line snapping, fish AI, Museum, Workshop, art pass (per-species sprites, pixel font), audio.

---

## 17. Implementation status (branch `refactor/overhaul`, 2026-11-29)

The gameplay and UI layers were rewritten along the lines of §14 (UI Option A: React for all UI, Phaser for the
fishing world only). `npm run check` passes: type check, type-aware lint, Prettier, and 101 unit tests. A production
build succeeds, with Phaser split into its own chunk.

**Re-verified in Chrome after the rewrite:**

- **Physics:** fixed 60 Hz simulation with interpolation; frame-rate independence is covered by a unit test.
- **Lifecycle:**
  - One game instance under StrictMode.
  - No animation-key warnings.
  - Return-to-village does not cast.
  - Esc ends the trip.
- **Gold:** credited the moment a trip ends. The results screen is informational, blocks clicks, groups fish by species and scrolls with aligned columns.
- **Bucket:** never overflows. Full-bucket clicks produce one deduplicated notice plus a prompt, placed clear of the penguin. Fish that don't fit flee, with a "too heavy" notice.
- **Depth:** the limit is the line or area floor, whichever is shallower, and gives one notice.
  - The reel duration scales with distance.
  - Long reels fade the camera instead of whipping it.
- **Fish:**
  - Weighted spawns by depth.
  - Culled and respawned in chunks; live count stayed at most 24 in a long Abyssal Trench session.
  - Never inside rock (0 violations measured).
  - Bob phases vary, and fish are attracted to the hook.
- **Rendering:**
  - Smooth noise walls drawn once per chunk.
  - Fog darkens terrain and fish while the hook and line stay readable.
  - Fish are tinted from a greyscale base sheet, so species colours read correctly.
  - The HUD is DOM, so world objects can no longer draw over it.
- **Upgrades:** every shop upgrade now changes gameplay: rod = cast depth, line = max depth, hook = hitbox, bucket = capacity, boat = fishing grounds.
- **Persistence:** progress persists across reloads (versioned localStorage save).
- **Layout:** the 4:3 stage scales to any viewport without cropping (checked at 680×350 and 390×844).

**Deliberately deferred (new features or art, not fixes):**

- Per-species sprite art. All fish still share one sheet, now greyscaled and tinted.
- A pixel font. The UI uses one system serif stack.
- Fish Museum and Workshop. They show as "Coming soon".
- A reel-tension / line-snap minigame.
- Audio.
- Phase-specific fish AI beyond attraction and fleeing.
- Major-version upgrades. Phaser 4, Vite 8, ESLint 10 and TypeScript 7 are available; only in-range minor bumps were applied.
- Portrait phones get a very small UI. A "rotate your device" hint or a portrait layout would help.
- Abyssal Trench and Narrow Canyon walls are slightly steeper than the others. A longer `wavelengthM` in `areas.ts` would smooth them if wanted.

## 18. Pixel-art pass (branch `feat/pixel-art`, 2026-11-29)

Goal: one consistent low-res pixel look for the game **and** the menus, with the menus looking like a penguin
scribbled them in charcoal on wooden planks. How it works is in [architecture.md](architecture.md) (_Pixel-art
rendering_) and the art to draw is in [art-spec.md](art-spec.md).

Done:

- One 400 × 300 art-pixel grid for everything, upscaled by a whole number of device pixels (`pixelStage.ts`).
- Phaser renders into a 400 × 300 canvas; camera zoom 1/2 with forced sprite rounding and pixel-snapped scroll.
  The simulation, its units and its tests are unchanged.
- Fish: one pixel-exact texture per body length, shrunk from the cod sheet at boot with an area filter, a hard alpha
  edge and a 1 px outline (no more shrinking with nearest-neighbour). The hooked fish wriggles by flipping, not
  rotating.
- Hook: fixed-size pixel drawings (a larger one for the top hook tiers) and a dithered glow. Line, terrain outline
  and wave line are 1 art px.
- Menus: rebuilt in `--px` units with pixel fonts (Tiny5 / Pixelify Sans), plank panels in nailed frames, a plank wall,
  "boiling" charcoal scribbles on hover / focus / primary actions, charcoal-textured titles, pixel icons and a pixel
  village backdrop.
- Placeholder art generator (`npm run art:placeholder`), with tests for the pixel helpers and the stage maths.

Still to do (art):

- Per-species fish sprites in fixed size classes (art-spec.md lists the lengths).
- Hand-drawn replacements for the generated placeholders in `src/assets/ui/`.
- Optionally a custom scribbled pixel font. Pixelify Sans isn't grid-aligned, so it is only used at ≥ 16 px.
