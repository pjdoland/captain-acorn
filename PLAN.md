# Captain Acorn: Game Plan

A run-and-jump browser game designed with Evan (age 5).

> **Status: this is the original design plan, kept for history.** The game has shipped and grown well beyond it. For how the game works today, see the [README](README.md) and the docs in [docs/](docs/): [ARCHITECTURE.md](docs/ARCHITECTURE.md), [ART.md](docs/ART.md), [LEVELS.md](docs/LEVELS.md) and [AUDIO.md](docs/AUDIO.md).
>
> What changed or shipped beyond this plan:
>
> - **The heroes have names:** the Robot Dog is **Captain Bones** and the Robot Cat is **Captain Catfood**. Their name pops up over their head when you switch to them.
> - **Four worlds, not two:** World 3 (Underwater Reef, with swimming and the Robo Shark) and World 4 (Desert Pyramids, with the Robo Sphinx) were added, for 16 levels in all. The Crocodile is the World 2 boss rather than the last one.
> - **Difficulty modes:** Easy, Medium and Hard (the table below is still accurate; the README has a fuller one).
> - **Music:** synthesized chiptune with a theme per world, a variation per level, a remix per boss and a reprise after each boss.
> - **Secrets and goals:** a hidden gem in every normal level, crowns for collecting every chain, gold stars for perfect worlds, and a level-complete tally card.
> - **Art passes:** heroes, enemies, bosses, terrain, backgrounds and UI were all redrawn (still in code, with no image files): idle and cheer poses, freed animals popping out of beaten robots, boss intros and wind-ups, parallax backdrops with haze, a tomb and a sunken ship.
> - **Polish:** iris-wipe transitions between screens, a wrong-hero nudge, an Easy pit-rescue bubble, a chain magnet, multi-touch controls with big touch zones, and an ending certificate.
> - **Tooling:** levels are hand-written ASCII grids in `src/levels.ts` (not Tiled), the project layout differs from the "proposed" one below, the game is deployed to GitHub Pages, and there are unit and end-to-end tests.
>
> A few details below are out of date: the controls table (see the README for the full set of keys), the enemy-free start (it is 14 tiles, checked by the tests), and the questions at the end (the Dog's and Cat's names have been chosen).

## The Story

The Crocodile wants every golden chain in town for himself. With his helper, the Robot Turkey, and an army of robot pigeons and baby crocs, he is snatching up all the golden Cuban link chains. Captain Acorn, a squirrel in robot armor, teams up with his robot Dog and robot Cat friends to get the chains back.

## Characters

### Heroes (player can switch between them)

| Character | Suit power | Notes |
|---|---|---|
| **Captain Acorn** (squirrel) | Shoots acorns; jetpack for short flights | Main hero, starts every level |
| **Robot Dog** | Digs tunnels through dirt blocks: forward, up (hold Up to dig up first), or down | Opens hidden paths and secret areas |
| **Robot Cat** | Sneaks through lasers and electric barriers (sneaking does not protect her from enemies) | Gets through guarded areas |

