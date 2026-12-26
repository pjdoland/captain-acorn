# Art

There are no image files in the game. Every sprite, tile, background and UI piece is drawn with the Canvas 2D API at runtime and registered as a Phaser texture. To swap in real sprites later, load images under the same texture keys (the reference at the bottom lists them).

## The pipeline

### `tex()` (src/draw.ts)

```ts
tex(scene, key, w, h, draw, scale = 1)
```

Creates a canvas texture `key` of logical size `w` x `h` and runs `draw(ctx)` on it once. It does nothing if the key already exists, so calling it again is cheap and safe. The context starts with round line joins and caps.

With `scale` above 1 the canvas is `w * scale` by `h * scale` and the context is pre-scaled, so the same drawing code makes a sharper, bigger texture. The scale is stored on the texture (`customData.hiScale`).

### `baseScale()`

```ts
baseScale(scene, key) // 1 / hiScale, or 1 for normal textures
```

The display scale that shows a hi-res texture at its logical size. Always multiply by it when showing a texture made with a scale: `image.setScale(2.4 * baseScale(scene, key))`. `addMenuImage(scene, x, y, key, scale)` in `src/artMenu.ts` does this for you.

### `hi-` textures

Heroes and bosses are drawn small for gameplay (heroes are 48x48) but shown 1x to 3x bigger on the title, map, ending and level-complete screens. `ensureMenuArt()` makes sharp copies the first time a menu needs them: heroes at 3x (`hi-<kind>-idle`, `hi-<kind>-cheer`, plus `-scuba` versions) and bosses at 2x (`hi-turkey`, `hi-bigcroc`, `hi-bigcroc-sorry`). Use `heroKey(kind, pose, scuba)` to get a hero's menu key. The UI card, ribbon, rosette, certificate and logo are also drawn at 2x.

### Where things are drawn

| File | What it draws |
|---|---|
| `src/art.ts` | `generateArt` (called by Boot): heroes, World 1 and 2 enemies, the Turkey and the Crocodile, tilesets 1 and 2, pickups, trampoline, lasers, signs, effects. Calls the other generators. `createAnims` makes the two-frame animations. |
| `src/artWorlds.ts` | World 3 and 4 enemies, Robo Shark, Robo Sphinx, tooth and orb shots, tilesets 3 and 4, the underwater sky. |
| `src/artFreed.ts` | The happy animals freed from robot shells, and the bits that fly off beaten bosses. |
| `src/artScenes.ts` | All background layers (`BACKDROP_ART`, drawn on demand by `backdrop.ts`), the ship tileset, seesaw, decals, flags, chain glint and halo. |
| `src/artUi.ts` | UI pieces: crown, gem, icons, touch buttons, map tokens, the level-complete card, certificate, logo, ground strips. |
| `src/artMenu.ts` | Hi-res menu copies and the sorry Crocodile for the ending. |
| `src/artKit.ts` | Shared face and shading helpers for enemies and bosses. |
| `src/draw.ts` | Low-level helpers, `tex()`, terrain edge tiles. |

Most art is drawn at boot. Backgrounds, menu copies, the logo (which waits so the web font has loaded) and ground strips are drawn the first time they are used.

### `draw.ts` helpers

- `OUT` (`#1e293b`): the shared dark outline color. `finish(c, fill, lw)` fills the current path and strokes it with `OUT`.
- Shapes that fill and outline in one call: `circle`, `ellipse`, `rrect`, `poly`, plus `line`, `star`, and `roundRectPath` (built from `arcTo`, because older tablet browsers lack `ctx.roundRect`).
- `rng(seed)`: a small seeded random generator, so "random" details are the same every time.
- Tiles: `dirtTile`, `crackedTile`, `autoTiles`.
- Skies and scenery: `gradientSky` (with a sun or glow and halo), `surfaceSunburst` (light rays from the water surface), `cloud`, `clouds`, `drawTree`, `drawPalm`, `ribbonPath` and `quad` (curved trunks and fronds), `groundShadow`, `featherWing`, `goldLink`.

### `artKit.ts` helpers

So every critter follows the same rules: `shade` and `shadeEllipse` (a darker underside band and a soft top highlight inside a shape), `googly` eyes, `brow`, `cheek` (rosy), `tongue`, `smile`, `happyEye`, the boss dizzy and ouch faces (`spiralEye`, `wobblyMouth`, `ouchEye`, `grit`, `sweat`), and `dangerHalo` for boss shots.

### Terrain frames (`autoTiles`)

Each tileset (`tiles1` to `tiles4`, `tilesship`) is one row of 23 frames, 32x32 each (`TILE_FRAMES`, `TILESET_W`):

