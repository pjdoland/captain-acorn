# Captain Acorn

A run-and-jump browser game designed with Evan (age 5).

The Crocodile and his helper, the Robot Turkey, have snatched every golden chain in town. Captain Acorn, a squirrel in robot armor, teams up with Captain Bones (a dog) and Captain Catfood (a cat) to get them back: across the city rooftops, through the school playground, down to an underwater reef to face the Robo Shark, and out to the desert pyramids to face the Robo Sphinx and its mummies.

**Play it online:** https://pjdoland.github.io/captain-acorn/

Everything in the game (art, sound effects and music) is made in code at runtime. There are no image or audio files.

## How to play

Run, jump, collect golden chains, and reach the goal flag at the end of each level. Bop robot enemies by jumping on them. Each of the three heroes has a power, and some spots in a level need a particular hero. You can switch heroes at any time.

### Controls

| Action | Keyboard | Touch |
|---|---|---|
| Move | Left/Right arrows, or A/D | Bottom-left corner (left or right half) |
| Jump | Space, Up, or W | Bottom-right corner, far right |
| Jetpack (Captain Acorn) | Hold jump in the air | Hold jump |
| Swim (underwater) | Tap jump for a stroke, hold to keep rising | Same |
| Power: shoot, dig, sneak | X, K, or Enter | Bottom-right corner, left part (the orange button) |
| Switch hero | 1 / 2 / 3, or Tab / Q to cycle | Tap a hero at the top of the screen |
| Pause | Esc or P | Pause button, top right |
| Mute | M | Sound button in the pause menu |

Holding the power button keeps Captain Acorn firing and Captain Bones digging. Captain Catfood's sneak is a toggle.

On touch screens the on-screen buttons are only a guide: the whole bottom-left area (below the middle of the screen) is the move control, and the whole bottom-right area is power and jump. Several fingers work at once, so you can run, jump and use a power together, and you can slide a finger from one button to another.

Switching browser tabs or putting the tablet to sleep pauses the game.

### The heroes

| Key | Hero | Power |
|---|---|---|
| 1 | **Captain Acorn** (squirrel) | Throws acorns that bop enemies, break cracked rock, and can even grab a heart that is out of reach. Holding jump in the air fires a jetpack (watch the fuel bar; it refills on the ground and from fuel cans). No jetpack underwater. |
| 2 | **Captain Bones** (dog) | Digs through dirt (sand underwater): in front first, then above his head, then below his feet. Hold Up (or jump) while digging to dig upward first, which opens a hole big enough to jump up through. |
| 3 | **Captain Catfood** (cat) | Sneaks: turns see-through and tiptoes past lasers and electric barriers. Sneaking only beats lasers, not enemies. It switches itself off a moment after she is through. |

Captain Catfood is the fastest and jumps highest; Captain Bones is a little slower and jumps a little lower.

If you push against something for about two seconds that only another hero can get past (dirt, cracked rock, a laser, or a wall too tall to jump), that hero's icon at the top bounces, glows and calls out.

### Worlds and levels

There are 4 worlds with 4 levels each. The fourth level of every world is a boss fight.

| World | Levels | Boss | Enemies |
|---|---|---|---|
| 1. City Rooftops | Rooftop Run, Pigeon Alley, Water Tower Climb | **Robot Turkey** | Baby crocs, robot pigeons |
| 2. School Playground | Recess Rush, Jungle Gym, Croc's Hideout | **The Crocodile** | Baby crocs, armored baby crocs, robot pigeons |
| 3. Underwater Reef | Bubble Bay, Jellyfish Jungle, Sunken Ship | **Robo Shark** | Robo crabs, jellyfish, robo fish |
| 4. Desert Pyramids | Desert Dunes, Pyramid Steps, Mummy Tomb | **Robo Sphinx** | Mummies, scarab beetles, robo vultures |

