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
  /** How far the layer is blended toward the backdrop's haze colour (0..1). Far layers get the most. */
  haze?: number;
}

export interface Backdrop {
  sky: string;
  /** Atmospheric haze, close to the sky's horizon colour. Layers are blended toward it when drawn. */
  hazeColor: string;
  layers: BackdropLayer[];
}

/** Default haze strength per layer kind: the further away, the hazier. */
const HAZE = { far: 0.34, mid: 0.2, near: 0.1 };

const CLOUDS: BackdropLayer = { key: 'clouds', factor: 0.04, drift: 0.006 };

export const BACKDROPS: Record<string, Backdrop> = {
  // Pale cool blue morning air over the city.
  w1: { sky: 'sky1', hazeColor: '#cfe6f7', layers: [CLOUDS, { key: 'far1', factor: 0.1, haze: 0.4 }, { key: 'mid1', factor: 0.22 }, { key: 'near1', factor: 0.4 }] },
  // Warm cream afternoon light at the playground.
  w2: { sky: 'sky2', hazeColor: '#fbeccb', layers: [CLOUDS, { key: 'far2', factor: 0.1 }, { key: 'mid2', factor: 0.22 }, { key: 'near2', factor: 0.42 }] },
  // Teal water.
  w3: { sky: 'sky3', hazeColor: '#0f7c99', layers: [{ key: 'far3', factor: 0.08 }, { key: 'mid3', factor: 0.2, haze: 0.24 }, { key: 'near3', factor: 0.4, haze: 0.12 }] },
  // Peach desert heat.
  w4: { sky: 'sky4', hazeColor: '#fcd9b0', layers: [CLOUDS, { key: 'far4', factor: 0.1 }, { key: 'mid4', factor: 0.22 }, { key: 'near4', factor: 0.42 }] },
  // Smoky amber torchlight.
  tomb: { sky: 'skytomb', hazeColor: '#4a3020', layers: [{ key: 'fartomb', factor: 0.1, haze: 0.4 }, { key: 'midtomb', factor: 0.25, haze: 0.24 }, { key: 'neartomb', factor: 0.45, haze: 0.12 }] },
  // Deep blue-teal sea.
  ship: { sky: 'skyship', hazeColor: '#0b4560', layers: [{ key: 'farship', factor: 0.08, haze: 0.4 }, { key: 'midship', factor: 0.22, haze: 0.24 }, { key: 'nearship', factor: 0.42, haze: 0.12 }] },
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

function hazeOf(l: BackdropLayer): number {
  if (l.haze !== undefined) return l.haze;
  if (l.key.startsWith('far')) return HAZE.far;
  if (l.key.startsWith('mid')) return HAZE.mid;
  if (l.key.startsWith('near')) return HAZE.near;
  return 0;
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
    const layer = bd.layers.find((l) => l.key === k);
    const strength = layer && k !== 'clouds' ? hazeOf(layer) : 0;
    tex(scene, k, w, h, (c) => {
      draw(c);
      if (strength <= 0) return;
      // Blend the layer's own pixels toward the haze colour (transparent parts stay transparent).
      c.save();
      c.globalCompositeOperation = 'source-atop';
      c.globalAlpha = strength;
      c.fillStyle = bd.hazeColor;
      c.fillRect(0, 0, w, h);
      c.restore();
    });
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
    return { sprite, factor: l.factor, drift: l.drift ?? 0 };
  });
}

/** Scrolls the layers for a camera position and a clock (for drifting clouds). */
export function scrollBackdrop(layers: LiveLayer[], scrollX: number, timeMs: number): void {
  for (const l of layers) l.sprite.tilePositionX = scrollX * l.factor + timeMs * l.drift;
}
