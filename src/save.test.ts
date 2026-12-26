import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadSave, writeSave, recordLevel, totalChains, type SaveData } from './save';
import { installStorage, type MemoryStorage } from './test/memoryStorage';

const KEY = 'captain-acorn-save-v1';
const BACKUP = `${KEY}.backup`;

const DEFAULTS: SaveData = { version: 2, unlocked: 0, best: {}, secrets: {}, muted: false, lastPlayed: 0, difficulty: 'easy' };

let store: MemoryStorage;
beforeEach(() => {
  store = installStorage();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const put = (key: string, value: unknown) => store.data.set(key, typeof value === 'string' ? value : JSON.stringify(value));
const stored = (key: string) => JSON.parse(store.data.get(key)!) as SaveData;

describe('loadSave', () => {
  it('returns defaults when nothing is saved', () => {
    expect(loadSave()).toEqual(DEFAULTS);
  });

  it('returns a fresh object each time (callers mutate it)', () => {
    const a = loadSave();
    a.best['1-1'] = 5;
    expect(loadSave().best).toEqual({});
  });

  it('reads a valid save back unchanged', () => {
    const s: SaveData = {
      version: 2, unlocked: 7, best: { '1-1': 12, '2-3': 0 }, secrets: { '1-2': true }, muted: true, lastPlayed: 6, difficulty: 'hard',
    };
    put(KEY, s);
    expect(loadSave()).toEqual(s);
  });

  it('upgrades an old version-1 save (no secrets, no difficulty) to the current version', () => {
    put(KEY, { version: 1, unlocked: 3, best: { '1-1': 4 }, muted: false, lastPlayed: 2 });
    expect(loadSave()).toEqual({ ...DEFAULTS, unlocked: 3, best: { '1-1': 4 }, lastPlayed: 2 });
  });

  it('always reports the current version, whatever was stored', () => {
    put(KEY, { version: 99, unlocked: 1 });
    expect(loadSave().version).toBe(2);
  });

  it.each([
    ['null', 'null'],
    ['a number', '42'],
    ['a string', '"hello"'],
    ['an array', '[1,2,3]'],
  ])('falls back to defaults when the save is %s', (_name, raw) => {
    put(KEY, raw);
    const s = loadSave();
    expect(s.unlocked).toBe(0);
    expect(s.best).toEqual({});
  });

  describe('field checks', () => {
    it.each([
      ['negative', -1, 0],
      ['too big', 17, 0],
      ['fractional', 2.5, 0],
      ['a string', '3', 0],
      ['the top value (all 16 levels done)', 16, 16],
      ['zero', 0, 0],
    ])('unlocked: %s', (_name, value, expected) => {
      put(KEY, { unlocked: value });
      expect(loadSave().unlocked).toBe(expected);
    });

    it.each([
      ['in range', 15, 15],
      ['16 (allowed by the sanitizer)', 16, 16],
      ['too big', 99, 0],
      ['negative', -3, 0],
      ['NaN-ish string', 'x', 0],
    ])('lastPlayed: %s', (_name, value, expected) => {
      put(KEY, { lastPlayed: value });
      expect(loadSave().lastPlayed).toBe(expected);
    });

    it('keeps only well-formed best scores', () => {
      put(KEY, {
        best: {
          '1-1': 10, // ok
          '4-4': 999, // ok, top of range
          '2-2': 1000, // too big
          '3-1': -1, // negative
          '3-2': 1.5, // fractional
          '3-3': '7', // string
          '12-1': 3, // bad id
          hello: 3, // bad id
          '1-1x': 3, // bad id
        },
      });
      expect(loadSave().best).toEqual({ '1-1': 10, '4-4': 999 });
    });

    it('ignores a best table that is not an object', () => {
      put(KEY, { best: 'lots' });
      expect(loadSave().best).toEqual({});
    });

    it('keeps only secrets that are exactly true with a level id', () => {
      put(KEY, { secrets: { '1-1': true, '1-2': 'true', '1-3': 1, '2-1': false, bogus: true } });
      expect(loadSave().secrets).toEqual({ '1-1': true });
    });

    it('ignores a secrets table that is not an object', () => {
      put(KEY, { secrets: 5 });
      expect(loadSave().secrets).toEqual({});
    });

    it.each([
      [true, true],
      [false, false],
      ['yes', false],
      [1, false],
    ])('muted %s gives %s', (value, expected) => {
      put(KEY, { muted: value });
      expect(loadSave().muted).toBe(expected);
    });

    it.each([
      ['easy', 'easy'],
      ['medium', 'medium'],
      ['hard', 'hard'],
      ['HARD', 'easy'],
      ['nightmare', 'easy'],
      [3, 'easy'],
    ])('difficulty %s gives %s', (value, expected) => {
      put(KEY, { difficulty: value });
      expect(loadSave().difficulty).toBe(expected);
    });
  });

  describe('backup recovery', () => {
    it('uses the backup when the main copy is broken JSON', () => {
      put(KEY, '{"unlocked": 4, oops');
      put(BACKUP, { unlocked: 4, best: { '1-1': 3 } });
      expect(loadSave()).toMatchObject({ unlocked: 4, best: { '1-1': 3 } });
    });

    it('uses the backup when the main copy is missing', () => {
      put(BACKUP, { unlocked: 2 });
      expect(loadSave().unlocked).toBe(2);
    });

    it('uses the backup when the main copy is an empty string', () => {
      put(KEY, '');
      put(BACKUP, { unlocked: 5 });
      expect(loadSave().unlocked).toBe(5);
    });

    it('prefers the main copy when both are readable', () => {
      put(KEY, { unlocked: 9 });
      put(BACKUP, { unlocked: 2 });
      expect(loadSave().unlocked).toBe(9);
    });

    it('returns defaults when both copies are broken', () => {
      put(KEY, '{');
      put(BACKUP, '}');
      expect(loadSave()).toEqual(DEFAULTS);
    });

    it('returns defaults when storage throws on read (private mode)', () => {
      put(KEY, { unlocked: 9 });
      store.failReads = true;
      expect(loadSave()).toEqual(DEFAULTS);
    });

    it('returns defaults when localStorage does not exist at all', () => {
      vi.stubGlobal('localStorage', undefined);
      expect(loadSave()).toEqual(DEFAULTS);
    });
  });
});

describe('writeSave', () => {
  it('writes the backup and the main copy with the same content', () => {
    writeSave({ ...DEFAULTS, unlocked: 3 });
    expect(store.data.get(KEY)).toBe(store.data.get(BACKUP));
    expect(stored(KEY).unlocked).toBe(3);
  });

  it('writes the backup first, so an interrupted save still leaves a good copy', () => {
    const order: string[] = [];
    const set = store.setItem.bind(store);
    store.setItem = (k: string, v: string) => {
      order.push(k);
      set(k, v);
    };
    writeSave(DEFAULTS);
    expect(order).toEqual([BACKUP, KEY]);
  });

  it('sanitizes before writing', () => {
    writeSave({ ...DEFAULTS, unlocked: 500, best: { nope: 3, '1-1': 2 }, difficulty: 'impossible' });
    expect(stored(KEY)).toEqual({ ...DEFAULTS, best: { '1-1': 2 } });
  });

  it('round-trips through loadSave', () => {
    const s: SaveData = { ...DEFAULTS, unlocked: 8, best: { '2-4': 10 }, secrets: { '2-1': true }, muted: true, lastPlayed: 7, difficulty: 'medium' };
    writeSave(s);
    expect(loadSave()).toEqual(s);
  });

  it('does not throw when storage is full or blocked', () => {
    store.failWrites = true;
    expect(() => writeSave(DEFAULTS)).not.toThrow();
    expect(store.data.size).toBe(0);
  });
});

describe('recordLevel', () => {
  it('records the first finish: best set, next level unlocked, but not a "new best"', () => {
    const r = recordLevel(0, '1-1', 5, false);
    expect(r).toEqual({ newBest: false, unlockedNew: true });
    const s = loadSave();
    expect(s.best['1-1']).toBe(5);
    expect(s.unlocked).toBe(1);
    expect(s.lastPlayed).toBe(1);
  });

  it('reports a new best only when beating an earlier score', () => {
    recordLevel(0, '1-1', 5, false);
    expect(recordLevel(0, '1-1', 5, false).newBest).toBe(false);
    expect(recordLevel(0, '1-1', 4, false).newBest).toBe(false);
    expect(loadSave().best['1-1']).toBe(5);
    expect(recordLevel(0, '1-1', 6, false).newBest).toBe(true);
    expect(loadSave().best['1-1']).toBe(6);
  });

  it('counts a first finish with zero chains as a score to beat', () => {
    recordLevel(0, '1-1', 0, false);
    expect(recordLevel(0, '1-1', 1, false).newBest).toBe(true);
  });

  it('only unlocks a level once', () => {
    expect(recordLevel(0, '1-1', 1, false).unlockedNew).toBe(true);
    expect(recordLevel(0, '1-1', 1, false).unlockedNew).toBe(false);
  });

  it('never lowers the unlocked level when replaying an early level', () => {
    put(KEY, { unlocked: 9 });
    expect(recordLevel(2, '1-3', 3, false).unlockedNew).toBe(false);
    const s = loadSave();
    expect(s.unlocked).toBe(9);
    expect(s.lastPlayed).toBe(3);
  });

  it('does not report an unlock for the final level, but marks the game complete', () => {
    put(KEY, { unlocked: 15 });
    expect(recordLevel(15, '4-4', 10, false).unlockedNew).toBe(false);
    const s = loadSave();
    expect(s.unlocked).toBe(16);
    expect(s.lastPlayed).toBe(15);
  });

  it('remembers a found secret and never forgets it', () => {
    recordLevel(0, '1-1', 1, true);
    expect(loadSave().secrets).toEqual({ '1-1': true });
    recordLevel(0, '1-1', 1, false);
    expect(loadSave().secrets).toEqual({ '1-1': true });
  });

  it('keeps other settings (difficulty, mute) intact', () => {
    put(KEY, { muted: true, difficulty: 'hard' });
    recordLevel(0, '1-1', 1, false);
    expect(loadSave()).toMatchObject({ muted: true, difficulty: 'hard' });
  });
});

describe('totalChains', () => {
  it('is zero with no save', () => {
    expect(totalChains()).toBe(0);
  });

  it('adds up the best score of every level', () => {
    recordLevel(0, '1-1', 5, false);
    recordLevel(1, '1-2', 7, false);
    recordLevel(1, '1-2', 3, false);
    expect(totalChains()).toBe(12);
  });
});
