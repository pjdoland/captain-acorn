import { describe, expect, it } from 'vitest';
import { terrainFrame, mapData, tilesetKey, decalTheme, decalPlacements, heroForTile, T_PLATFORM, T_DIRT, T_CRACKED, DECAL_KINDS } from './terrain';
import { EDGE_LEFT, EDGE_RIGHT, EDGE_UNDER, TOP_EDGES, FILL_EDGES, FILL_VARIANTS, TILE_FRAMES } from './draw';
import { DECAL_THEMES } from './artScenes';
import { LEVELS, type LevelDef } from './levels';
import { TILE } from './constants';

const def = (over: Partial<LevelDef>): LevelDef => ({ id: '1-1', world: 1, name: 't', rows: [], ...over });

describe('terrainFrame', () => {
  // A 3x3 block in the middle of a 5-wide grid, floating in the air.
  const block = ['.....', '.###.', '.###.', '.###.', '.....'];

  it('gives an exposed top-left corner a top frame with left and under edges as needed', () => {
    expect(terrainFrame(block, 1, 1, 0)).toBe(TOP_EDGES + EDGE_LEFT);
    expect(terrainFrame(block, 2, 1, 0)).toBe(TOP_EDGES);
    expect(terrainFrame(block, 3, 1, 0)).toBe(TOP_EDGES + EDGE_RIGHT);
  });

  it('gives the sides fill frames with side edges', () => {
    expect(terrainFrame(block, 1, 2, 0)).toBe(FILL_EDGES + EDGE_LEFT);
    expect(terrainFrame(block, 3, 2, 0)).toBe(FILL_EDGES + EDGE_RIGHT);
  });

  it('gives the bottom row an underside edge', () => {
    expect(terrainFrame(block, 1, 3, 0)).toBe(FILL_EDGES + EDGE_LEFT + EDGE_UNDER);
    expect(terrainFrame(block, 2, 3, 0)).toBe(FILL_EDGES + EDGE_UNDER);
    expect(terrainFrame(block, 3, 3, 0)).toBe(FILL_EDGES + EDGE_RIGHT + EDGE_UNDER);
  });

  it('picks one of the plain fill frames for a fully buried cell', () => {
    const f = terrainFrame(block, 2, 2, 0);
    expect([FILL_EDGES, ...FILL_VARIANTS]).toContain(f);
  });

  it('treats a one-tile floating platform as open on every side', () => {
    expect(terrainFrame(['...', '.#.', '...'], 1, 1, 0)).toBe(TOP_EDGES + EDGE_LEFT + EDGE_RIGHT + EDGE_UNDER);
  });

  it('treats the level edges and the bottom as solid, and the top as open sky', () => {
    // Out of bounds left, right and below counts as solid, so a buried cell at the edge has no rims.
    expect([FILL_EDGES, ...FILL_VARIANTS]).toContain(terrainFrame(['#', '#'], 0, 1, 0));
    expect(terrainFrame(['#'], 0, 0, 0)).toBe(TOP_EDGES);
  });

  it('counts dirt and cracked rock as solid neighbours, but not platforms', () => {
    expect(terrainFrame(['D#X'], 1, 0, 0)).toBe(TOP_EDGES);
    expect(terrainFrame(['=#='], 1, 0, 0)).toBe(TOP_EDGES + EDGE_LEFT + EDGE_RIGHT);
  });

  it('only treats ground (#) above as a cover: dirt above still makes a top frame', () => {
    expect(terrainFrame(['D', '#'], 0, 1, 0)).toBe(TOP_EDGES);
  });

  it('is deterministic for the same level, and varies plain fill between cells', () => {
    const big = Array.from({ length: 12 }, () => '#'.repeat(30));
    const frames = new Set<number>();
    for (let y = 1; y < 11; y++) for (let x = 1; x < 29; x++) {
      const f = terrainFrame(big, x, y, 3);
      expect(terrainFrame(big, x, y, 3)).toBe(f);
      frames.add(f);
    }
    expect([...frames].sort()).toEqual([FILL_EDGES, ...FILL_VARIANTS].sort());
  });

  it('changes the fill pattern from level to level', () => {
    const big = Array.from({ length: 8 }, () => '#'.repeat(20));
    const pattern = (lvl: number) => mapData(big, lvl).map((r) => r.join(',')).join('|');
    expect(pattern(0)).not.toBe(pattern(1));
  });
});