| Frames | What |
|---|---|
| 0 | Top (open above): grass, rooftop ledge, sand, deck |
| 1 | Fill |
| 2 | One-way platform |
| 3 | Dirt (Captain Bones digs it) |
| 4 | Cracked rock (Captain Acorn's acorns break it) |
| 5 to 12 | Top frame for each combination of open sides (`TOP_EDGES + mask`) |
| 13 to 20 | Fill frame for each combination of open sides (`FILL_EDGES + mask`) |
| 21, 22 | Extra plain fills (`FILL_VARIANTS`) so big walls don't show a grid |

The mask is `EDGE_LEFT` (1) | `EDGE_RIGHT` (2) | `EDGE_UNDER` (4). A tileset draws frames 0 to 4 itself, then calls `autoTiles(ctx, style)` with an `EdgeStyle` (cap colors, where the lip ends, speck colors, and optionally its own fill painter). The edge frames get a dark rim along open edges, rounded outer corners, a cap that wraps over top corners, and a soft shadow under the lip.

`LevelScene.terrainFrame` picks a frame for each `#` cell from its neighbours. `D` and `X` count as solid neighbours; the level edges count as solid at the sides and bottom and open at the top. Plain fills pick frame 13, 21 or 22 from a hash of the position, so walls look varied but the same every time.

### Decals

`decals` is one texture with a 32x40 frame per prop: 4 props for each of 6 looks (`city`, `playground`, `reef`, `desert`, `tomb`, `ship`), named `<theme>-<i>`. Examples: rooftop AC units and vents, dandelions, shells, pottery, bones, rope. `LevelScene.createDecals` scatters them on flat ground tops with a seeded random generator (so they are always in the same places), at most one every 3 tiles and only where nothing is placed within 2 tiles. They have no physics and sit behind everything that moves.

## Style rules

- **Outlines everywhere.** Shapes get a dark `OUT` outline (2.5 px by default, thinner on small details). Line joins and caps are round.
- **Shading.** Bodies get a darker underside and a soft highlight near the top (`shade`), like the hero armor. Enemies have big googly eyes and rosy cheeks so they read as cute, not scary.
- **Heroes pop.** `drawHero` draws the figure at 93% size, adds a white rim light along its top edges, then wraps it in a dark outline and a cream keyline (`#fff3d6`) outside that, so heroes stand out on dark levels (the tomb, the deep sea). Each hero has its own suit color (Acorn blue, Bones orange, Catfood purple, in `HERO_COLOR`), and Bones leans orange so he doesn't match the red crabs.
- **Calm backgrounds.** Background layers are blended toward a haze color (more for further layers), so the playfield is always the brightest, most saturated thing on screen.
- **Only collectibles are gold.** Nothing in a background may look like a chain or a coin. Treasure piles, old coins and camel blankets in the scenery use dull brass, verdigris, or no gold at all.
- **Lasers are red,** everywhere (underwater too): a red beam with dark side lines and a pale zigzag down the core, so it reads as danger without relying on color, on a base with red and dark hazard stripes.
- **Boss shots share a danger look:** a red halo that pulses (the `-pulse` texture alternates with the plain one), a thick outline, and a hot red-orange or magenta core. Projectile textures point right; the game rotates them to their direction of travel.
- **Facing.** Enemies, freed animals and bosses face right in their textures; the game flips them.
- **Readable without words.** Menus use icons (a tapping hand for "tap to go on", play and map icons, sound on and off) so a child who can't read can use them.

## Texture key reference

`<kind>` is `acorn`, `dog` or `cat`. `<f>` is animation frame 0 or 1.

### Heroes

| Key | Notes |
|---|---|
| `<kind>-<f>`, `<kind>-scuba-<f>` | Run frames (48x48); `-scuba` underwater |
| `<kind>-<pose>`, `<kind>-scuba-<pose>` | Poses: `jump`, `fall`, `hurt`, `idle`, `blink`, `cheer`, `fidget` |
| `<kind>-badge` | Round badge shown over the head on a switch |
| `hi-<kind>-idle`, `hi-<kind>-cheer` (and `-scuba-`) | 3x menu copies |
| Animations `<kind>-run`, `<kind>-scuba-run` | |

### Enemies and freed animals

| Key | Notes |
|---|---|
| `crocb-<f>`, `croca-<f>` | Baby croc, armored baby croc |
| `pigeon-<f>`, `fish-<f>`, `vulture-<f>` | Flyers by world |
| `crab-<f>`, `jelly-<f>`, `scarab-<f>` | |
| `mummy-<f>`, `mummyb-<f>` | Wrapped and unwrapped mummy |
| Animations | `crocb-walk`, `croca-walk`, `pigeon-fly`, `crab-walk`, `fish-fly`, `jelly-swim`, `mummy-walk`, `mummyb-walk`, `scarab-walk`, `vulture-fly` |
| `freed-pigeon`, `freed-croc`, `freed-crab`, `freed-fish`, `freed-jelly`, `freed-scarab`, `freed-vulture` | Happy animals that escape a beaten enemy (mummies have none) |

### Bosses

| Key | Notes |
|---|---|
| `turkey-<n>`, `turkey-tired-<n>`, `turkey-ouch-<n>` | `n` = tail feathers left, 0 to 9 (`TURKEY_FEATHERS`) |
| `turkey` | Full tail; the map icon |
| `bigcroc`, `bigcroc-open`, `bigcroc-tired`, `bigcroc-ouch` | The Crocodile |
| `bigcroc-sorry`, `hi-bigcroc-sorry`, `hi-bigcroc`, `hi-turkey` | Menu and ending versions |
| `shark-normal-<n>`, `shark-open-<n>`, `shark-tired-<n>`, `shark-ouch` | `n` = top teeth left, 0 to 6 (`SHARK_TEETH`) |
| `shark` | Full teeth; the map icon |
| `sphinx`, `sphinx-glow`, `sphinx-fire`, `sphinx-tired`, `sphinx-ouch` | |
| `feather-0` to `feather-5` (and `-pulse`) | Turkey shots, one per tail color |
| `tooth`, `tooth-pulse`, `orb`, `orb-pulse` | Shark and Sphinx shots |
| `bonk-arrow` | Bouncing arrow over a dizzy boss |
| `plate-bit`, `bolt-bit`, `feather-bit`, `tooth-bit`, `rock-bit`, `wrap-bit` | Debris particles (`feather-bit` is white so it can be tinted) |

### Level pieces

| Key | Notes |
|---|---|
| `tiles1`, `tiles2`, `tiles3`, `tiles4`, `tilesship` | Tilesets (23 frames each, see above) |
| `chain`, `chain-halo`, `chain-glint` | Chain pickup, its glow, and a 6-frame glint sweep (`CHAIN_GLINT_FRAMES`) |
| `heart`, `heart-empty`, `fuel`, `gem` | Pickups (and the HUD's empty heart) |
| `acorn` | Captain Acorn's shot |
| `tramp` | Trampoline (2 tiles wide) |
| `laser`, `laser-base` | Tiled beam and its emitter |
| `sign` | Hint sign board (the hero's run frame is drawn on it) |
| `flag-pole`, `flag-cloth-off`, `flag-cloth-on-0`, `flag-cloth-on-1` | Checkpoint (animation `flag-wave`) |
| `goal-pole`, `goal-cloth-0`, `goal-cloth-1` | Exit flag (animation `goal-wave`) |
| `seesaw-plank`, `seesaw-base` | |
| `decals` | Prop atlas, frames `<theme>-0` to `<theme>-3` |
| `shadow`, `rescue-bubble`, `shh` | Soft shadow, Easy pit-rescue bubble, sneaking badge |

### Effects

`puff`, `spark`, `star`, `twinkle` (secret hint and sparkles), `bubble`.

### UI

| Key | Notes |
|---|---|
| `crown`, `gem-slot`, `lock`, `ui-warn`, `ui-pause` | HUD and map bits |
| `tbtn-move`, `tbtn-jump`, `tbtn-power` | Touch buttons |
| `icon-play`, `icon-map`, `icon-sound-on`, `icon-sound-off`, `icon-up` | Button icons (`icon-up` is rotated for the arrows) |
| `icon-diff-easy`, `icon-diff-medium`, `icon-diff-hard` | Difficulty button icons |
| `tap-hand` | "Tap to go on" |
| `token-gold-28`, `token-red-28`, `token-stone-28` (and `-36`) | Map level tokens: open, boss, locked (36 is the boss size) |
| `path-stone` | Map path stepping stone |
| `ui-card`, `ui-ribbon`, `ui-slot` | Level-complete card |
| `certificate`, `rosette` | Ending |
| `logo` | Title logo (drawn on first use) |
| `strip-tiles1`, `strip-tiles2` | Ground strip under menu heroes (`ensureGroundStrip`) |

### Backgrounds

Drawn on demand by `src/backdrop.ts` from `BACKDROP_ART`, one theme at a time:

| Theme | Keys |
|---|---|
| `w1` City Rooftops | `sky1`, `far1`, `mid1`, `near1`, `clouds` |
| `w2` School Playground | `sky2`, `far2`, `mid2`, `near2`, `clouds` |
| `w3` Underwater Reef | `sky3`, `far3`, `mid3`, `near3` |
| `w4` Desert Pyramids | `sky4`, `far4`, `mid4`, `near4`, `clouds` |
| `tomb` (Mummy Tomb) | `skytomb`, `fartomb`, `midtomb`, `neartomb` |
| `ship` (Sunken Ship) | `skyship`, `farship`, `midship`, `nearship` |

### Unused

`flag-on`, `flag-off`, `goal` and `turkey-ouch` (without a feather count) are still drawn in `src/art.ts` but nothing in the game shows them. They were replaced by the separate pole and cloth textures and the per-feather ouch faces.
