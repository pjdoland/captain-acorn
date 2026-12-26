import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import {
  rng, tex, baseScale, quad, autoTiles, circle, ellipse, rrect, roundRectPath, poly, line, star, goldLink, dirtTile, crackedTile,
  gradientSky, surfaceSunburst, cloud, clouds, ribbonPath, groundShadow, drawTree, drawPalm, featherWing, finish,
  EDGE_LEFT, EDGE_RIGHT, EDGE_UNDER, TOP_EDGES, FILL_EDGES, FILL_VARIANTS, TILE_FRAMES, TILESET_W, OUT, TAU, type C,
} from './draw';
import { FakeCanvas, FakeScene, drawLog, installFakeDocument, resetDrawLog } from './test/fakeCanvas';

let undoDocument: () => void;
beforeAll(() => {
  undoDocument = installFakeDocument();
});
afterAll(() => undoDocument());
beforeEach(() => resetDrawLog());

const asScene = (s: FakeScene) => s as unknown as Phaser.Scene;

/** Wraps a context so every call is recorded as [method, args]. */
function recording(ctx: C): { ctx: C; calls: [string, unknown[]][] } {
  const calls: [string, unknown[]][] = [];
  const wrapped = new Proxy(ctx as unknown as Record<string, unknown>, {
    get(t, p) {
      const v = t[p as string];
      if (typeof v !== 'function') return v;
      return (...args: unknown[]) => {
        calls.push([p as string, args]);
        return (v as (...a: unknown[]) => unknown)(...args);
      };
    },
    set(t, p, v) {
      t[p as string] = v;
      return true;
    },
  });
  return { ctx: wrapped as unknown as C, calls };
}

describe('rng', () => {
  it('is deterministic for a seed', () => {
    const a = rng(42);
    const b = rng(42);
    for (let i = 0; i < 100; i++) expect(a()).toBe(b());
  });

  it('gives different sequences for different seeds', () => {
    const a = rng(1);
    const b = rng(2);
    expect([a(), a(), a()]).not.toEqual([b(), b(), b()]);
  });

  it('stays in [0, 1) and spreads values evenly', () => {
    const r = rng(12345);
    const buckets = Array(10).fill(0);
    for (let i = 0; i < 10000; i++) {
      const v = r();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
      buckets[Math.floor(v * 10)]++;
    }
    for (const n of buckets) expect(n).toBeGreaterThan(800);
  });

  it('works with seed 0 and negative seeds', () => {
    expect(rng(0)()).toBeGreaterThanOrEqual(0);
    const r = rng(-77);
    expect(r()).toBeLessThan(1);
  });

  it('pins the first values (art and decals depend on them staying the same)', () => {
    const r = rng(1);
    expect([r(), r(), r()].map((v) => v.toFixed(6))).toEqual(['0.627074', '0.002736', '0.527447']);
  });
});

describe('tex', () => {
  it('draws a texture once, at the given size, with round joins', () => {
    const s = new FakeScene();
    let calls = 0;
    let join = '';
    tex(asScene(s), 'thing', 30, 20, (c) => {
      calls++;
      join = c.lineJoin;
    });
    tex(asScene(s), 'thing', 30, 20, () => calls++);
    expect(calls).toBe(1);
    expect(join).toBe('round');
    expect(s.size('thing')).toEqual([30, 20]);
    expect(s.textures.get('thing').refreshed).toBe(1);
    expect(baseScale(asScene(s), 'thing')).toBe(1);
  });

  it('draws a scaled copy on a bigger canvas and remembers the scale', () => {
    const s = new FakeScene();
    let transform: DOMMatrix | undefined;
    tex(asScene(s), 'big', 48, 48, (c) => (transform = c.getTransform()), 3);
    expect(s.size('big')).toEqual([144, 144]);
    expect(transform!.a).toBe(3);
    expect(s.textures.get('big').customData.hiScale).toBe(3);
    expect(baseScale(asScene(s), 'big')).toBeCloseTo(1 / 3);
  });

  it('rounds fractional scaled sizes', () => {
    const s = new FakeScene();
    tex(asScene(s), 'odd', 15, 7, () => undefined, 1.5);
    expect(s.size('odd')).toEqual([23, 11]);
  });

  it('treats a zero or negative scale as 1', () => {
    const s = new FakeScene();
    tex(asScene(s), 'z', 10, 10, () => undefined, 0);
    tex(asScene(s), 'n', 10, 10, () => undefined, -2);
    expect(s.size('z')).toEqual([10, 10]);
    expect(s.size('n')).toEqual([10, 10]);
    expect(baseScale(asScene(s), 'z')).toBe(1);
  });

  it('does nothing if the canvas cannot be made', () => {
    const s = new FakeScene();
    const scene = { textures: { exists: () => false, createCanvas: () => null } } as unknown as Phaser.Scene;
    let drew = false;
    tex(scene, 'x', 10, 10, () => (drew = true));
    expect(drew).toBe(false);
    expect(s.texMap.size).toBe(0);
  });

  it('baseScale is 1 for a missing texture', () => {
    expect(baseScale(asScene(new FakeScene()), 'missing')).toBe(1);
  });
});

describe('tileset frame layout', () => {
  it('uses one bit per open side', () => {
    expect([EDGE_LEFT, EDGE_RIGHT, EDGE_UNDER]).toEqual([1, 2, 4]);
    expect(EDGE_LEFT | EDGE_RIGHT | EDGE_UNDER).toBe(7);
  });

  it('puts the edge frames right after the five base frames, with no gaps or overlaps', () => {
    expect(TOP_EDGES).toBe(5);
    expect(FILL_EDGES).toBe(TOP_EDGES + 8);
    expect(FILL_VARIANTS).toEqual([FILL_EDGES + 8, FILL_EDGES + 9]);
    expect(TILE_FRAMES).toBe(FILL_VARIANTS[FILL_VARIANTS.length - 1] + 1);
  });

  it('sizes the sheet to hold every frame', () => {
    expect(TILESET_W).toBe(TILE_FRAMES * 32);
  });
});

