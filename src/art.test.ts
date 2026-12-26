import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import { generateArt, createAnims, drawHero, drawTurkey, drawBigCroc, TURKEY_FEATHERS, FEATHER_COLORS, type Pose } from './art';
import { generateWorldArt, createWorldAnims, SHARK_TEETH } from './artWorlds';
import { generateSceneArt, BACKDROP_ART, DECAL_THEMES, DECAL_W, DECAL_H, CHAIN_GLINT_FRAMES } from './artScenes';
import { generateUiArt, generateUiKit, ensureLogo, ensureGroundStrip } from './artUi';
import { generateFreedArt } from './artFreed';
import { ensureMenuArt, heroKey, addMenuImage } from './artMenu';
import { tex, baseScale, TILESET_W, TILE_FRAMES } from './draw';
import { HERO_KINDS } from './heroes';
import { DIFFICULTIES } from './difficulty';
import { LEVELS } from './levels';
import { tilesetKey, DECAL_KINDS } from './terrain';
import { FakeCanvas, FakeScene, drawLog, installFakeDocument, madeCanvases, resetDrawLog } from './test/fakeCanvas';

/*
 * Art smoke tests: every generator runs against a fake canvas, and every texture the game asks for by
 * name exists with the size the code expects. This is the contract between the art modules and the
 * scenes and entities that use them.
 */

const asScene = (s: FakeScene) => s as unknown as Phaser.Scene;

let undoDocument: () => void;
/** One scene with everything drawn, the way the game has it after boot plus the menus. */
let all: FakeScene;
let problems: string[];

beforeAll(() => {
  undoDocument = installFakeDocument();
  resetDrawLog();
  all = new FakeScene();
  const s = asScene(all);
  generateArt(s);
  createAnims(s);
  ensureMenuArt(s);
  ensureLogo(s);
  ensureGroundStrip(s, 'tiles1');
  ensureGroundStrip(s, 'tiles2');
  for (const [k, [w, h, draw]] of Object.entries(BACKDROP_ART)) tex(s, k, w, h, draw);
  problems = [...drawLog.problems];
});
afterAll(() => undoDocument());

const has = (key: string) => all.texMap.has(key);
const size = (key: string) => all.size(key);

describe('art generation', () => {
  it('draws without bad numbers or bad images', () => {
    expect(problems).toEqual([]);
  });

  it('actually draws something into every texture', () => {
    for (const [key, t] of all.texMap) {
      const drew = t.canvas.calls.some(([m]) => !m.startsWith('=') && m !== 'scale' && m !== 'save' && m !== 'restore');
      expect(drew, key).toBe(true);
    }
  });

  it('refreshes every texture after drawing it', () => {
    for (const [key, t] of all.texMap) expect(t.refreshed, key).toBe(1);
  });

  it('is idempotent: running the generators again draws nothing new', () => {
    const before = all.texMap.size;
    const ops = drawLog.ops;
    const s = asScene(all);
    generateArt(s);
    createAnims(s);
    ensureMenuArt(s);
    ensureLogo(s);
    expect(all.texMap.size).toBe(before);
    expect(drawLog.ops).toBe(ops);
  });

  it('each generator works on its own in a fresh scene', () => {
    for (const gen of [generateSceneArt, generateUiArt, generateUiKit, generateWorldArt, generateFreedArt, ensureLogo]) {
      const s = new FakeScene();
      expect(() => gen(asScene(s)), gen.name).not.toThrow();
      expect(s.texMap.size, gen.name).toBeGreaterThan(0);
    }
  });

  it('draws the hero poses at any scale without errors', () => {
    resetDrawLog();
    const poses: Pose[] = ['run', 'jump', 'fall', 'hurt', 'idle', 'blink', 'cheer', 'fidget'];
    for (const kind of HERO_KINDS) {
      for (const pose of poses) {
        for (const scuba of [false, true]) {
          for (const scale of [1, 2.5]) {
            const c = new FakeCanvas(Math.ceil(48 * scale), Math.ceil(48 * scale)).getContext('2d');
            c.scale(scale, scale);
            expect(() => drawHero(c, kind, 1, scuba, pose)).not.toThrow();
          }
        }
      }
    }
    expect(drawLog.problems).toEqual([]);
  });

  it('draws every boss face', () => {
    resetDrawLog();
    const c = new FakeCanvas(200, 140).getContext('2d');
    for (const f of ['normal', 'tired', 'ouch', true, false] as const) drawTurkey(c, f, 3);
    for (const m of ['normal', 'open', 'tired', 'ouch'] as const) drawBigCroc(c, m);
    expect(drawLog.problems).toEqual([]);
  });
});

