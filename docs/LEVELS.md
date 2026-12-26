# Building levels

All 16 levels live in `src/levels.ts`. Each one is a function that builds a grid of characters with the small `LB` builder and returns it as an array of strings, one per row. `LEVELS` lists them in play order with their id, world, name and options.

To try a level quickly, open the dev server with `?level=N` (N is the 0-based index in `LEVELS`).

## The grid

- Every level is **17 rows** tall (row 0 at the top, row 16 at the bottom) and any number of columns wide. Each cell is a 32 px tile, so a 120-column level is 3840 px long.
- Normal ground has its **top at row 13**, so anything standing on the ground goes in **row 12**.
- The level has walls at its left and right edges and an open bottom: falling below the grid is a pit fall.

### Legend

| Char | Meaning |
|---|---|
| `.` | Empty |
| `#` | Solid ground. Edges and corners are picked automatically from the neighbours. |
| `=` | One-way platform: jump up through it, land on top |
| `D` | Diggable dirt (sand in the underwater and desert levels). Captain Bones digs it. |
| `X` | Cracked rock. Captain Acorn's acorns break it (the tile hit plus the one above and below). |
| `!` | Laser beam (an electric barrier underwater). Only a sneaking Captain Catfood gets through. A vertical run of `!` becomes one beam with an emitter at its foot. |
| `T` | Trampoline, 2 tiles wide (starting at this cell) |
| `W` | Seesaw, 5 tiles wide (starting at this cell). Land on the high end to flip it; the first flip launches 3 chains. |
| `c` | Golden chain |
| `h` | Heart |
| `f` | Jetpack fuel |
| `G` | Secret gem (one per non-boss level) |
| `*` | Twinkling star, a hint that a secret is near (decoration only) |
| `S` | Start (exactly one) |
| `C` | Checkpoint flag |
| `E` | Exit flag (normal levels) |
| `B` | Boss spawn (boss levels) |
| `b` | Baby croc |
| `a` | Armored baby croc (2 hits) |
| `p` | Flyer: robot pigeon in worlds 1 and 2, robo fish in world 3, robo vulture in world 4 |
| `k` | Robo crab |
| `j` | Jellyfish (floats up and down in place) |
| `m` | Mummy (2 hits) |
| `s` | Scarab beetle |
| `1` `2` `3` | Hint sign showing Captain Acorn, Captain Bones or Captain Catfood |

Walkers (`b a k m s`) fall to the ground and walk, turning at walls and ledges, so place them in row 12 on ground. Flyers and jellyfish float where they are placed.

## The `LB` builder

`new LB(width)` makes an empty 17-row grid. Every method returns `this`, so calls chain. Cells outside the grid are ignored.

| Method | What it does |
|---|---|
| `set(x, y, ch)` | One cell |
| `rect(x, y, w, h, ch)` | Fill a rectangle |
| `ground(x, w, top = 13)` | Solid ground from row `top` to the bottom, `w` columns wide. A higher `top` makes a raised block or a ledge. Leave gaps between `ground` calls for pits. |
| `plat(x, y, w)` | A one-way platform row |
| `chains(x, y, n)` | `n` chains in a row going right |
| `chainsV(x, y, n)` | `n` chains in a column going down |
| `dirtWall(x, w = 2, groundTop = 13, top = 0)` | A dirt wall from row `top` down to the ground |
| `crackWall(x, w = 2, groundTop = 13, top = 0)` | The same in cracked rock |
| `laser(x, groundTop = 13, top = 0)` | A one-column laser from row `top` down to the ground |
| `room(x, w, door, y = 11)` | A small closed room on the ground: a roof at row `y - 1`, a solid right wall, and a door column on the left made of `'X'`, `'D'` or `'!'`. The interior is columns `x + 1` to `x + w - 1`, rows `y` to 12. With the default `y` it is 3 tiles tall including the roof, so every hero can jump over it. |
| `pocket(x)` | A hollow under the floor: a 3-wide dirt hatch at row 13 (columns `x` to `x + 2`) over an empty space at rows 14 and 15 (columns `x - 1` to `x + 3`). Captain Bones digs down into it. |
| `rows()` | Returns the grid as strings |

Example (the start of Water Tower Climb):

```ts
const b = new LB(110);
b.ground(0, 20).set(2, 12, 'S').set(7, 12, '2').dirtWall(11).chains(14, 12, 3);
b.ground(23, 8).set(25, 12, '1').set(28, 12, 'f');
```

That is: ground for 20 columns, the start, a Bones sign, a full-height dirt wall at columns 11 and 12, three chains past it, a pit, more ground with an Acorn sign and a fuel can.

## Level options

```ts
{ id: '3-3', world: 3, name: 'Sunken Ship', water: true, theme: 'ship', rows: sunkenShip() }
```

