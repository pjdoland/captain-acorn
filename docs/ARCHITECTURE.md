# Architecture

Captain Acorn is a Phaser 3.90 game written in TypeScript and bundled by Vite. The game is drawn at a fixed 960x540 (`GAME_W`, `GAME_H` in `src/constants.ts`) with 32 px tiles (`TILE`), and Phaser's `Scale.FIT` mode letterboxes it to any screen. Physics is Phaser Arcade with world gravity of 1300 px/s².

`src/main.ts` creates the game once the Fredoka web font has loaded (or after 1.5 s, whichever comes first), allows up to 4 active pointers for multi-touch, and adds window listeners that unlock Web Audio on the first tap or key press. It also puts `game`, `touch`, `audioOut` and `currentMusicId` on `window` for debugging and tests.

## Scenes

All scenes are registered in `main.ts` in this order: Boot, Title, Map, Level, Hud, Pause, Ending, Wipe.

```
Boot -> Title -> Map -> Level (Hud on top) -> Map (next level selected)
                 Map --Esc--> Title
                 Level -> Pause (overlay) -> back to Level, or World Map -> Map
                 Level 16 complete -> Ending -> Map
Boot --?level=N--> Level
```

| Scene | File | What it does |
|---|---|---|
| **Boot** | `scenes/BootScene.ts` | Draws the art that every scene needs (`generateArt`, `createAnims`), then starts Title, or Level directly when the URL has `?level=N` (0 to 15). |
| **Title** | `scenes/TitleScene.ts` | Logo, the three heroes bouncing, the Turkey and the Crocodile, a slowly panning city backdrop and the title song. Space, Enter or a tap goes to the Map. |
| **Map** | `scenes/MapScene.ts` | Four rows of level tokens (one per world), the hero marker, best chain counts, crowns, gems and world stars, the total chain count, the difficulty button, and the unlock animation after a win. Arrow keys or A/D move, Up/Down jump a row, Space/Enter or a tap plays, M mutes, Esc returns to Title, Tab cycles the difficulty, and holding Shift+U for 2 s unlocks everything. |
| **Level** | `scenes/LevelScene.ts` | Gameplay. See below. Launches Hud on start and stops it on shutdown. |
| **Hud** | `scenes/HudScene.ts` | Runs on top of Level: hearts, chain count, gem slot, hero icons, fuel bar, boss name and health bar, the pause button, and the touch controls. It reads the Level scene directly each frame. |
| **Pause** | `scenes/PauseScene.ts` | An overlay launched by Level (Level itself is paused under it). Keep Playing, World Map, and a sound toggle. Esc, P or Space resumes. Ducks the music while open. |
| **Ending** | `scenes/EndingScene.ts` | After the last level: falling chains, the "Hero Evan" certificate with chain, crown and gem totals, the heroes dancing, and the reformed villains. Tap or Space returns to the Map. |
| **Wipe** | `scenes/WipeScene.ts` | Iris transitions (see below). Always running, always on top. |

Level completion goes to the Map with the next level selected (and an unlock animation if it was just opened). Finishing level 16 goes to Ending.

### Iris wipes

`WipeScene` starts active (`active: true`) and stays running above every other scene. It shows a full-screen dark rectangle through an inverted circular geometry mask, with a gold rim drawn around the hole.

- `irisClose(scene, center, done)` shrinks the circle onto a point (screen coordinates, or a function that returns them), then calls `done` under a fully dark screen. `done` normally starts the next scene. It returns `false` and does nothing if a wipe is already closing, which is how double taps are ignored. The closing scene's keyboard is switched off and turned back on when that scene shuts down.
- `irisOpen(scene, center, blockKeys = true)` opens the circle on a point in the new scene. With `blockKeys` the keyboard stays off until the iris is open. Level passes `false` because it polls held keys, and it passes a function as the center so the hole follows the hero.
- While the iris moves, the overlay is interactive, so taps never reach the scene underneath.
- A failsafe opens the iris after 900 ms if nothing else does, so the screen can never stay black.
- The canvas renderer can't do inverted masks, so without WebGL the wipe falls back to a plain fade.

Every scene change in the game goes through these two functions.

## The Level scene

