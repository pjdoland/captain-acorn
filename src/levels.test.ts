import { describe, expect, it } from 'vitest';
import { LEVELS, WORLD_NAMES, chainCount, BOSS_CHAINS, SEESAW_CHAINS } from './levels';

/** Sanity checks over every level layout, run in CI before each deploy. */

const ENEMIES = 'bakmsjp';
const GATE_SIGN: Record<string, string> = { D: '2', '!': '3', X: '1' };

function find(rows: string[], ch: string): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  rows.forEach((r, y) => [...r].forEach((c, x) => c === ch && out.push({ x, y })));
  return out;
}

const below = (rows: string[], x: number, y: number) => (y + 1 < rows.length ? rows[y + 1][x] : '');

describe.each(LEVELS.map((l) => [l.id, l] as const))('level %s', (_id, level) => {
  const rows = level.rows;
  const width = rows[0].length;

  it('is a 17-row grid with equal-length rows', () => {
    expect(rows).toHaveLength(17);
    for (const r of rows) expect(r).toHaveLength(width);
  });

  it('has one start, and one exit (or one boss)', () => {
    expect(find(rows, 'S')).toHaveLength(1);
    if (level.boss) {
      expect(find(rows, 'B')).toHaveLength(1);
      expect(find(rows, 'E')).toHaveLength(0);
    } else {
      expect(find(rows, 'E')).toHaveLength(1);
      expect(find(rows, 'B')).toHaveLength(0);
    }
  });

  it('counts its chains correctly', () => {
    const expected = find(rows, 'c').length + find(rows, 'W').length * SEESAW_CHAINS + (level.boss ? BOSS_CHAINS : 0);
    expect(chainCount(level)).toBe(expected);
  });

  it('puts the start, exit, checkpoints and seesaws on solid ground', () => {
    for (const ch of ['S', 'E', 'C']) {
      for (const { x, y } of find(rows, ch)) expect(below(rows, x, y), `${ch} at ${x},${y}`).toBe('#');
    }
    for (const { x, y } of find(rows, 'W')) {
      for (let dx = 0; dx < 5; dx++) expect(below(rows, x + dx, y), `seesaw tile ${x + dx}`).toBe('#');
    }
  });

  it('hides exactly one secret gem (none in boss arenas)', () => {
    expect(find(rows, 'G')).toHaveLength(level.boss ? 0 : 1);
  });

  it('keeps the first 14 tiles after the start free of enemies', () => {
    const start = find(rows, 'S')[0];
    rows.forEach((r, y) =>
      [...r].forEach((c, x) => {
        if (ENEMIES.includes(c)) expect(x > start.x + 14, `${c} at ${x},${y} is too close to the start`).toBe(true);
      }),
    );
  });

  it('keeps secret-room doors short enough for every hero to jump over the room', () => {
    // A gate that is not full height is a door to an optional room. The room (door plus roof) must be
    // at most 3 tiles tall, so the main path never depends on a hero power without a sign.
    let ceiling = 0;
    while (ceiling < rows.length && /^#+$/.test(rows[ceiling])) ceiling++;
    for (let x = 0; x < width; x++) {
      const gate = rows[12][x];
      if (!GATE_SIGN[gate]) continue;
      let y = 12;
      while (y > 0 && rows[y - 1][x] === gate) y--;
      if (y === ceiling) continue;
      expect(13 - (y - 1), `room door '${gate}' at column ${x} makes a room ${13 - (y - 1)} tiles tall`).toBeLessThanOrEqual(3);
    }
  });

  it('puts a matching hint sign before every full-height hero gate', () => {
    // Rows that are solid all the way across form a ceiling (the tomb has two).
    let ceiling = 0;
    while (ceiling < rows.length && /^#+$/.test(rows[ceiling])) ceiling++;
    for (let x = 0; x < width; x++) {
      const gate = rows[12][x];
      if (!GATE_SIGN[gate]) continue;
      // Full height: the gate runs from the ceiling (or the top of the level) down to the ground.
      // Shorter ones are doors to optional secret rooms and need no sign.
      let y = 12;
      while (y > 0 && rows[y - 1][x] === gate) y--;
      if (y !== ceiling || (x > 0 && rows[12][x - 1] === gate)) continue;
      const sign = GATE_SIGN[gate];
      const hasSign = rows.some((r) => r.slice(Math.max(0, x - 12), x).includes(sign));
      expect(hasSign, `gate '${gate}' at column ${x} needs a '${sign}' sign before it`).toBe(true);
    }
  });
});

describe('level list', () => {
  const LEGEND = new Set('.#=D!TchfSCEBXbakmjpsG*W123');

  it('has 16 levels: four worlds of four, each ending with its boss', () => {
    expect(LEVELS).toHaveLength(16);
    const bosses: Record<number, string> = { 1: 'turkey', 2: 'croc', 3: 'shark', 4: 'sphinx' };
    LEVELS.forEach((l, i) => {
      const world = Math.floor(i / 4) + 1;
      const n = (i % 4) + 1;
      expect(l.world).toBe(world);
      expect(l.id).toBe(`${world}-${n}`);
      expect(l.boss).toBe(n === 4 ? bosses[world] : undefined);
    });
  });

  it('gives every level a unique name and every world a name', () => {
    expect(new Set(LEVELS.map((l) => l.name)).size).toBe(LEVELS.length);
    for (const w of [1, 2, 3, 4] as const) expect(WORLD_NAMES[w].length).toBeGreaterThan(0);
  });

  it('puts the water levels (and only them) in world 3', () => {
    for (const l of LEVELS) expect(!!l.water, l.id).toBe(l.world === 3);
  });

  it('uses the special looks only where their art fits', () => {
    for (const l of LEVELS) {
      if (l.theme === 'ship') expect(l.world).toBe(3);
      if (l.theme === 'tomb') expect(l.world).toBe(4);
    }
    expect(LEVELS.filter((l) => l.theme).map((l) => l.id)).toEqual(['3-3', '4-3']);
  });

  it.each(LEVELS.map((l) => [l.id, l] as const))('%s uses only legend characters', (_id, l) => {
    for (const row of l.rows) for (const ch of row) expect(LEGEND.has(ch), `'${ch}' in ${l.id}`).toBe(true);
  });

  it.each(LEVELS.map((l) => [l.id, l] as const))('%s keeps the bottom row solid or a pit (never items in the floor)', (_id, l) => {
    for (const ch of l.rows[16]) expect('#.D', `'${ch}' in the bottom row`).toContain(ch);
  });

  it('only puts jellyfish in the water', () => {
    for (const l of LEVELS) if (l.rows.join('').includes('j')) expect(l.water, l.id).toBe(true);
  });
});

describe('chainCount', () => {
  const def = (rows: string[], boss?: 'turkey') => ({ id: '9-9', world: 1 as const, name: 'test', boss, rows });

  it('counts loose chains', () => {
    expect(chainCount(def(['c.c', 'ccc']))).toBe(5);
  });

  it('adds a bundle per seesaw', () => {
    expect(chainCount(def(['W....', 'c....']))).toBe(1 + SEESAW_CHAINS);
  });

  it('adds the boss reward in boss levels', () => {
    expect(chainCount(def(['c'], 'turkey'))).toBe(1 + BOSS_CHAINS);
  });

  it('is zero for an empty level', () => {
    expect(chainCount(def(['...']))).toBe(0);
  });
});