- Switching: press a key (or tap a character icon) to swap heroes at any time.
- Lasers and electric barriers hurt and push back anyone who is not a sneaking Cat.
- Levels include spots that need a specific hero (dirt wall for Dog, laser guard zone for Cat, high ledge for Acorn's jetpack), so all three matter.

### Villains

| Character | Role |
|---|---|
| **The Crocodile** | Main villain and final boss. Wants all the golden chains. |
| **Robot Turkey** | The Crocodile's helper. Boss of World 1. |
| **Robot Pigeons** | Swoop down from the sky. |
| **Baby Crocs** | Walk back and forth and snap. Jump on them to defeat. |
| **Armored Baby Crocs** | Tougher baby crocs. Jumping on them only knocks off the armor; need a second hit or an acorn shot. |

## Collectibles

- **Golden chains**: scattered through every level. Count shown on screen. Saved between sessions.
- **Hearts**: refill health.
- **Jetpack fuel**: small refills for Acorn's jetpack.

## Worlds and Levels

### World 1: City Rooftops
1. **Rooftop Run**: learn to run, jump, and collect chains.
2. **Pigeon Alley**: robot pigeons, introduce Acorn's acorn shots.
3. **Water Tower Climb**: vertical level, jetpack practice, Dog digging intro.
4. **Boss: Robot Turkey** on the tallest skyscraper. Turkey gobbles, charges, and flaps up high. It shoots its tail feathers at you (one at a time while strutting, three when it lands), and they grow back. Hit it with acorns when it gets tired.

### World 2: School Playground
1. **Recess Rush**: trampolines, a seesaw (land on the high end to flip it and launch chains), sandbox for Dog to dig.
2. **Jungle Gym**: monkey bars, armored baby crocs, Cat sneaking intro.
3. **Croc's Hideout**: under the playground, uses all three heroes.
4. **Final Boss: The Crocodile** in the big sandbox. Get all the chains back.

### World 3: Underwater Reef
Everyone wears scuba gear (mask, air tank, flippers). Tap or hold jump to swim up; let go to sink slowly.
Acorn's acorns break cracked rock, Dog digs through sand, and Cat sneaks through electric barriers.
Enemies: robo crabs, jellyfish, robo fish.
1. **Bubble Bay**: learn to swim; first cracked-rock wall.
2. **Jellyfish Jungle**: jellyfish, sand wall, electric barrier.
3. **Sunken Ship**: all three heroes.
4. **Boss: Robo Shark**. Cruises, shoots its teeth at you (they grow back), charges, and sinks to the sea floor dizzy after a bonk. Calls robo fish.

### World 4: Desert Pyramids
Enemies: mummies (the first stomp unwraps them), scarab beetles, robo vultures.
1. **Desert Dunes**: gaps, mummies, a sand wall.
2. **Pyramid Steps**: climb the pyramid; jetpack wall; laser trap.
3. **Mummy Tomb**: inside a pyramid; all three heroes.
4. **Final Boss: Robo Sphinx**. Shoots laser orbs from its eyes, pounces, and calls mummies.

## Rules (built for a 5-year-old)

- **3 hearts.** Getting bumped loses one heart.
- **No game over.** Losing all hearts restarts at the last checkpoint with full hearts. Infinite tries.
- **Checkpoints** every short section (flag poles or acorn trees).
- Falling into a pit (Easy): a bubble floats you back to the last solid ground, no heart lost. (Medium and Hard: it costs a heart and returns you to the checkpoint.)
- Lasers (Easy) only push you back; on Medium and Hard they also cost a heart.
- Pushing against something only another hero can pass for about 2 seconds makes that hero's icon bounce, glow and call out.
- Every level has one optional secret (a gem and bonus chains) behind a hero power, hinted by a twinkle. Found secrets show a gem on the map.
- Collecting every chain in a level shows a crown on the map; a world with every level perfect gets a gold star.
- The first 15 tiles of every level are free of enemies.
- Short levels (1 to 3 minutes each).

### Difficulty

Chosen with the button at the top left of the world map (or Tab). Easy is the rules above.

| | Easy | Medium | Hard |
|---|---|---|---|
| Hearts | 3 | 3 | 2 |
| Enemy speed | normal | 1.25x | 1.5x |
| Boss health | normal | +30% | +60% |
| Boss dizzy time | 3.2 s | 2.5 s | 1.9 s |
| Boss shots | normal | faster, more often | fastest, most often |
| Safe time after a hit | 1.5 s | 1.3 s | 1.0 s |
| Checkpoints refill hearts | yes | yes | no |
| Out of hearts | last checkpoint | last checkpoint | start of the level |
| Lasers cost a heart | no | yes | yes |
| Falling in a pit | float back, no heart lost | lose a heart, back to checkpoint | lose a heart, back to checkpoint |
| Chain magnet reach | 56 px | 40 px | 40 px |

## Look and Sound

- **Cartoony and bright.** Start with code-drawn placeholder shapes, swap in real sprites later (possibly Evan's drawings).
- **Sound effects** generated with the Web Audio API (jumps, acorn shots, chain pickups, gobbles, barks, meows).
- **Music**: techno-style 8-bit chiptune, also synthesized live. Each world has its own theme (driving A-minor techno for the rooftops, bouncy D major for the playground, a dreamy echoing tune underwater, an exotic "snake charmer" scale in the desert), each level is a variation (different chords, arpeggio, bass, drums and melody), and each boss gets a faster, harder remix. The title, map and ending have their own tunes.

## Controls

| Action | Keyboard | Touch |
|---|---|---|
| Move | Left/Right arrows (or A/D) | On-screen left/right buttons |
| Jump | Space or Up | Jump button |
| Power (shoot/dig/sneak) | X | Power button |
| Jetpack | Hold Jump in the air (Acorn only) | Hold Jump button |
| Switch hero | 1/2/3 or Tab | Tap hero icons at top of screen |
| Pause | Esc or P | Pause button |

Touch controls show automatically on touch devices.

## Technical Plan

### Stack
- **Phaser 3** game framework (Arcade physics, scenes, input, cameras).
- **Vite** dev server and build.
- **TypeScript**.
- Levels built with the **Tiled** map editor (JSON tilemaps), or simple hand-written level data to start.
- Static build, runs in any modern browser on laptop or tablet.

### Project structure (proposed)
```
src/
  main.ts              # Phaser game config
  scenes/
    BootScene.ts       # generate placeholder textures
    TitleScene.ts
    WorldMapScene.ts   # pick a level
    LevelScene.ts      # shared level logic
    BossScene.ts
    HudScene.ts        # hearts, chain count, hero icons
    PauseScene.ts
  entities/
    Hero.ts            # shared movement, health
    Acorn.ts, Dog.ts, Cat.ts
    enemies/           # Pigeon, BabyCroc, ArmoredBabyCroc
    bosses/            # RobotTurkey, Crocodile
  systems/
    input.ts           # keyboard + touch unified
    audio.ts           # Web Audio sound effects
    music.ts           # chiptune music sequencer and songs
    save.ts            # localStorage progress
  levels/              # level data (JSON)
```

### Saving
- `localStorage` stores unlocked levels, total chains, and best chain count per level.
- Wrapped in try/catch so the game still works if storage is blocked.

### Hosting
- Run locally with `npm run dev`. Can add hosting later if wanted.

## Milestones

1. **Moving squirrel**: Vite + Phaser + TS setup, Captain Acorn runs and jumps on a flat test level with placeholder art.
2. **First real level**: Rooftop Run with chains, checkpoints, hearts, HUD, baby crocs.
3. **Hero powers**: acorn shots, jetpack, hero switching, Dog digging, Cat sneaking.
4. **Enemies**: robot pigeons, armored baby crocs.
5. **Touch controls** for tablet.
6. **World 1 complete**: all levels plus Robot Turkey boss.
7. **Title screen, world map, saving.**
8. **World 2 complete**: playground levels plus Crocodile final boss.
9. **Sound effects and polish**: particles, screen shake, victory dance.
10. **Real art**: swap placeholders for cartoon sprites or Evan's drawings.

Play-test with Evan after each milestone and adjust.

### Status (2026-12-22)

Milestones 1 through 9 are built: all 16 levels across 4 worlds, all 4 bosses, hero switching and powers, touch controls, title screen, world map, saving, synthesized sound effects, and chiptune music. Milestone 10 (real art) is still open; everything uses code-drawn placeholder art for now.

## Questions for Later (ask Evan)

- What is the Crocodile's name?
- What are the Dog's and Cat's names?
- What does Captain Acorn do when he wins? (victory dance?)
- What color is each robot suit?
