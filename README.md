# Captain Acorn

A run-and-jump browser game designed with Evan (age 5). Captain Acorn, a squirrel in robot armor, teams up with Captain Bones (a dog) and Captain Catfood (a cat) to get the golden chains back from the Crocodile and his helper, the Robot Turkey, then dives to an underwater reef to face the Robo Shark and treks to the desert pyramids to face the Robo Sphinx and its mummies.

See [PLAN.md](PLAN.md) for the game design.

Play it online: https://pjdoland.github.io/captain-acorn/

## Play locally

```sh
npm install
npm run dev
```

Open the URL Vite prints (http://localhost:5173). `npm run dev` also listens on your network, so a tablet on the same Wi-Fi can open the "Network" URL.

## Controls

| Action | Keyboard | Touch |
|---|---|---|
| Move | Arrows or A/D | Left/right buttons |
| Jump (hold in the air for Acorn's jetpack; underwater, tap or hold to swim up) | Space, Up, or W | JUMP |
| Power: shoot acorns / dig / sneak (hold to keep firing or digging) | X, K, or Enter | Hero button |
| Switch hero | 1/2/3, Tab, or Q | Tap a hero at the top |
| Pause | Esc or P | II button |
| Mute | M | Pause menu |

On the world map, the button at the top left (or **Tab**) switches between **Easy**, **Medium** and **Hard** (Easy is the default; see PLAN.md for what changes). Grown-ups can hold **Shift+U** for 2 seconds to unlock every level.

On touch screens the whole bottom-left corner is the move control (left or right of its middle) and the bottom-right corner is jump (far side) and power, so small fingers don't need to hit the buttons exactly.

## Developer notes

- Stack: Phaser 3.90, TypeScript, Vite.
- Pushing to `main` deploys to GitHub Pages via `.github/workflows/deploy.yml`.
- `npm run build` type-checks and writes a static site to `dist/`. It uses relative paths, so it can be hosted anywhere.
- URL options: `?level=N` jumps straight to level N (0 to 15); `?debug` shows physics boxes.
- All art is drawn in code in `src/art.ts` (Worlds 1 and 2, heroes) and `src/artWorlds.ts` (Worlds 3 and 4), backgrounds in `src/artScenes.ts` (city, playground, reef, desert, the underground tomb and the sunken ship), stacked as parallax layers by `src/backdrop.ts`, with shared helpers in `src/draw.ts`. All sound effects are synthesized in `src/audio.ts`, and the chiptune music in `src/music.ts` (a 16-step sequencer with one theme per world, a variation per level, and a remix per boss). To swap in real sprites, load images with the same texture keys.
- Levels are built in `src/levels.ts` with a small grid builder; the legend is at the top of that file.
- Progress is saved in the browser's localStorage under `captain-acorn-save-v1` (with a `.backup` copy written first); every field is checked on load.
- `npm test` runs level sanity checks (`src/levels.test.ts`); the deploy workflow runs them before building.
