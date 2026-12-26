import { describe, expect, it } from 'vitest';
import { idleFrame, irisMaxRadius, irisDuration, tallySchedule, FIDGET_AFTER, FIDGET_EVERY, FIDGET_MS, WIPE_MS } from './timing';
import { GAME_W, GAME_H } from './constants';

describe('idleFrame', () => {
  it('is plain idle when just standing', () => {
    expect(idleFrame(0, 1000, 0)).toBe('idle');
    expect(idleFrame(FIDGET_AFTER, 1000, 0)).toBe('idle');
  });

  it('blinks while the blink lasts', () => {
    expect(idleFrame(500, 1000, 1100)).toBe('blink');
    expect(idleFrame(500, 1100, 1100)).toBe('idle');
  });

  it('fidgets after standing still a while, alternating every 160 ms', () => {
    expect(idleFrame(FIDGET_AFTER + 1, 0, 0)).toBe('fidget');
    expect(idleFrame(FIDGET_AFTER + 159, 0, 0)).toBe('fidget');
    expect(idleFrame(FIDGET_AFTER + 160, 0, 0)).toBe('idle');
    expect(idleFrame(FIDGET_AFTER + 320, 0, 0)).toBe('fidget');
  });

  it('stops fidgeting after FIDGET_MS and starts again every FIDGET_EVERY', () => {
    expect(idleFrame(FIDGET_AFTER + FIDGET_MS + 10, 0, 0)).toBe('idle');
    expect(idleFrame(FIDGET_AFTER + FIDGET_EVERY + 1, 0, 0)).toBe('fidget');
  });

  it('lets a fidget win over a blink, and blinks between fidgets', () => {
    expect(idleFrame(FIDGET_AFTER + 1, 0, 100)).toBe('fidget');
    expect(idleFrame(FIDGET_AFTER + FIDGET_MS + 10, 0, 100)).toBe('blink');
  });

  it('keeps the fidget short compared with the gap between fidgets', () => {
    expect(FIDGET_MS).toBeLessThan(FIDGET_EVERY);
  });
});

describe('iris', () => {
  it('covers the whole screen from the centre', () => {
    expect(irisMaxRadius(GAME_W / 2, GAME_H / 2)).toBeCloseTo(Math.hypot(GAME_W / 2, GAME_H / 2) + 8);
  });

  it('reaches the far corner from anywhere on screen', () => {
    for (const [x, y] of [[0, 0], [GAME_W, GAME_H], [100, 400], [900, 30]]) {
      const r = irisMaxRadius(x, y);
      for (const [cx, cy] of [[0, 0], [GAME_W, 0], [0, GAME_H], [GAME_W, GAME_H]]) {
        expect(r).toBeGreaterThan(Math.hypot(cx - x, cy - y));
      }
    }
  });

  it('is biggest from a corner', () => {
    expect(irisMaxRadius(0, 0)).toBeCloseTo(Math.hypot(GAME_W, GAME_H) + 8);
    expect(irisMaxRadius(0, 0)).toBeGreaterThan(irisMaxRadius(GAME_W / 2, GAME_H / 2));
  });

  it('takes WIPE_MS for a full sweep either way, and less for part of one', () => {
    expect(irisDuration(0, 500, 500)).toBe(WIPE_MS);
    expect(irisDuration(500, 0, 500)).toBe(WIPE_MS);
    expect(irisDuration(250, 500, 500)).toBe(WIPE_MS / 2);
    expect(irisDuration(300, 300, 500)).toBe(0);
  });

  it('never divides by zero', () => {
    expect(irisDuration(0, 0.5, 0)).toBe(WIPE_MS * 0.5);
  });
});

describe('tallySchedule', () => {
  it('with nothing to show, is done shortly after the card opens', () => {
    expect(tallySchedule(0, false, false, false)).toEqual({ ticks: [], callout: null, crown: null, gem: null, done: 550 });
  });

  it('ticks once per chain, at most 90 ms apart', () => {
    const s = tallySchedule(5, false, false, false);
    expect(s.ticks).toEqual([440, 530, 620, 710, 800]);
    expect(s.done).toBe(800 + 200);
  });

  it('squeezes many chains into about 700 ms', () => {
    const s = tallySchedule(70, false, false, false);
    expect(s.ticks).toHaveLength(70);
    expect(s.ticks[69]).toBeCloseTo(350 + 700);
    for (let i = 1; i < s.ticks.length; i++) expect(s.ticks[i]).toBeGreaterThan(s.ticks[i - 1]);
  });

  it('shows the callout and the crown together after the count, then the gem, then finishes', () => {
    const s = tallySchedule(10, true, true, true);
    const afterCount = s.ticks[9] + 200;
    expect(s.callout).toBe(afterCount);
    expect(s.crown).toBe(afterCount);
    expect(s.gem).toBe(afterCount + 450);
    expect(s.done).toBe(afterCount + 750);
  });

  it('shows the gem right after the count when the run was not perfect', () => {
    const s = tallySchedule(3, false, false, true);
    expect(s.crown).toBe(null);
    expect(s.gem).toBe(s.ticks[2] + 200);
    expect(s.done).toBe(s.gem! + 300);
  });

  it('shows a "new best" callout without a crown', () => {
    const s = tallySchedule(3, true, false, false);
    expect(s.callout).not.toBe(null);
    expect(s.crown).toBe(null);
    expect(s.done).toBe(s.callout);
  });

  it('always finishes after every other step', () => {
    for (const n of [0, 1, 7, 40]) {
      for (const [callout, perfect, secret] of [[false, false, false], [true, true, true], [true, false, true]]) {
        const s = tallySchedule(n, callout, perfect, secret);
        for (const t of [...s.ticks, s.callout, s.crown, s.gem]) if (t !== null) expect(s.done).toBeGreaterThanOrEqual(t);
      }
    }
  });
});