`LevelScene` is the biggest file. It owns everything inside a level:

- **Map building** (`createMap`): turns the level's ASCII rows (see [LEVELS.md](LEVELS.md)) into a Phaser tilemap. `#` becomes a terrain frame picked by `terrainFrame` from which sides are open (see autoTiles in [ART.md](ART.md)), `=` the one-way platform frame, `D` dirt and `X` cracked rock. The ship theme uses the `tilesship` tileset; every other level uses `tiles<world>`.
- **Spawning** (`spawnEntities`): pickups, checkpoints, the exit, enemies, trampolines, seesaws, the boss, hint signs, lasers, twinkles.
- **Decals** (`createDecals`): small seeded props on flat ground tops, kept clear of everything placed in the level.
- **Colliders and overlaps** (`createColliders`): hero vs. tiles, trampolines, seesaws, enemies, pickups, checkpoints, lasers and boss shots; acorns vs. tiles, enemies, hearts and the boss.
- **Particles**: puffs, sparks, stars, dirt, rock bits, bubbles, dust, armor and bandage bits, jetpack flames.
- **Shadows**: a soft shadow under the hero and enemies that shrinks and fades with height, and a fixed one under floating pickups.
- **Chain shine**: a pulsing halo and an occasional glint sweep on every chain.
- **The chain magnet**: chains within `magnetRadius` drift toward the hero if no solid tile or laser is in between.
- **Hero powers it carries out**: `shootAcorn`, `dig`, cracked-rock breaking (`onAcornTile` breaks the tile hit plus the ones above and below).
- **Boss support**: `fireProjectile`, `summon` (two minions from the top corners, skipped if 4 or more enemies are alive), the boss intro, `slowMo`, and `onBossDefeated` (all enemies freed, 10 chains burst out, the exit appears at column 15).
- **Life and death**: pit falls, the Easy pit rescue bubble, out-of-hearts knockout, drop-in respawn, Hard-mode checkpoint reset.
- **The wrong-hero nudge** (`checkStuck`, `heroNeeded`): after about 2 s of pushing against dirt, cracked rock, a laser, or a wall 4 or more tiles tall, it emits a `nudge` event that the HUD shows.
- **Level complete**: saves the result, then shows the tally card and waits for a tap.

Level talks to the HUD with scene events: `collect` (type and screen position, so the HUD can fly the item up to its counter) and `nudge` (the hero needed). It also listens to the game's `HIDDEN` event to pause when the tab is hidden.

### The pause-safe clock

Gameplay timing uses `LevelScene.clock`, not `this.time.now`. Phaser's scene clock jumps forward by the length of a pause when a scene resumes, which would expire every timer at once. `clock` starts at 0 and only advances in `update()`, by the frame delta capped at 50 ms and multiplied by the current time scale (for slow motion). Hero cooldowns, invulnerability, enemy and boss behavior, seesaw timing and the boss intro steps all read it.

Short purely visual effects (tweens, flashes) still use Phaser's own tweens and timers, which pause with the scene anyway.

### Slow motion

`slowMo(ms, scale)` sets the time scale on the level clock, Phaser timers, tweens, particle emitters and Arcade physics (whose `timeScale` works the other way round: 2 is half speed). It is restored in `update()` after `ms` of real time, and on shutdown in case the level ends first. Bosses use it for half a second at 0.4x when defeated.

## Entities

### Hero (`entities/Hero.ts`)

One Arcade sprite whose "suit" changes between `acorn`, `dog` and `cat` (`HeroKind`, with names and speeds in `src/heroes.ts`). The body is 22x36 and the sprite is never drawn.

**The visual proxy.** What you see is `look`, a separate image that copies the sprite's texture, frame, flip, position, angle and alpha every `postupdate`. That lets the hero squash and stretch (jumps, landings, bounces, the switch flourish), breathe while idle and tiptoe while sneaking, without ever changing the hitbox. Code that changes visibility uses `setLookAlpha`. The `shh` badge (sneaking), the hero badge and the name tag ("Captain Bones!") shown on a switch follow along too.

**Poses.** Textures are `<skin>-<pose>`, where the skin is the kind, or `<kind>-scuba` underwater. `animate()` picks:

