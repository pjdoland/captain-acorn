# Captain Acorn

A run-and-jump browser game designed with Evan (age 5). Captain Acorn, a squirrel in robot armor, teams up with Robo Dog and Robo Cat to get the golden chains back from the Crocodile and his helper, the Robot Turkey.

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
| Jump (hold in the air for Acorn's jetpack) | Space, Up, or W | JUMP |
| Power: shoot acorns / dig / sneak | X, K, or Enter | Hero button |
| Switch hero | 1/2/3, Tab, or Q | Tap a hero at the top |
| Pause | Esc or P | II button |
| Mute | M | Pause menu |

On the world map, grown-ups can press **U** to unlock every level.

## Developer notes

- Stack: Phaser 3.90, TypeScript, Vite.
- Pushing to `main` deploys to GitHub Pages via `.github/workflows/deploy.yml`.
- `npm run build` type-checks and writes a static site to `dist/`. It uses relative paths, so it can be hosted anywhere.
- URL options: `?level=N` jumps straight to level N (0 to 7); `?debug` shows physics boxes.
- All art is drawn in code in `src/art.ts`, and all sounds are synthesized in `src/audio.ts`. To swap in real sprites, load images with the same texture keys.
- Levels are built in `src/levels.ts` with a small grid builder; the legend is at the top of that file.
- Progress is saved in the browser's localStorage under `captain-acorn-save-v1`.