describe('texture contracts', () => {
  const HERO_POSES = ['idle', 'blink', 'cheer', 'fidget', 'jump', 'fall', 'hurt'];

  it.each(HERO_KINDS)('%s has every frame and pose, in and out of scuba gear, at 48x48', (kind) => {
    for (const skin of [kind, `${kind}-scuba`]) {
      for (const k of [`${skin}-0`, `${skin}-1`, ...HERO_POSES.map((p) => `${skin}-${p}`)]) {
        expect(has(k), k).toBe(true);
        expect(size(k), k).toEqual([48, 48]);
      }
    }
    expect(size(`${kind}-badge`)).toEqual([32, 32]);
  });

  it.each(HERO_KINDS)('%s has hi-res menu sprites (3x)', (kind) => {
    for (const pose of ['idle', 'cheer'] as const) {
      for (const scuba of [false, true]) {
        const k = heroKey(kind, pose, scuba);
        expect(size(k), k).toEqual([144, 144]);
        expect(baseScale(asScene(all), k)).toBeCloseTo(1 / 3);
      }
    }
  });

  it('names the menu hero textures predictably', () => {
    expect(heroKey('dog', 'idle')).toBe('hi-dog-idle');
    expect(heroKey('cat', 'cheer', true)).toBe('hi-cat-scuba-cheer');
  });

  it('has the hi-res bosses for the title and ending', () => {
    expect(size('hi-turkey')).toEqual([256, 256]);
    expect(size('hi-bigcroc')).toEqual([400, 220]);
    expect(size('hi-bigcroc-sorry')).toEqual([400, 220]);
    expect(size('bigcroc-sorry')).toEqual([200, 110]);
  });

  it('addMenuImage shows a hi-res texture at its logical size', () => {
    const s = new FakeScene();
    ensureMenuArt(asScene(s));
    const img = addMenuImage(asScene(s), 10, 20, 'hi-turkey', 0.9) as unknown as { args: unknown[]; calls: [string, unknown[]][] };
    expect(img.args.slice(0, 3)).toEqual([10, 20, 'hi-turkey']);
    expect(img.calls).toEqual([['setScale', [0.45]]]);
  });

  it('draws the menu heroes in their real idle pose once the hero art exists, and a run frame before', () => {
    // Everything a hero drawing does happens on scratch canvases, so compare those drawing steps.
    const steps = (draw: (s: FakeScene) => void) => {
      madeCanvases.length = 0;
      draw(new FakeScene());
      return madeCanvases.map((c) => c.calls.map(([m]) => m).join(',')).join('|');
    };
    const menuIdle = (withHeroArt: boolean) => (s: FakeScene) => {
      if (withHeroArt) tex(asScene(s), 'acorn-idle', 48, 48, () => undefined);
      // Let only the first texture ensureMenuArt makes (hi-acorn-idle) be drawn.
      const real = asScene(s).textures.createCanvas.bind(asScene(s).textures);
      let first = true;
      (s.textures as { createCanvas: unknown }).createCanvas = (k: string, w: number, h: number) => {
        if (!first) return null;
        first = false;
        return real(k, w, h);
      };
      ensureMenuArt(asScene(s));
    };
    const pose = (p: Pose) => (s: FakeScene) => tex(asScene(s), 'x', 48, 48, (c) => drawHero(c, 'acorn', 0, false, p), 3);
    expect(steps(menuIdle(false))).toBe(steps(pose('run')));
    expect(steps(menuIdle(true))).toBe(steps(pose('idle')));
    expect(steps(pose('idle'))).not.toBe(steps(pose('run')));
  });

  it('has the Robot Turkey with every feather count, mood and ouch face', () => {
    for (const k of ['turkey', 'turkey-ouch']) expect(size(k)).toEqual([128, 128]);
    for (let n = 0; n <= TURKEY_FEATHERS; n++) {
      for (const k of [`turkey-${n}`, `turkey-tired-${n}`, `turkey-ouch-${n}`]) expect(size(k), k).toEqual([128, 128]);
    }
  });

  it('has a feather shot (and its pulse) for every feather color', () => {
    FEATHER_COLORS.forEach((_c, i) => {
      expect(size(`feather-${i}`)).toEqual([40, 20]);
      expect(size(`feather-${i}-pulse`)).toEqual([40, 20]);
    });
    // The turkey picks a color by feathers left modulo the palette.
    for (let n = 0; n < TURKEY_FEATHERS; n++) expect(has(`feather-${n % FEATHER_COLORS.length}`)).toBe(true);
  });

  it('has the Crocodile in every mood', () => {
    for (const k of ['bigcroc', 'bigcroc-open', 'bigcroc-tired', 'bigcroc-ouch']) expect(size(k), k).toEqual([200, 110]);
  });

  it('has Robo Shark with every tooth count and mood', () => {
    expect(size('shark')).toEqual([200, 100]);
    expect(size('shark-ouch')).toEqual([200, 100]);
    for (let n = 0; n <= SHARK_TEETH; n++) {
      for (const mode of ['normal', 'open', 'tired']) expect(size(`shark-${mode}-${n}`)).toEqual([200, 100]);
    }
  });

  it('has Robo Sphinx in every mode', () => {
    for (const k of ['sphinx', 'sphinx-glow', 'sphinx-fire', 'sphinx-tired', 'sphinx-ouch']) expect(size(k), k).toEqual([190, 140]);
  });

  it('has every boss projectile with its pulse', () => {
    for (const k of ['tooth', 'orb']) {
      expect(has(k)).toBe(true);
      expect(size(`${k}-pulse`)).toEqual(size(k));
    }
  });

  it('has the bits bosses and enemies break into', () => {
    for (const k of ['plate-bit', 'bolt-bit', 'feather-bit', 'tooth-bit', 'rock-bit', 'wrap-bit']) expect(has(k), k).toBe(true);
  });

  it('has a freed animal for every robot enemy that hides one', () => {
    for (const k of ['croc', 'crab', 'scarab', 'pigeon', 'fish', 'vulture', 'jelly']) expect(has(`freed-${k}`), k).toBe(true);
  });

  it('has two walk frames for every small enemy', () => {
    for (const base of ['crocb', 'croca', 'pigeon', 'crab', 'fish', 'jelly', 'mummy', 'mummyb', 'scarab', 'vulture']) {
      expect(has(`${base}-0`), base).toBe(true);
      expect(size(`${base}-1`), base).toEqual(size(`${base}-0`));
    }
  });

  it('has a full tileset for every level, 32px tall', () => {
    for (const k of ['tiles1', 'tiles2', 'tiles3', 'tiles4', 'tilesship']) expect(size(k), k).toEqual([TILESET_W, 32]);
    for (const l of LEVELS) expect(has(tilesetKey(l)), l.id).toBe(true);
    expect(TILESET_W / 32).toBe(TILE_FRAMES);
  });

  it('has ground strips for the menus', () => {
    expect(size('strip-tiles1')).toEqual([32, 128]);
    expect(size('strip-tiles2')).toEqual([32, 128]);
    expect(ensureGroundStrip(asScene(all), 'tiles3')).toBe('strip-tiles3');
  });

  it('has every decal frame, inside the decal sheet', () => {
    const t = all.textures.get('decals');
    expect(size('decals')).toEqual([DECAL_W * DECAL_KINDS, DECAL_H * DECAL_THEMES.length]);
    expect(t.frames.size).toBe(DECAL_KINDS * DECAL_THEMES.length);
    for (const theme of DECAL_THEMES) {
      for (let i = 0; i < DECAL_KINDS; i++) {
        const f = t.frames.get(`${theme}-${i}`);
        expect(f, `${theme}-${i}`).toBeDefined();
        expect(f!.x + f!.w).toBeLessThanOrEqual(DECAL_W * DECAL_KINDS);
        expect(f!.y + f!.h).toBeLessThanOrEqual(DECAL_H * DECAL_THEMES.length);
        expect([f!.w, f!.h]).toEqual([DECAL_W, DECAL_H]);
      }
    }
  });

  it('has the chain glint frames and halo, matching the chain', () => {
    const t = all.textures.get('chain-glint');
    expect(size('chain')).toEqual([30, 26]);
    expect(size('chain-glint')).toEqual([30 * CHAIN_GLINT_FRAMES, 26]);
    for (let f = 0; f < CHAIN_GLINT_FRAMES; f++) expect(t.frames.get(f)).toEqual({ x: f * 30, y: 0, w: 30, h: 26 });
    expect(size('chain-halo')).toEqual([48, 48]);
  });

  it('has the checkpoint flag and goal flag pieces', () => {
    for (const k of ['flag-pole', 'flag-on', 'flag-off']) expect(size(k), k).toEqual([32, 64]);
    for (const k of ['flag-cloth-off', 'flag-cloth-on-0', 'flag-cloth-on-1']) expect(size(k), k).toEqual([20, 20]);
    for (const k of ['goal-pole', 'goal']) expect(size(k), k).toEqual([48, 96]);
    for (const k of ['goal-cloth-0', 'goal-cloth-1']) expect(size(k), k).toEqual([30, 36]);
  });

  it('has map tokens for every state and size, and a difficulty icon for every difficulty', () => {
    for (const r of [28, 36]) for (const color of ['gold', 'red', 'stone']) expect(size(`token-${color}-${r}`)).toEqual([(r + 6) * 2, (r + 6) * 2 + 6]);
    for (const d of DIFFICULTIES) expect(size(`icon-diff-${d}`)).toEqual([32, 32]);
  });

  it('has the touch buttons and UI kit, with hi-res cards', () => {
    for (const k of ['tbtn-move', 'tbtn-jump', 'tbtn-power', 'ui-pause', 'ui-warn', 'gem-slot', 'path-stone', 'ui-slot']) expect(has(k), k).toBe(true);
    for (const [k, w, h] of [['ui-card', 600, 330], ['ui-ribbon', 380, 84], ['rosette', 66, 92], ['certificate', 560, 250], ['logo', 860, 250]] as const) {
      expect(size(k), k).toEqual([w * 2, h * 2]);
      expect(baseScale(asScene(all), k), k).toBe(0.5);
    }
  });

  it('has every backdrop layer at its table size', () => {
    for (const [k, [w, h]] of Object.entries(BACKDROP_ART)) expect(size(k), k).toEqual([w, h]);
  });
});