1. `hurt` for a moment after a hit,
2. `jump` or `fall` in the air (not while swimming forward underwater),
3. the two-frame `run` animation while moving,
4. `cheer` while a cheer is active (after a boss win or a rescue),
5. otherwise the idle system: `idle`, a `blink` every 3 to 5 s, and after 4 s of standing still a `fidget` that comes back every 7 s.

**Movement feel.** Coyote time (110 ms) and jump buffering (130 ms), a short hop when jump is let go early, corner forgiveness (clip a ceiling corner by up to 8 px and slide past it), ledge forgiveness (miss a ledge top by up to 10 px and get popped onto it), dust on hard turns and landings, and squash on landing scaled by fall speed.

**Powers.** Acorn fires every 250 ms while the button is held and flies a jetpack while jump is held in the air (after 200 ms airborne; fuel drains 40/s and refills 60/s on the ground). Dog digs every 180 ms while held (`LevelScene.dig`, which prefers upward when jump or Up is held, and barks on a fresh press with nothing to dig). Cat's sneak toggles, slows her to 65%, makes her see-through, and switches off 1 s after she last touched a laser.

**Underwater** (`water: true` levels) the hero gets an upward gravity offset of 1000, so the net pull is weak. Jump gives a swim stroke, holding it keeps rising, sinking is capped, running is 85% speed, knockback is softened and there is no jetpack.

**Damage.** `hurt()` respects invulnerability (from the difficulty), a 250 ms grace after bouncing off an enemy, and `frozen` (intros, respawns, the win). `pushBack()` is the laser shove without damage. `revive()` puts the hero back after a respawn or rescue. `lastSafe` remembers the last spot with solid floor on both sides, for the pit rescue.

### Enemies (`entities/Enemies.ts`)

`Enemy` is the base class. Call `setup()` after adding an enemy to a physics group, because adding to a group resets body settings. Hits flash white; at 0 HP the enemy's shell pops off in bits (`plate-bit` or `wrap-bit`) and, if it has one, the freed animal (`freed-<type>`) hops, flies or swims away from the hero with a little heart. The walk bob is applied only during rendering (in `prerender` and undone in `render`) so physics never sees it.

| Class | Legend | Kinds | Notes |
|---|---|---|---|
| `Walker` | `b` `a` `k` `m` `s` | baby croc, armored croc, crab, mummy, scarab | Walks, turns at walls and ledges. Armored crocs and mummies have 2 HP; the first hit removes armor or bandages and makes them faster. |
| `Flyer` | `p` | pigeon (worlds 1 and 2), fish (3), vulture (4) | Patrols ±110 px and dives at the hero when the hero passes below. No gravity, no tile collision. |
| `Jelly` | `j` | jellyfish | Bobs up and down in place (by velocity, so the body stays in sync). |

Speeds are multiplied by the difficulty's `enemySpeed`.

### Bosses (`entities/Bosses.ts`)