- `id`: `'<world>-<level>'`. The save file only accepts ids of that shape, and the music picks a level's variation from the second number.
- `world`: 1 to 4. Picks the tileset, backdrop, decals, flyer kind, dirt color and music.
- `boss`: `'turkey' | 'croc' | 'shark' | 'sphinx'`. Makes it a boss arena (see below).
- `water: true`: underwater. Heroes wear scuba gear and swim (tap or hold jump), there is no jetpack, `!` barriers are electric, landings puff bubbles instead of dust, and bounces are gentler. All of World 3 uses it.
- `theme`: a special look that replaces the world's.
  - `'tomb'`: inside a pyramid, with a torch-lit backdrop and tomb decals. Mummy Tomb puts solid rows across the top as a ceiling, so full-height gates there start below it.
  - `'ship'`: a sunken shipwreck, with its own plank tileset (`tilesship`), backdrop and decals.

## Boss arenas

The four boss levels are 30 columns wide with solid walls in columns 0 and 29, ground at row 13, a few one-way platforms and a heart. They have a `B` instead of an `E`. When the boss is beaten it drops 10 chains (`BOSS_CHAINS`) and the exit flag appears at column 15 on the row-13 floor, so keep that spot clear. The shark spawns where `B` is (it swims); the other bosses stand on the floor below their `B`.

## Secrets

Every normal level hides one gem (`G`) behind a hero power, usually with a couple of bonus chains, and a `*` twinkle nearby as a hint. Patterns used so far:

- A high ledge only the jetpack reaches (Rooftop Run, Desert Dunes).
- A `pocket` to dig down into (Pigeon Alley, Pyramid Steps, and a hand-made one in Recess Rush).
- A `room` behind cracked rock, dirt or a laser (Water Tower Climb, Jungle Gym, Bubble Bay, Jellyfish Jungle, Sunken Ship, Mummy Tomb).
- A chamber above a dirt ceiling that Captain Bones digs up into (Croc's Hideout).

A secret must never block the way to the exit.

## Rules the tests enforce

`src/levels.test.ts` checks every level, and the deploy workflow won't publish if any check fails:

1. **Shape:** exactly 17 rows, all the same length.
2. **Start and goal:** exactly one `S`. Normal levels have exactly one `E` and no `B`; boss levels have exactly one `B` and no `E`.
3. **Chain count:** `chainCount()` matches the grid (see below).
4. **Solid footing:** the cell under every `S`, `E` and `C` is `#`, and all 5 cells under every `W` are `#`.
5. **Secrets:** exactly one `G` in a normal level, none in a boss level.
6. **A safe start:** no enemy (`b a k m s j p`) in any column up to 14 tiles right of the start (or anywhere left of it).
7. **Rooms stay small:** a hero gate (`D`, `!` or `X` in row 12) that does not reach the ceiling is a door to an optional room, and the room (door plus roof) must be at most 3 tiles tall, so every hero can jump over it.
8. **Signs before gates:** a full-height gate (from the ceiling, or the top of the level, down to the ground) needs the matching sign (`2` for dirt, `3` for a laser, `1` for cracked rock) somewhere in the 12 columns before it, in any row. Only the first column of a wide gate is checked.

"Ceiling" means the rows at the top that are solid all the way across (none in most levels, two in Mummy Tomb).

Some things are not tested but matter:

- Walls 4 or more tiles tall with open space above need the jetpack. The game's wrong-hero nudge points players to Captain Acorn there, but a `1` sign helps too.
- Keep checkpoints every short section, and put one right before anything tricky.
- Chains past the exit are fine: the exit only counts when the hero stands on the ground at the flag, so players can jump past it to grab them.

## How chains are counted

```ts
chainCount(def) = (number of 'c' cells) + (number of 'W' seesaws) * 3 + (def.boss ? 10 : 0)
```

That total is the "/ N" on the HUD and the map. Collecting all of it earns the level's crown, so every chain must be reachable: each seesaw's 3 chains are launched mostly straight up so they land back near the seesaw, and the boss's 10 chains scatter across the arena. Chains near the hero drift toward them (56 px on Easy, 40 px on Medium and Hard), but only with a clear line, never through a wall or a laser.

## Adding a level

The game assumes 4 worlds of 4 levels, with the boss last in each world. If you change that, also update:

- `MAX_LEVEL` in `src/save.ts` (highest level index).
- The map layout in `src/scenes/MapScene.ts` (`NODE_X`, `ROW_Y`, and the "World N Open!" check `to % 4 === 0`).
- `WORLD_NAMES` in `src/levels.ts`, and the world's backdrop, tileset, decals, flyer kind, dirt and dust tints, and song if you add a world.

Replacing a level in place needs none of that: change its builder function, run `npm test`, and play it with `?level=N`.