describe('animations', () => {
  it('only uses frames that exist', () => {
    expect(all.animMap.size).toBeGreaterThan(0);
    for (const [key, a] of all.animMap) {
      expect(a.frames.length, key).toBeGreaterThan(0);
      for (const f of a.frames) expect(has(f.key), `${key} uses ${f.key}`).toBe(true);
      expect(a.frameRate, key).toBeGreaterThan(0);
      expect(a.repeat, key).toBe(-1);
    }
  });

  it('has a run cycle for every hero, in and out of water', () => {
    for (const k of HERO_KINDS) {
      expect(all.anims.exists(`${k}-run`)).toBe(true);
      expect(all.anims.exists(`${k}-scuba-run`)).toBe(true);
    }
  });

  it('has the walk and fly cycles the enemies play', () => {
    const used = ['crocb-walk', 'croca-walk', 'crab-walk', 'mummy-walk', 'mummyb-walk', 'scarab-walk', 'pigeon-fly', 'fish-fly', 'vulture-fly', 'jelly-swim'];
    for (const k of used) expect(all.anims.exists(k), k).toBe(true);
    // A walker starts on the first frame of its animation's texture.
    for (const k of used) expect(has(`${k.split('-')[0]}-0`), k).toBe(true);
  });

  it('does not create an animation twice', () => {
    const s = new FakeScene();
    generateArt(asScene(s));
    createAnims(asScene(s));
    const n = s.animMap.size;
    createAnims(asScene(s));
    createWorldAnims(asScene(s));
    expect(s.animMap.size).toBe(n);
  });
});

