import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DIFFICULTIES, DIFFICULTY, getDifficulty, setDifficulty, difficultySettings, type Difficulty } from './difficulty';
import { loadSave } from './save';
import { installStorage, type MemoryStorage } from './test/memoryStorage';

let store: MemoryStorage;
beforeEach(() => {
  store = installStorage();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('difficulty table', () => {
  it('has settings for exactly the three difficulties, in order', () => {
    expect(DIFFICULTIES).toEqual(['easy', 'medium', 'hard']);
    expect(Object.keys(DIFFICULTY).sort()).toEqual([...DIFFICULTIES].sort());
  });

  it.each(DIFFICULTIES)('%s has sane values', (d) => {
    const s = DIFFICULTY[d];
    expect(s.label).toBe(d[0].toUpperCase() + d.slice(1));
    expect(Number.isInteger(s.color) && s.color >= 0 && s.color <= 0xffffff).toBe(true);
    expect(Number.isInteger(s.maxHearts) && s.maxHearts >= 1).toBe(true);
    for (const k of ['enemySpeed', 'bossSpeed', 'bossHp', 'shotDelay', 'projectileSpeed'] as const) {
      expect(s[k], k).toBeGreaterThan(0);
    }
    expect(s.bossRestMs).toBeGreaterThan(500);
    expect(s.invulnMs).toBeGreaterThan(0);
    expect(s.magnetRadius).toBeGreaterThan(0);
  });

  it('keeps easy as the original game (no multipliers)', () => {
    const e = DIFFICULTY.easy;
    expect([e.enemySpeed, e.bossSpeed, e.bossHp, e.shotDelay, e.projectileSpeed]).toEqual([1, 1, 1, 1, 1]);
    expect(e.maxHearts).toBe(3);
    expect(e.pitRescue).toBe(true);
    expect(e.lasersHurt).toBe(false);
    expect(e.checkpointRefill).toBe(true);
    expect(e.restartOnOut).toBe(false);
  });

  it('gets steadily harder from easy to hard', () => {
    const [e, m, h] = DIFFICULTIES.map((d) => DIFFICULTY[d]);
    for (const k of ['enemySpeed', 'bossSpeed', 'bossHp', 'projectileSpeed'] as const) {
      expect(e[k], k).toBeLessThan(m[k]);
      expect(m[k], k).toBeLessThan(h[k]);
    }
    // Lower is harder for these.
    for (const k of ['bossRestMs', 'shotDelay', 'invulnMs'] as const) {
      expect(e[k], k).toBeGreaterThan(m[k]);
      expect(m[k], k).toBeGreaterThan(h[k]);
    }
    expect(h.maxHearts).toBeLessThanOrEqual(m.maxHearts);
    expect(m.magnetRadius).toBeLessThanOrEqual(e.magnetRadius);
    expect(h.restartOnOut).toBe(true);
  });

  it('gives each difficulty its own button color', () => {
    expect(new Set(DIFFICULTIES.map((d) => DIFFICULTY[d].color)).size).toBe(3);
  });
});

describe('getDifficulty / setDifficulty', () => {
  it('defaults to easy', () => {
    expect(getDifficulty()).toBe('easy');
    expect(difficultySettings()).toBe(DIFFICULTY.easy);
  });

  it.each(DIFFICULTIES)('remembers %s in the save', (d: Difficulty) => {
    setDifficulty(d);
    expect(getDifficulty()).toBe(d);
    expect(loadSave().difficulty).toBe(d);
    expect(difficultySettings()).toBe(DIFFICULTY[d]);
  });

  it('keeps the rest of the save when changing difficulty', () => {
    store.data.set('captain-acorn-save-v1', JSON.stringify({ unlocked: 5, best: { '1-1': 3 }, muted: true }));
    setDifficulty('hard');
    expect(loadSave()).toMatchObject({ unlocked: 5, best: { '1-1': 3 }, muted: true, difficulty: 'hard' });
  });

  it('falls back to easy for an unknown stored difficulty', () => {
    store.data.set('captain-acorn-save-v1', JSON.stringify({ difficulty: 'extreme' }));
    expect(getDifficulty()).toBe('easy');
  });
});
