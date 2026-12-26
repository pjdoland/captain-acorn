import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import { BACKDROPS, backdropKey, ensureBackdrop, addBackdrop, scrollBackdrop, type LiveLayer } from './backdrop';
import { BACKDROP_ART } from './artScenes';
import { LEVELS } from './levels';
import { GAME_W, GAME_H } from './constants';
import { FakeScene, drawLog, installFakeDocument, resetDrawLog } from './test/fakeCanvas';

let undoDocument: () => void;
beforeAll(() => {
  undoDocument = installFakeDocument();
});
afterAll(() => undoDocument());
beforeEach(() => resetDrawLog());

const asScene = (s: FakeScene) => s as unknown as Phaser.Scene;
const keysOf = (k: string) => [BACKDROPS[k].sky, ...BACKDROPS[k].layers.map((l) => l.key)];

describe('backdrop table', () => {
  it('has a backdrop for every level', () => {
    for (const l of LEVELS) expect(BACKDROPS[backdropKey(l)], l.id).toBeDefined();
  });

  it('picks the special theme over the world', () => {
    expect(backdropKey(LEVELS.find((l) => l.id === '3-3')!)).toBe('ship');
    expect(backdropKey(LEVELS.find((l) => l.id === '4-3')!)).toBe('tomb');
    expect(backdropKey(LEVELS.find((l) => l.id === '2-1')!)).toBe('w2');
  });

  it('is used by the levels, the title (w1) and the map and ending (w2), with nothing unused', () => {
    const used = new Set([...LEVELS.map(backdropKey), 'w1', 'w2']);
    expect([...used].sort()).toEqual(Object.keys(BACKDROPS).sort());
  });

  it.each(Object.keys(BACKDROPS))('%s: every texture it names has a drawer', (k) => {
    for (const key of keysOf(k)) expect(BACKDROP_ART[key], key).toBeDefined();
  });

  it.each(Object.keys(BACKDROPS))('%s: sane haze, factors and sizes', (k) => {
    const bd = BACKDROPS[k];
    expect(bd.hazeColor).toMatch(/^#[0-9a-f]{6}$/);
    const [sw, sh] = BACKDROP_ART[bd.sky];
    expect([sw, sh]).toEqual([GAME_W, GAME_H]);
    let lastFactor = -1;
    for (const l of bd.layers) {
      if (l.haze !== undefined) {
        expect(l.haze).toBeGreaterThanOrEqual(0);
        expect(l.haze).toBeLessThanOrEqual(1);
      }
      // Back to front: each layer scrolls at least as fast as the one behind it.
      expect(l.factor).toBeGreaterThan(lastFactor);
      expect(l.factor).toBeLessThan(1);
      lastFactor = l.factor;
      const [w, h] = BACKDROP_ART[l.key];
      expect(w).toBeGreaterThanOrEqual(GAME_W);
      expect(h).toBeLessThanOrEqual(GAME_H);
      if (l.drift !== undefined) expect(l.drift).toBeGreaterThan(0);
    }
  });

  it('only lets the clouds drift', () => {
    for (const bd of Object.values(BACKDROPS)) for (const l of bd.layers) expect(l.drift !== undefined).toBe(l.key === 'clouds');
  });

  it('has no unused backdrop art', () => {
    const used = new Set(Object.keys(BACKDROPS).flatMap(keysOf));
    expect(Object.keys(BACKDROP_ART).filter((k) => !used.has(k))).toEqual([]);
  });
});

describe('ensureBackdrop', () => {
  it('draws exactly the textures one backdrop needs, at their sizes', () => {
    const s = new FakeScene();
    ensureBackdrop(asScene(s), 'w3');
    expect([...s.texMap.keys()].sort()).toEqual(keysOf('w3').sort());
    for (const k of keysOf('w3')) expect(s.size(k)).toEqual(BACKDROP_ART[k].slice(0, 2));
    expect(drawLog.problems).toEqual([]);
  });

  it('frees the previous backdrop but keeps the shared clouds', () => {
    const s = new FakeScene();
    ensureBackdrop(asScene(s), 'w1');
    const clouds = s.texMap.get('clouds');
    ensureBackdrop(asScene(s), 'w4');
    expect([...s.texMap.keys()].sort()).toEqual(keysOf('w4').sort());
    expect(s.texMap.get('clouds')).toBe(clouds);
    ensureBackdrop(asScene(s), 'tomb');
    expect(s.texMap.has('clouds')).toBe(true);
    for (const k of keysOf('w4')) if (k !== 'clouds') expect(s.texMap.has(k)).toBe(false);
  });

  it('does not redraw textures that are already there', () => {
    const s = new FakeScene();
    ensureBackdrop(asScene(s), 'w2');
    const before = new Map(s.texMap);
    ensureBackdrop(asScene(s), 'w2');
    for (const [k, t] of s.texMap) expect(t).toBe(before.get(k));
  });

  it('falls back to the city for an unknown key', () => {
    const s = new FakeScene();
    ensureBackdrop(asScene(s), 'nowhere');
    expect([...s.texMap.keys()].sort()).toEqual(keysOf('w1').sort());
  });

  it('tints hazy layers toward the haze colour, and leaves the sky and clouds alone', () => {
    const s = new FakeScene();
    ensureBackdrop(asScene(s), 'w1');
    const hazeFill = (key: string) => {
      const calls = s.canvas(key).calls;
      const i = calls.findIndex(([m, a]) => m === '=globalCompositeOperation' && a[0] === 'source-atop');
      if (i < 0) return null;
      const alpha = calls.slice(i).find(([m]) => m === '=globalAlpha')![1][0];
      const color = calls.slice(i).find(([m]) => m === '=fillStyle')![1][0];
      return { alpha, color };
    };
    // far1 sets its own haze; mid and near use the defaults for their distance.
    expect(hazeFill('far1')).toEqual({ alpha: 0.4, color: BACKDROPS.w1.hazeColor });
    expect(hazeFill('mid1')).toEqual({ alpha: 0.2, color: BACKDROPS.w1.hazeColor });
    expect(hazeFill('near1')).toEqual({ alpha: 0.1, color: BACKDROPS.w1.hazeColor });
    expect(hazeFill('sky1')).toBe(null);
    expect(hazeFill('clouds')).toBe(null);
  });
});

describe('addBackdrop and scrollBackdrop', () => {
  it('adds the sky and one fixed tile sprite per layer, back to front', () => {
    const s = new FakeScene();
    const layers = addBackdrop(asScene(s), 'ship');
    expect(s.added).toEqual([['image', 'skyship'], ...BACKDROPS.ship.layers.map((l) => ['tileSprite', l.key])]);
    expect(layers.map((l) => l.factor)).toEqual(BACKDROPS.ship.layers.map((l) => l.factor));
    expect(layers.every((l) => l.drift === 0)).toBe(true);
    // Each tile sprite is as tall as its texture and spans the screen.
    layers.forEach((l, i) => {
      const args = (l.sprite as unknown as { args: unknown[] }).args;
      expect(args[2]).toBe(GAME_W);
      expect(args[3]).toBe(BACKDROP_ART[BACKDROPS.ship.layers[i].key][1]);
    });
  });

  it('gives drifting clouds their drift', () => {
    const layers = addBackdrop(asScene(new FakeScene()), 'w2');
    expect(layers[0].drift).toBeGreaterThan(0);
  });

  it('scrolls each layer by its factor plus its drift over time', () => {
    const mk = (factor: number, drift: number): LiveLayer => ({ sprite: { tilePositionX: 0 } as Phaser.GameObjects.TileSprite, factor, drift });
    const layers = [mk(0.1, 0), mk(0.5, 0.01)];
    scrollBackdrop(layers, 1000, 2000);
    expect(layers[0].sprite.tilePositionX).toBeCloseTo(100);
    expect(layers[1].sprite.tilePositionX).toBeCloseTo(520);
  });
});