describe('texture keys named in the game code', () => {
  /**
   * Every game source file (not tests), as text, keyed by its path under src. Read with Node's fs (loaded
   * by a computed name, so the game's type checking does not need Node's types). A Vite `?raw` glob
   * would be simpler, but it confuses the coverage report for the files it reads.
   */
  let SOURCES: Record<string, string> = {};
  beforeAll(async () => {
    const fsName = 'node:fs';
    const fs = (await import(/* @vite-ignore */ fsName)) as {
      readdirSync(dir: URL, opts: { recursive: true }): string[];
      readFileSync(file: URL, enc: 'utf8'): string;
    };
    const src = new URL('./', import.meta.url);
    for (const rel of fs.readdirSync(src, { recursive: true })) {
      const f = rel.replace(/\\/g, '/');
      if (!f.endsWith('.ts') || f.endsWith('.test.ts') || f.startsWith('test/')) continue;
      SOURCES[`./${f}`] = fs.readFileSync(new URL(f, src), 'utf8');
    }
  });

  /**
   * String-literal texture keys passed straight to a texture call (setTexture, add.image, add.sprite,
   * tileSprite, particles, group create, textures.exists, makeButton's icon, addMenuImage,
   * ensureGroundStrip) and the boss break-apart bits. Literals inside nested calls (heroKey('idle'),
   * play('flag-wave'), getData('floor')) are not texture keys, so only top-level arguments count.
   */
  function literalKeys(): Map<string, string> {
    const found = new Map<string, string>();
    const call = /\.(?:setTexture|image|sprite|tileSprite|particles|create|staticImage|staticSprite)\(|\b(?:addMenuImage|ensureGroundStrip|makeButton)\(|textures\.exists\(/g;
    for (const [file, text] of Object.entries(SOURCES)) {
      text.split('\n').forEach((line, n) => {
        const where = `${file}:${n + 1}`;
        for (const m of line.matchAll(call)) {
          let depth = 1;
          let quote = '';
          let lit = '';
          for (const ch of line.slice(m.index! + m[0].length)) {
            if (quote) {
              if (ch === quote) {
                if (depth === 1 && quote === "'" && /^[a-z][a-z0-9-]*$/.test(lit)) found.set(lit, where);
                quote = '';
                lit = '';
              } else lit += ch;
              continue;
            }
            if (ch === "'" || ch === '`' || ch === '"') quote = ch;
            else if (ch === '(') depth++;
            else if (ch === ')' && --depth === 0) break;
            else if (ch === '{' && depth === 1) break;
          }
        }
        for (const m of line.matchAll(/\{ key: '([a-z][a-z0-9-]*)', n: /g)) found.set(m[1], where);
      });
    }
    return found;
  }

  it('reads the game sources', () => {
    expect(Object.keys(SOURCES)).toContain('./scenes/LevelScene.ts');
    expect(Object.keys(SOURCES).some((f) => f.endsWith('.test.ts'))).toBe(false);
  });

  it('finds the texture calls (the scan itself works)', () => {
    const keys = literalKeys();
    for (const k of ['decals', 'chain-glint', 'heart-empty', 'icon-sound-on', 'hi-bigcroc-sorry', 'tooth-bit', 'tiles1']) {
      expect(keys.has(k), k).toBe(true);
    }
    // Animation keys and data keys are not picked up.
    for (const k of ['flag-wave', 'floor', 'idle', 'cheer']) expect(keys.has(k), k).toBe(false);
  });

  it('every one of them is generated', () => {
    const missing = [...literalKeys()].filter(([k]) => !has(k)).map(([k, where]) => `${k} (${where})`);
    expect(missing).toEqual([]);
  });
});