`Boss` is an abstract base class with a small mode state machine (`setMode`, `think`). Each subclass sets its base HP (`setHp`, multiplied by the difficulty's `bossHp`): Robot Turkey 8, The Crocodile 10, Robo Shark 10, Robo Sphinx 12.

- **Intro.** Every boss starts in `intro` mode for 1.7 s. Meanwhile `LevelScene.bossIntro` freezes the hero, pans and zooms the camera to the boss, calls `roar()` (a big squash and the boss's roar sound) with a camera shake, then pans back and unfreezes the hero. The steps run on the level clock, so pausing holds them.
- **Telegraphs.** Before every shot or charge the boss squashes down with a red tint (`anticipate`, 300 ms by default, `TELL_MS`), then stretches as it lets go (`release`). `telegraph(fire)` schedules a shot after the wind-up; the shot is dropped if the boss changes mode first.
- **Vulnerability.** A boss can only be hurt in `tired` mode (`vulnerable`), which lasts `bossRestMs` from the difficulty and ends early after 4 damage. While tired it shows dizzy stars, a bouncing `bonk-arrow`, and the HUD health bar turns gold. Acorns do 1 damage and stomps do 2, with 350 ms between hits. Each hit shows the boss's ouch face for 300 ms.
- **Squash rendering.** Bosses squash and stretch only while drawing (`sqX`, `sqY` applied in `prerender`, undone in `render`), like the enemy bob.
- **Defeat.** A big shake, a white flash, 500 ms of 0.4x slow motion, armor plates and bolts plus boss-specific bits (feathers, teeth or rock), a spinning fall, and then `LevelScene.onBossDefeated`.
- **Projectiles.** `LevelScene.fireProjectile` makes a hazard that flies straight at a point, rotated to face its direction, with a hitbox smaller than its glowing texture. It alternates with its `-pulse` texture every 120 ms, breaks on walls, and disappears after 4 s. Speed is multiplied by the difficulty's `projectileSpeed`; time between shots by `shotDelay`.

The four boss patterns are described in the README.

### Seesaw (`entities/Seesaw.ts`)

A 5-tile seesaw centered 2.5 tiles to the right of its `W` cell. The plank is drawn rotated; for physics each half is a flat static zone at the height of the middle of that half, moved whenever the seesaw flips. The zones are one-way: `canLand` only allows a collision when the hero is falling and the hero's feet were above the plank before this physics step. Standing on a half calls `Hero.standOnPlatform()`, which makes it count as ground. A fresh landing on the raised end flips it, which launches the 3-chain bundle the first time (`SEESAW_CHAINS`) and knocks out any enemy standing on the end that swings up.

## Physics notes

- **Tile collision.** Every tile index except empty and the one-way platform collides on all sides.
- **One-way platforms** (`=`): `setCollision(false, false, true, false)`, so only their top collides. You jump up through them and land on top.
- **World bounds** collide on the left, right and top, not the bottom, so the hero can fall into pits. Falling more than 60 px below the level counts as a pit fall.
- **Ground checks** use `body.blocked.down` only. `touching.down` is also set by overlap-only objects (pickups, checkpoint columns), which would allow mid-air jumps.
- **Trampolines** are static bodies; the bounce (-880) only fires when both the hero's `touching.down` and the trampoline's `touching.up` are set inside the collision callback.
- **Stomps** count when the hero is falling and its feet are within 18 px (22 px for bosses) of the target's top.
- **Walkers** collide with tiles; flyers and jellies don't.
- **Bosses** ignore one-way platforms so they stay on the arena floor.
- **Acorns** that spawn inside a wall (hero pressed against it) check the tile ahead directly, because Arcade never reports a collision for a body that starts inside a tile.
- **Checkpoints and the exit** are tall zones covering the whole column above the flag. A checkpoint triggers on any overlap; the exit only when the hero is on the ground.

## Input

`src/controls.ts` merges keyboard and touch into one `InputFrame` per frame.

- `touch` is a shared mutable object. HudScene writes `left`, `right`, `jump`, `power`, `pause` and `switchTo`; `Controls.read()` reads them along with the keyboard. One-shot fields (`switchTo`, `pause`) are cleared when read.
- `jumpPressed` and `powerPressed` are edges computed from the held state, so they work the same for keys and fingers.
- `flush()` swallows queued key presses after resuming from pause. `resetTouch()` clears touch state on level start, resume, tab hide and shutdown.

**HUD touch zones.** The drawn buttons are only a guide. The real zones are big rectangles below y = 300: x 0 to 330 is move (left of x = 138 is left, the rest right), and x 630 to 960 is power and jump (jump from x = 818). The pause button and hero icons are separate interactive objects.

**Multi-touch.** HudScene keeps a `Map` from pointer id to the zone that finger is on. `pointerdown` and `pointermove` update a finger's zone (so sliding between buttons works), and `pointerup` / `pointerupoutside` remove it. Every update first drops fingers Phaser no longer reports as down (a lift can be missed during a pause or a hidden tab), then sets each `touch` flag from the set of zones held. The touch UI shows if the device reports touch, or as soon as a touch is seen.

## Saving (`src/save.ts`)

Progress is JSON in `localStorage` under `captain-acorn-save-v1`.

```ts
{
  version: 2,
  unlocked: number,           // highest unlocked level index (0 to 16)
  best: Record<string, number>,     // best chains per level id ('1-1' ...)
  secrets: Record<string, boolean>, // levels whose gem was found
  muted: boolean,
  lastPlayed: number,         // level the map selects when opened (0 to 15)
  difficulty: string,         // 'easy' | 'medium' | 'hard'
}
```

- **sanitize** checks every field on load and on write: integers in range, keys shaped like `1-1`, `true` only for secrets, a known difficulty. Anything missing or wrong falls back to its default, so an old or hand-edited save can never break the game.
- **Backup**: `writeSave` writes the same JSON to `captain-acorn-save-v1.backup` first, then the main key. `loadSave` falls back to the backup if the main copy is missing or unreadable, and to defaults if both are.
- All storage access is in `try` blocks, so blocked storage (private browsing) just means nothing persists.
- `recordLevel` updates the best count, the secret, `unlocked` and `lastPlayed`, and reports whether this was a new best and whether it opened a new level (the map uses that for its unlock animation).

## Difficulty (`src/difficulty.ts`)

`DIFFICULTY` holds one `DifficultySettings` object per mode; the full table is in the README. `getDifficulty()` reads it from the save (default `easy`), `setDifficulty()` writes it, and `difficultySettings()` returns the active settings. LevelScene reads the settings once in `init()` into `this.diff`, so changing the difficulty never affects a level in progress. Hero, enemies, bosses and the HUD read `level.diff`.

## Audio

See [AUDIO.md](AUDIO.md) for the sound list and song structure. In short:

- **`src/audio.ts`** owns the single `AudioContext`, a master gain (0.5, or 0 when muted) and a `DynamicsCompressor` limiter after it, so stacked sounds never crackle. Every effect is a short oscillator or filtered-noise burst; one second of white noise is made once and shared. The jetpack is one looping band-passed noise that fades in and out (`setJetSound`). `unlockAudio()` resumes the context and plays a silent buffer, which older iPad Safari needs.
- **`src/music.ts`** is a chiptune sequencer. A `Player` schedules notes 350 ms ahead every 25 ms (Web Audio lookahead scheduling), so short stalls don't make gaps; after a long stall it skips ahead instead of firing a burst of late notes. Music goes through its own bus (0.5, or 0.15 when ducked) into the master, so muting covers music too. The context is suspended while the tab is hidden.

## Backdrops (`src/backdrop.ts`)

Each theme (`w1` to `w4`, `tomb`, `ship`) is a still sky plus 3 or 4 layers that scroll at a fraction of the camera's speed (`factor`, 0.04 to 0.45), plus optional drifting clouds (`drift`).

- **Lazy textures.** Background canvases are big (up to 2880x540), so they are not drawn at boot. `ensureBackdrop` draws the current theme's textures on first use and removes every other theme's (except the shared clouds) to save memory on small tablets.
- **Parallax.** Layers are screen-fixed `TileSprite`s; `scrollBackdrop` sets each one's `tilePositionX` from the camera scroll and the clock.
- **Haze.** When a layer is drawn, its pixels are blended toward the theme's `hazeColor` with `source-atop` (far 0.34, mid 0.2, near 0.1 by default, overridable per layer). Far layers look further away, and backgrounds stay calmer than the playfield.

## Performance

The game targets older tablets as well as desktops.

- **Drawn once.** Every texture is drawn to a canvas once with `tex()`, which skips keys that already exist. Boot draws gameplay art; menu hi-res copies, the logo and backgrounds are drawn the first time they're needed.
- **Memory.** Only one backdrop theme is kept in memory at a time.
- **Frame delta capped** at 50 ms for gameplay, so a hitch doesn't tunnel the hero through floors.
- **Tilemap terrain**, not individual sprites, and decals are plain images with no physics.
- **Shadows and chain shine** are updated in one `postupdate` pass each and cleaned up when their owners go away.
- **Particles** come from a handful of shared emitters that use `explode()`.
- **Audio** reuses one noise buffer; music uses lookahead scheduling rather than per-frame timers.
- **Renderer.** `Phaser.AUTO` picks WebGL where available and falls back to canvas; the only WebGL-only feature (the iris mask) has a fade fallback.
- **Event cleanup.** Every scene and entity that adds listeners to another scene or the game removes them on `shutdown` or `destroy`, so restarting levels doesn't leak.
