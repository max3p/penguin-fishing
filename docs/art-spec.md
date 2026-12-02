# Art spec

Everything in the game is drawn on one grid of **400 × 300 art pixels**, scaled up by a whole number with
hard pixel edges. To keep the look consistent, **every image is drawn at exactly one image pixel per art
pixel** and is never scaled by the code. If an image is the wrong size it will look wrong, so match the sizes
below exactly.

General rules:

- PNG with transparency. No soft or anti-aliased edges: every pixel is fully opaque or fully transparent
  (charcoal strokes may use a few alpha levels).
- Shared palette: the colours live at the top of [`src/app/styles.css`](../src/app/styles.css) and in
  [`scripts/generate-ui-art.mjs`](../scripts/generate-ui-art.mjs). Reuse them so the menus and the game match.
- To replace a placeholder, overwrite the PNG with a file of the **same size** (and, for 9-slice images, the
  same slice width). No code changes needed. Don't run `npm run art:placeholder` afterwards: it overwrites
  `src/assets/ui/`.

## Game sprites (`src/assets/sprites/`)

| File               | Size                                     | Notes                                                                                                                                                                                                                                                |
| ------------------ | ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `penguin-boat.png` | 256×256, four 128×128 frames (2×2)       | Drawn 1:1 already. The rod tip and waterline positions are in `BOAT_SHEET` in `src/phaser/assets.ts`; update them if the art moves.                                                                                                                  |
| `fish-swim.png`    | 256×256, four 128×128 frames, faces left | **Placeholder.** One large cod that the game shrinks at load time to every body length from 14 to 80 art px and tints per species. Proper per-species art should be drawn at the in-game size (see below) and loaded instead; until then this works. |

### Fish (to do)

In-game body lengths in art px (world px ÷ 2) come from `SPECIES` in `src/game/config/species.ts`:

| Species      | Length (art px) |
| ------------ | --------------- |
| Herring      | 14–22           |
| Whiting      | 16–28           |
| Mackerel     | 17–30           |
| Atlantic Cod | 25–48           |
| Haddock      | 20–36           |
| Pollock      | 22–42           |
| Flounder     | 19–32           |
| Sole         | 16–26           |
| Sea Bass     | 30–55           |
| Bluefin Tuna | 48–80           |

Pixel art can't be resized smoothly, so draw each species in **two or three fixed sizes** (e.g. small / medium /
large) at those lengths, rather than one drawing scaled per fish. Each sheet should be a horizontal strip of swim
frames facing left, with 1 px of transparent padding. The renderer change is small: `BootScene.buildFishTextures`
and `FishView.spriteFor` already pick a texture per fish; they'd pick by species and size class instead of by
length.

Hats and boat paint are pixel strings and palettes in `src/art/boatArt.ts`. If the boat art changes, update the head
positions, hull rows and plank colours there too.

Hazards and chests are placeholder pixel strings in `ENCOUNTER_ART` (`src/phaser/encounterArt.ts`). The species added
in Phase 2 are not in the table above yet; see `SPECIES` for their lengths.

The hooks are generated from the pixel strings in `HOOK_ART` (`src/phaser/assets.ts`), so you can edit them in place.

## Menu art (`src/assets/ui/`)

| File                                  | Size       | How it's used                                                                                                                                                                                                                                                                                                                                                                 |
| ------------------------------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `planks.png`                          | 128×40     | Tiling background of every pale plank panel, button and card. **Text sits on it:** keep the grain faint and low-contrast (charcoal text needs ≥ 4.5:1 against every pixel's colour).                                                                                                                                                                                          |
| `wall.png`                            | 128×48     | Tiling dark plank wall behind the shop, fishing grounds and results screens. Must tile seamlessly in both directions.                                                                                                                                                                                                                                                         |
| `frame.png`                           | 24×24      | 9-slice frame around big panels (title sign, logbook, results). **Slice = 6 px** on every side. The centre must be transparent (the planks show through). Edge pieces repeat, so keep them uniform along their length or periodic in 12 px.                                                                                                                                   |
| `scribble-0.png` … `scribble-2.png`   | 32×32 each | 9-slice charcoal box drawn around hovered, focused and primary controls. **Slice = 10 px**; the strokes should sit about 3–5 px in from the outside edge (the box is drawn 5 px outside the control). The three files cycle about 5 times a second for a "boiling" hand-drawn look, so draw the same box three times with small differences. Edge middles repeat every 12 px. |
| `underline-0.png` … `underline-2.png` | 24×4 each  | Charcoal underline under panel titles (repeats horizontally). Only `-0` is used today.                                                                                                                                                                                                                                                                                        |
| `hatch.png`                           | 4×4        | Diagonal charcoal hatching laid over meter fills.                                                                                                                                                                                                                                                                                                                             |
| `grain.png`                           | 16×16      | Light specks clipped into the big charcoal titles so the letters look rubbed on. Mostly transparent.                                                                                                                                                                                                                                                                          |
| `village.png`                         | 400×300    | Full-screen village backdrop behind the village menu. The upper-left and centre are mostly covered by signs; the horizon (around y = 130) and the bottom third stay visible.                                                                                                                                                                                                  |

Icons are 9×9 pixel strings in [`src/app/components/icons.tsx`](../src/app/components/icons.tsx). Edit them there.

## Fonts

- **Tiny5** (body text, OFL): an exact pixel font with an 8 px em. Only use it at 8 or 16 art px.
- **Pixelify Sans Bold** (titles, OFL): has the rougher, hand-drawn feel, but its outlines aren't snapped to a pixel
  grid, so its edges are slightly soft at small sizes. Only use it at 16 px and up.

A custom hand-scribbled pixel font would suit the charcoal theme best. If you make one, draw it on a grid (cap
height 5–7 px), export it as a font file, and swap the `--font-body` / `--font-display` variables in
`styles.css`.