describe('autoTiles', () => {
  const style = { cap: '#22c55e', capDark: '#15803d', lip: 8, specks: ['#000', '#fff'] };

  function sheet() {
    const canvas = new FakeCanvas(TILESET_W, 32);
    return recording(canvas.getContext('2d'));
  }

  it('draws every edge frame and both fill variants into its own cell', () => {
    const { ctx, calls } = sheet();
    autoTiles(ctx, style);
    const drawnAt = calls.filter(([m]) => m === 'drawImage').map(([, a]) => a[1] as number);
    const cleared = calls.filter(([m]) => m === 'clearRect').map(([, a]) => a[0] as number);
    const expected: number[] = [];
    for (let f = TOP_EDGES; f < TILE_FRAMES; f++) expected.push(f * 32);
    expect([...drawnAt].sort((a, b) => a - b)).toEqual(expected);
    expect([...cleared].sort((a, b) => a - b)).toEqual(expected);
    expect(drawLog.problems).toEqual([]);
  });

  it('never draws over the five base frames', () => {
    const { ctx, calls } = sheet();
    autoTiles(ctx, style);
    for (const [m, a] of calls) {
      if (m === 'clearRect' || m === 'drawImage') expect(a[m === 'drawImage' ? 1 : 0] as number).toBeGreaterThanOrEqual(TOP_EDGES * 32);
    }
  });

  it('redraws the fill into the variant cells first when the style has a fill', () => {
    const { ctx } = sheet();
    const fills: number[] = [];
    autoTiles(ctx, { ...style, fill: (ox) => fills.push(ox) });
    expect(fills).toEqual(FILL_VARIANTS.map((f) => f * 32));
  });
});

describe('geometry', () => {
  it('quad passes through its end points and bends toward the control point', () => {
    const p0 = { x: 0, y: 0 };
    const p1 = { x: 50, y: 100 };
    const p2 = { x: 100, y: 0 };
    expect(quad(p0, p1, p2, 0)).toEqual(p0);
    expect(quad(p0, p1, p2, 1)).toEqual(p2);
    expect(quad(p0, p1, p2, 0.5)).toEqual({ x: 50, y: 50 });
  });

  it('constants', () => {
    expect(TAU).toBeCloseTo(Math.PI * 2);
    expect(OUT).toMatch(/^#[0-9a-f]{6}$/);
  });
});

describe('drawing helpers', () => {
  const ctx = () => new FakeCanvas(960, 540).getContext('2d');

  it('finish only strokes when given a line width', () => {
    const a = recording(ctx());
    finish(a.ctx, '#fff', 0);
    expect(a.calls.map(([m]) => m)).toEqual(['fill']);
    const b = recording(ctx());
    finish(b.ctx, '#fff', 2);
    expect(b.calls.map(([m]) => m)).toEqual(['fill', 'stroke']);
  });

  it('roundRectPath clamps the corner radius to fit the box', () => {
    const r = recording(ctx());
    roundRectPath(r.ctx, 0, 0, 10, 4, 50);
    for (const [m, a] of r.calls) if (m === 'arcTo') expect(a[4]).toBe(2);
    const n = recording(ctx());
    roundRectPath(n.ctx, 0, 0, 10, 10, -5);
    for (const [m, a] of n.calls) if (m === 'arcTo') expect(a[4]).toBe(0);
  });

  it('star draws ten points', () => {
    const r = recording(ctx());
    star(r.ctx, 0, 0, 10, 4, '#ff0');
    expect(r.calls.filter(([m]) => m === 'lineTo')).toHaveLength(9);
    expect(r.calls.filter(([m]) => m === 'moveTo')).toHaveLength(1);
  });

  it('every helper draws without errors or bad numbers', () => {
    const c = ctx();
    const p = { x: 10, y: 10 };
    expect(() => {
      circle(c, 5, 5, 3, '#fff');
      ellipse(c, 5, 5, 3, 2, '#fff', 1, 0.3);
      rrect(c, 0, 0, 10, 10, 3, '#fff');
      poly(c, [0, 0, 10, 0, 5, 5], '#fff');
      line(c, 0, 0, 5, 5, '#000', 2);
      goldLink(c, 4, 4, 0.5, 2);
      dirtTile(c, 32, '#a00', '#500', '#f00');
      crackedTile(c, 64, '#888', '#333');
      gradientSky(c, '#00f', '#fff');
      gradientSky(c, '#00f', '#fff', { x: 100, y: 100, r: 30, core: '#fff', glow: '255,255,255', halo: 80, glowAlpha: 0.5, hot: true });
      surfaceSunburst(c, 300, 'rgba(255,255,255,0.2)');
      cloud(c, 100, 100, 1);
      clouds(c, 3);
      ribbonPath(c, p, { x: 40, y: 0 }, { x: 80, y: 30 }, (t) => 5 - t * 3);
      ribbonPath(c, p, p, p, () => 2);
      groundShadow(c, 50, 400, 30, 6);
      drawTree(c, 200, 400, 1, 7);
      drawPalm(c, 300, 400, 1, 1);
      drawPalm(c, 300, 400, 0.6, -1);
      featherWing(c, 20, 20, 0, '#fff', '#000');
      featherWing(c, 20, 20, 1, '#fff', '#000', 1.4);
    }).not.toThrow();
    expect(drawLog.problems).toEqual([]);
    expect(drawLog.ops).toBeGreaterThan(100);
  });
});