describe('mapData', () => {
  it('maps every cell kind to its tileset frame', () => {
    const rows = ['.=DX!', '#####'];
    const data = mapData(rows, 0);
    expect(data[0]).toEqual([-1, T_PLATFORM, T_DIRT, T_CRACKED, -1]);
    expect(data[1].every((f) => f >= TOP_EDGES)).toBe(true);
  });

  it.each(LEVELS.map((l, i) => [l.id, l, i] as const))('%s only uses frames that exist in the tileset', (_id, l, i) => {
    const data = mapData(l.rows, i);
    expect(data).toHaveLength(l.rows.length);
    for (const row of data) {
      expect(row).toHaveLength(l.rows[0].length);
      for (const f of row) expect(f === -1 || (Number.isInteger(f) && f >= 0 && f < TILE_FRAMES)).toBe(true);
    }
  });

  it('never uses frames 0 and 1 (plain top and fill) now that every ground cell gets an edge frame', () => {
    for (const [i, l] of LEVELS.entries()) for (const row of mapData(l.rows, i)) expect(row).not.toContain(0);
  });
});

describe('tilesetKey', () => {
  it('uses the world tileset, or the shipwreck one', () => {
    expect(tilesetKey(def({ world: 2 }))).toBe('tiles2');
    expect(tilesetKey(def({ world: 3, theme: 'ship' }))).toBe('tilesship');
    expect(tilesetKey(def({ world: 4, theme: 'tomb' }))).toBe('tiles4');
  });
});

describe('decalTheme', () => {
  it('maps each world to its decal set, and special looks to their own', () => {
    expect([1, 2, 3, 4].map((w) => decalTheme(def({ world: w as 1 | 2 | 3 | 4 })))).toEqual(['city', 'playground', 'reef', 'desert']);
    expect(decalTheme(def({ world: 3, theme: 'ship' }))).toBe('ship');
    expect(decalTheme(def({ world: 4, theme: 'tomb' }))).toBe('tomb');
  });

  it('gives every level a decal theme that has art', () => {
    for (const l of LEVELS) expect(DECAL_THEMES).toContain(decalTheme(l));
  });
});

describe('decalPlacements', () => {
  it('is the same every time for the same level', () => {
    LEVELS.forEach((l, i) => expect(decalPlacements(l.rows, i, decalTheme(l))).toEqual(decalPlacements(l.rows, i, decalTheme(l))));
  });

  it('puts at least one decal in most levels', () => {
    const withDecals = LEVELS.filter((l, i) => decalPlacements(l.rows, i, decalTheme(l)).length > 0);
    expect(withDecals.length).toBeGreaterThan(LEVELS.length / 2);
  });

  it.each(LEVELS.map((l, i) => [l.id, l, i] as const))('%s: decals sit on open flat ground, spaced out, with valid frames', (_id, l, i) => {
    const rows = l.rows;
    const theme = decalTheme(l);
    const placed = decalPlacements(rows, i, theme);
    const cells: { x: number; y: number }[] = [];
    for (const d of placed) {
      const x = Math.floor(d.x / TILE);
      const y = (d.y - 3) / TILE;
      expect(Number.isInteger(y)).toBe(true);
      // The x jitter keeps the decal within its tile.
      expect(Math.abs(d.x - (x * TILE + TILE / 2))).toBeLessThanOrEqual(5);
      expect(rows[y][x]).toBe('#');
      expect(rows[y - 1][x]).not.toBe('#');
      expect(rows[y][x - 1]).toBe('#');
      expect(rows[y][x + 1]).toBe('#');
      for (let dx = -2; dx <= 2; dx++) {
        for (const dy of [1, 2]) {
          const ch = rows[y - dy]?.[x + dx];
          if (ch !== undefined) expect('.bakmspj', `cell ${x + dx},${y - dy} over a decal`).toContain(ch);
        }
      }
      const m = /^(\w+)-(\d+)$/.exec(d.frame)!;
      expect(m[1]).toBe(theme);
      expect(Number(m[2])).toBeLessThan(DECAL_KINDS);
      expect(typeof d.flip).toBe('boolean');
      cells.push({ x, y });
    }
    for (let a = 1; a < cells.length; a++) {
      if (cells[a].y === cells[a - 1].y) expect(cells[a].x - cells[a - 1].x).toBeGreaterThanOrEqual(3);
    }
  });

  it('places nothing on a grid with no flat ground', () => {
    expect(decalPlacements(['.....', '.....'], 0, 'city')).toEqual([]);
    expect(decalPlacements(['.#.#.', '#####'], 0, 'city').every((d) => d.y === TILE + 3)).toBe(true);
  });
});

describe('heroForTile', () => {
  it('asks Dog for dirt and Acorn for cracked rock', () => {
    expect(heroForTile(T_DIRT)).toBe('dog');
    expect(heroForTile(T_CRACKED)).toBe('acorn');
  });

  it('asks nobody for other tiles or no tile', () => {
    expect(heroForTile(T_PLATFORM)).toBe(null);
    expect(heroForTile(TOP_EDGES)).toBe(null);
    expect(heroForTile(-1)).toBe(null);
    expect(heroForTile(undefined)).toBe(null);
  });
});
