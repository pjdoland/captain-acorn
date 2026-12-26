import Phaser from 'phaser';
import { GAME_W } from './constants';
import type { LevelDef } from './levels';
import { BACKDROP_ART } from './artScenes';
import { tex } from './draw';

/*
 * Parallax backdrops. Each theme has a still sky plus layers that scroll at different speeds
 * (further away = slower), and optional drifting clouds. Near and middle layers are wider than the
 * screen so they repeat less often.
 */

export interface BackdropLayer {
  key: string;
  /** How fast it scrolls compared with the camera (0 = still, 1 = moves with the level). */
  factor: number;
  /** Extra automatic scroll in pixels per millisecond (clouds drifting). */
  drift?: number;
}

export interface Backdrop {
  sky: string;
  layers: BackdropLayer[];
}

const CLOUDS: BackdropLayer = { key: 'clouds', factor: 0.04, drift: 0.006 };

export const BACKDROPS: Record<string, Backdrop> = {
  w1: { sky: 'sky1', layers: [CLOUDS, { key: 'far1', factor: 0.1 }, { key: 'mid1', factor: 0.22 }, { key: 'near1', factor: 0.4 }] },
  w2: { sky: 'sky2', layers: [CLOUDS, { key: 'far2', factor: 0.1 }, { key: 'mid2', factor: 0.22 }, { key: 'near2', factor: 0.42 }] },
  w3: { sky: 'sky3', layers: [{ key: 'far3', factor: 0.08 }, { key: 'mid3', factor: 0.2 }, { key: 'near3', factor: 0.4 }] },
  w4: { sky: 'sky4', layers: [CLOUDS, { key: 'far4', factor: 0.1 }, { key: 'mid4', factor: 0.22 }, { key: 'near4', factor: 0.42 }] },
  tomb: { sky: 'skytomb', layers: [{ key: 'fartomb', factor: 0.1 }, { key: 'midtomb', factor: 0.25 }, { key: 'neartomb', factor: 0.45 }] },
  ship: { sky: 'skyship', layers: [{ key: 'farship', factor: 0.08 }, { key: 'midship', factor: 0.22 }, { key: 'nearship', factor: 0.42 }] },
};

/** Which backdrop a level uses: its special theme (tomb, ship) or its world. */
export function backdropKey(def: LevelDef): string {
  return def.theme ?? `w${def.world}`;
}

export interface LiveLayer {
  sprite: Phaser.GameObjects.TileSprite;
  factor: number;
  drift: number;
}

const keysOf = (bd: Backdrop) => [bd.sky, ...bd.layers.map((l) => l.key)];

/**
 * Draws this backdrop's textures if they aren't drawn yet, and frees every other backdrop's
 * (they take a lot of memory on small tablets). The shared clouds layer is kept.
 */
export function ensureBackdrop(scene: Phaser.Scene, key: string): void {
  const bd = BACKDROPS[key] ?? BACKDROPS.w1;
  const keep = new Set(keysOf(bd));
  for (const other of Object.values(BACKDROPS)) {
    for (const k of keysOf(other)) {
      if (!keep.has(k) && k !== 'clouds' && scene.textures.exists(k)) scene.textures.remove(k);
    }
  }
  for (const k of keep) {
    const [w, h, draw] = BACKDROP_ART[k];
    tex(scene, k, w, h, draw);
  }
}

/** Adds the sky and parallax layers to a scene, fixed to the screen, behind everything else. */
export function addBackdrop(scene: Phaser.Scene, key: string): LiveLayer[] {
  ensureBackdrop(scene, key);
  const bd = BACKDROPS[key] ?? BACKDROPS.w1;
  scene.add.image(0, 0, bd.sky).setOrigin(0).setScrollFactor(0).setDepth(-40);
  return bd.layers.map((l, i) => {
    const h = (scene.textures.get(l.key).getSourceImage() as HTMLCanvasElement).height;
    const sprite = scene.add.tileSprite(0, 0, GAME_W, h, l.key).setOrigin(0).setScrollFactor(0).setDepth(-35 + i);
    // Tone the busier layers down a little so the hero, enemies and pickups stand out against them.
    if (l.key.startsWith('mid') || l.key.startsWith('near')) sprite.setTint(0xdcdcdc);
    return { sprite, factor: l.factor, drift: l.drift ?? 0 };
  });
}

/** Scrolls the layers for a camera position and a clock (for drifting clouds). */
export function scrollBackdrop(layers: LiveLayer[], scrollX: number, timeMs: number): void {
  for (const l of layers) l.sprite.tilePositionX = scrollX * l.factor + timeMs * l.drift;
}