- World 2 has trampolines and seesaws (land on the high end to flip it; the first flip launches a bundle of chains).
- World 3 is underwater: everyone wears scuba gear and swims, and the barriers are electric.
- Sunken Ship takes place in a shipwreck, and Mummy Tomb inside a pyramid.
- Armored baby crocs lose their armor on the first hit and need a second. Mummies unwrap on the first hit.
- Beaten enemies pop out of their robot shells as happy animals and run, fly or swim home.

**Bosses** can only be hurt while they are dizzy (stars over their head, a bouncing arrow, and a gold health bar). Every boss winds up with a squash and a red blink before it shoots or charges, so you can see it coming. Stomps do 2 damage and acorns do 1. Touching a dizzy boss is safe.

- **Robot Turkey** struts and shoots its tail feathers (they grow back), charges into a wall and gets dizzy, then flaps up and lands with a spread of three feathers.
- **The Crocodile** walks, lunges with its jaws open, gets dizzy, then either calls two baby crocs or hops at you.
- **Robo Shark** cruises and shoots its teeth (they grow back), charges at you, and sinks to the sea floor dizzy after a bonk. It calls robo fish.
- **Robo Sphinx** walks, fires three laser orbs from its eyes, pounces and gets dizzy when it lands. It calls a mummy and a scarab.

Beating a boss drops 10 chains, and then the goal flag appears.

### Chains, hearts, secrets and crowns

