# Roadmap

High-level plan to take the game from the current fishing prototype to the full design in [idea.md](idea.md) and
[story.md](story.md). Phases are in build order; each one unblocks the next.

## Where we are

**Built:** the fish → earn → upgrade loop. Procedural cave with a deterministic world, hook physics, 10 species,
5 placeholder areas, a shop with 5 upgrade categories, a results screen, localStorage saves, pixel-art rendering and
a dev debug panel.

**Not built:** everything story-related (zones, bosses, cutscenes, characters), most of the gear and fish
mechanics, the museum and workshop, audio, and final art.

## Phase 1: Align the prototype with canon

Small changes that make later work build on the right foundations.

- [x] Rod upgrades limit the **maximum fish size** you can land (a fish too big for the rod breaks free and
      bolts), instead of cast range. Cast depth is now a fixed tuning value (`TUNING.hook.castRangePx`) until the
      Weight gear in Phase 2 lets players start deeper.
- [x] Rename the placeholder areas to the five story zones (Frostbite Bay, Shattered Glacier, Coral Shallows, Deep
      Ocean, Moonlit Abyss) and the boats to the story tiers (Dinghy, Icebreaker, Reef Runner, Coral Diver, Moonlit
      Boat). Re-theme their palettes.
- [x] Add the **sub-zone** (depth band) concept so each zone has several vertical sections. Earlier zones are
      shallower and have fewer (3, 4, 5, 6, 7). The HUD shows the current one.
- [x] Add **rarity** (Common → Legendary) to species and show it in the HUD, results and shop (a new Market tab lists
      every species with its rarity and price). No species is Legendary yet; those arrive with Phase 2 and bosses.
- [x] Decide how selling works: **fish stay auto-sold at trip end**, since a vendor is always buying in the story.
      There is no separate sell screen.

## Phase 2: Fishing mechanics

- [x] **Fish behaviours:** calm, skittish (flee) and aggressive (charge; rams the line if too big for the rod), plus
      bait-only fish.
- [x] **Combo catching:** steer the hook into more fish while reeling; hook tiers hold 1 to 5 fish.
- [x] **Hazards:** jellyfish, ice blocks and currents damage the line. A snapped line loses the fish on the hook and
      ends the trip; the bucket is kept. Line tiers raise its strength.
- [x] **New gear:** Weight (cast deeper), Lantern (less darkness) and Bait (picked on the fishing grounds screen).
      Saves are version 2, with a migration from version 1.
- [x] **Loot:** treasure chests on the cave walls and special fish give crafting materials (spent in Phase 3).
- [x] **Fish content:** 27 species with per-zone spawn tables; rarer fish always pay more per kg. Final balance is
      Phase 7.

## Phase 3: Village and economy

- [x] **Shop (Linus):** closes for good once the hook reaches 750 m in the Deep Ocean (story 4.1). Selling stays
      automatic.
- [x] **Smuggler's Workshop:** opens when the Shop closes. Sells everything the Shop did, plus four crafted tiers
      (line, hook, weight, lantern) that cost gold and materials.
- [x] **Fish Museum:** one trophy per species with its record catch. The leviathan hall and cutscene replay are there
      but empty until Phases 4 and 5.
- [x] **Side quests:** eight, offered as the boat reaches each zone, with unique hats and paints as rewards.
- [x] **Customization:** hats, boat paint and a boat name in the Wardrobe.

## Phase 4: Bosses and progression

- [ ] **Boss encounter mode** for the "catch and calm" fights, triggered when the hook reaches a zone's bottom.
      This is the biggest new system: it needs its own sim rules and scene flow.
- [ ] Five boss fights: Emperor Frostfin, Glacier Wyrm, Coral Serpent (at night), Rig-Corrupted Leviathan, and
      Thalassa (final).
- [ ] Fill the museum's leviathan hall: one trophy per leviathan calmed.
- [ ] Gate zones on **boss defeats plus boat tier**, not boat tier alone.
- [ ] Collectible Tidestones and the Moonpearl as story items.
- [ ] Per-zone content: terrain and palette, hazards, spawn tables, depth floors.

## Phase 5: Story and cutscenes

- [ ] **Cutscene engine:** 2–7 panels over a painted backdrop with speech bubbles, animated in one at a time (slide,
      zoom, bob). Content comes from data so story.md maps directly to it.
- [ ] **Trigger system:** NEW GAME, DEPTH, MAX DEPTH, AUTO, VILLAGE. Add story flags to the save (cutscenes seen,
      bosses beaten, unlocks).
- [ ] **Cutscene replay** in the museum's Memories hall.
- [ ] The **map UI** for new-zone unlocks and the message-in-a-bottle letters from Cassandra.
- [ ] Script all 26 cutscenes from story.md.
- [ ] **Resolve the open design notes in story.md:** how Max is locked out of the shop in Act 4, and a stronger
      final boss in Act 5 (Linus unlocks the sea horror and Max unites the leviathans to relock it).

## Phase 6: Art and audio

- [ ] Per-species fish sprites in 2–3 sizes each (see [art-spec.md](art-spec.md)); replace the single tinted cod.
- [ ] Replace the generated placeholder menu art in `src/assets/ui/`.
- [ ] Character art and backdrops: Max, Cassandra, Linus, Barnacle, Oro, Rocco, the village and each zone.
- [ ] Boss and leviathan art, plus one boat sprite per tier.
- [ ] Music and sound effects (there is no audio yet), plus volume and mute controls.

## Phase 7: Polish and release

- [ ] Balance economy, depth and upgrade costs across the whole 5-zone run.
- [ ] Tutorial and onboarding (the intro cutscene's "cast, catch, sell, upgrade, go deeper" prompt).
- [ ] Settings menu, save slots or new game, and save-migration tests.
- [ ] Touch and mobile pass, and performance on low-end devices.
- [ ] End-to-end playthrough test, then deploy.