- **Golden chains** are scattered through every level. Chains near you drift toward you. Grabbing several quickly plays a rising scale, and the last one in the level plays a fanfare.
- **Hearts** refill health. **Fuel cans** refill Captain Acorn's jetpack.
- **Checkpoint flags** raise their flag when you reach them. That is where you come back after losing all your hearts. Flying over a checkpoint still counts.
- **The goal flag** only counts when you are standing on the ground next to it, so you can jump or fly past it to grab chains beyond it.
- **Secret gems:** every non-boss level hides one gem behind a hero power (a high ledge for the jetpack, a hollow to dig down into, a room behind cracked rock, dirt or a laser, and so on). A twinkling star nearby hints where it is.
- **Crowns:** collect every chain in a level (including the boss's 10) to earn a crown on the map. A world where every level has a crown gets a gold star.

At the end of a level a card counts up your chains, then shows the crown and the gem if you earned them. Tap (or press Space or Enter) to skip the count and again to go on.

### The world map

Pick a level with the arrow keys (Up and Down jump between worlds) or by tapping it; one tap plays. Each level shows your best chain count, a crown, and a gem if you found its secret. Winning a level opens the next one with a little animation. Esc goes back to the title screen.

**Grown-ups:** hold **Shift+U** on the map for 2 seconds to unlock every level.

### Difficulty

The button at the top left of the map (or **Tab** on the map) cycles **Easy**, **Medium** and **Hard**. Easy is the default and is tuned for a 5-year-old. The choice is saved.

| | Easy | Medium | Hard |
|---|---|---|---|
| Hearts | 3 | 3 | 2 |
| Small enemy speed | normal | 1.25x | 1.5x |
| Boss movement speed | normal | 1.12x | 1.25x |
| Boss health | normal | 1.3x | 1.6x |
| Boss dizzy time | 3.2 s | 2.5 s | 1.9 s |
| Time between boss shots | normal | 0.8x | 0.65x |
| Boss shot speed | normal | 1.15x | 1.3x |
| Safe (flashing) time after a hit | 1.5 s | 1.3 s | 1.0 s |
| Checkpoints refill hearts | yes | yes | no |
| Out of hearts | back to the last checkpoint | back to the last checkpoint | back to the start of the level, and the checkpoints reset |
| Lasers and electric barriers | only push you back | push back and cost a heart | push back and cost a heart |
| Falling into a pit | a bubble floats you back to safe ground, no heart lost | lose a heart, back to the last checkpoint | lose a heart, back to the last checkpoint |
| Chain magnet reach | 56 px | 40 px | 40 px |

There is no game over on any difficulty. Running out of hearts just sends you back with full hearts.

### Saving

Progress saves automatically in the browser (localStorage): unlocked levels, your best chain count per level, secrets found, the difficulty, mute, and the last level you played. If storage is blocked (for example in some private browsing modes) the game still works; it just won't remember progress.

### Music and sound

Every sound effect is synthesized live with the Web Audio API, and so is the music: an 8-bit chiptune with a theme for each world, a variation for each level, a faster remix for each boss, a cheerful reprise after a boss, and its own tunes for the title, map and ending. Press **M** (or use the pause menu) to mute; the setting is saved. Browsers only allow sound after the first tap or key press, so the game starts its audio then. See [docs/AUDIO.md](docs/AUDIO.md).

### Devices

The game runs in any modern browser and scales to fit the screen (it is drawn at 960x540 and letterboxed).

- **Desktop and laptop:** keyboard controls.
- **Tablets**, including iPads and Amazon Kindle Fire tablets (Silk browser): the touch controls appear automatically. Backgrounds for other worlds are freed from memory so small tablets don't run out, and drawing avoids canvas features older tablet browsers lack.
- **Phones:** works the same way as tablets; landscape is best.

## For developers

### Quick start

```sh
npm install
npm run dev
```

Open the URL Vite prints (http://localhost:5173). `npm run dev` also listens on your network, so a tablet on the same Wi-Fi can open the "Network" URL.

| Command | What it does |
|---|---|
| `npm run dev` | Dev server with hot reload, on your network too |
| `npm run build` | Type-checks, then writes a static site to `dist/` (relative paths, so it can be hosted in any folder) |
| `npm run preview` | Serves the built `dist/` folder |
| `npm run typecheck` | Type-checks only |

URL options:

- `?level=N` jumps straight to level N (0 to 15, in the order of the table above).
- `?debug` draws the physics bodies.

In the browser console, `game`, `touch`, `audioOut` and `currentMusicId` are available for poking at the running game.

### Testing

- `npm test` runs the Vitest unit tests (`src/**/*.test.ts`), including the level sanity checks described in [docs/LEVELS.md](docs/LEVELS.md).
- `npm run test:coverage` runs the unit tests with a coverage report.
- `npm run test:e2e` runs the Playwright end-to-end tests in `e2e/`. They start their own Vite server on port 4180, so they don't clash with a dev server you already have running.

### Deploying

Every push to `main` deploys to GitHub Pages through `.github/workflows/deploy.yml`: it runs `npm ci`, `npm test`, and `npm run build`, then publishes `dist/`. If the tests fail, nothing is deployed.

### Project layout

```
index.html            page shell (loads the Fredoka web font)
src/
  main.ts             Phaser game config, audio unlock, font wait
  constants.ts        tile size, screen size, text style
  heroes.ts           hero names, speeds and jump strengths
  levels.ts           all 16 level layouts (ASCII grids built in code) and chain counting
  difficulty.ts       Easy / Medium / Hard settings
  save.ts             localStorage save with validation and a backup copy
  controls.ts         keyboard input plus the shared touch state
  audio.ts            synthesized sound effects, mute, master limiter
  music.ts            chiptune sequencer and song list
  backdrop.ts         parallax backgrounds (drawn on demand)
  ui.ts               the big rounded menu button
  draw.ts             canvas drawing helpers, tex(), terrain edge tiles
  art*.ts             all the code-drawn art (heroes, enemies, worlds, scenery, UI, menus)
  scenes/             Boot, Title, Map, Level, Hud, Pause, Ending, Wipe
  entities/           Hero, Enemies, Bosses, Seesaw
e2e/                  Playwright end-to-end tests
docs/                 developer documentation
PLAN.md               the original design plan (historical)
```

### More docs

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): scenes, the level scene, entities, physics, input, saving, audio and performance.
- [docs/ART.md](docs/ART.md): how the code-drawn art works, the style rules, and a texture key reference.
- [docs/LEVELS.md](docs/LEVELS.md): how to build a level, the map legend, and the rules the tests enforce.
- [docs/AUDIO.md](docs/AUDIO.md): sound effects and music.
- [PLAN.md](PLAN.md): the original game plan.
