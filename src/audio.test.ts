import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeAudioContext, fakeWindow, audioProblems, type FakeNode } from './test/fakeAudio';
import { installStorage, type MemoryStorage } from './test/memoryStorage';

type AudioModule = typeof import('./audio');

let store: MemoryStorage;

/** A fresh copy of the audio module (it keeps its context and mute state in module variables). */
async function load(opts: { audio?: boolean; muted?: boolean } = {}): Promise<AudioModule> {
  vi.resetModules();
  if (opts.muted) store.data.set('captain-acorn-save-v1', JSON.stringify({ muted: true }));
  vi.stubGlobal('window', fakeWindow(opts.audio === false ? undefined : FakeAudioContext));
  return import('./audio');
}

const ctx = () => FakeAudioContext.made[FakeAudioContext.made.length - 1];

beforeEach(() => {
  store = installStorage();
  FakeAudioContext.made = [];
  audioProblems.length = 0;
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('without Web Audio', () => {
  it('stays silent and never throws', async () => {
    const a = await load({ audio: false });
    expect(a.audioOut()).toBe(null);
    expect(() => {
      for (const play of Object.values(a.sfx)) (play as (x?: unknown) => void)();
      a.unlockAudio();
      a.setJetSound(true);
      a.setJetSound(false);
    }).not.toThrow();
  });

  it('uses the prefixed webkitAudioContext on old Safari', async () => {
    vi.resetModules();
    vi.stubGlobal('window', { webkitAudioContext: FakeAudioContext });
    const a = await import('./audio');
    expect(a.audioOut()?.ctx).toBeInstanceOf(FakeAudioContext);
  });
});

describe('audio graph', () => {
  it('makes one context, lazily, with the master volume behind a limiter', async () => {
    const a = await load();
    expect(FakeAudioContext.made).toHaveLength(0);
    const out = a.audioOut()!;
    expect(FakeAudioContext.made).toHaveLength(1);
    expect(a.audioOut()!.ctx).toBe(out.ctx);
    expect(out.master.gain.value).toBe(0.5);
    const limiter = ctx().compressors[0];
    expect((out.master as unknown as FakeNode).connections).toEqual([limiter]);
    expect(limiter.connections).toEqual([ctx().destination]);
    expect(limiter.threshold.value).toBe(-14);
    expect(limiter.ratio.value).toBe(4);
  });

  it('makes one shared second of noise', async () => {
    const a = await load();
    a.sfx.dig();
    a.sfx.crack();
    expect(ctx().buffers).toHaveLength(1);
    const { data, length } = ctx().buffers[0];
    expect(length).toBe(ctx().sampleRate);
    expect(data.some((v) => v !== 0)).toBe(true);
    expect(data.every((v) => v >= -1 && v <= 1)).toBe(true);
    for (const s of ctx().sources) expect(s.buffer).toBe(ctx().buffers[0]);
  });

  it('resumes a suspended context when a sound plays', async () => {
    const a = await load();
    a.sfx.jump();
    expect(ctx().resumes).toBe(1);
    await Promise.resolve();
    expect(ctx().state).toBe('running');
    a.sfx.jump();
    expect(ctx().resumes).toBe(1);
  });
});

describe('sound effects', () => {
  it('every effect plays without errors and makes sound', async () => {
    const a = await load();
    for (const [name, play] of Object.entries(a.sfx)) {
      const c = a.audioOut()!.ctx as unknown as FakeAudioContext;
      const before = c.oscillators.length + c.sources.length;
      (play as (x?: unknown) => void)(name === 'sneak' ? true : undefined);
      expect(c.oscillators.length + c.sources.length, name).toBeGreaterThan(before);
    }
    expect(audioProblems).toEqual([]);
  });

  it('starts and stops every sound, in that order, and connects it to the master', async () => {
    const a = await load();
    for (const play of Object.values(a.sfx)) (play as (x?: unknown) => void)();
    const c = ctx();
    for (const n of [...c.oscillators, ...c.sources]) {
      expect(n.startAt).not.toBe(null);
      expect(n.stopAt!).toBeGreaterThan(n.startAt!);
      expect(n.connections.length).toBe(1);
    }
    const master = a.audioOut()!.master;
    expect(c.gains.filter((g) => g.connections.includes(master)).length).toBeGreaterThan(0);
  });

  it('keeps every pitch audible', async () => {
    const a = await load();
    for (const play of Object.values(a.sfx)) (play as (x?: unknown) => void)();
    for (const o of ctx().oscillators) {
      for (const [, v] of o.frequency.events) {
        expect(v).toBeGreaterThanOrEqual(1);
        expect(v).toBeLessThan(20000);
      }
    }
  });

  it('raises the chain pickup pitch with the streak, capped at the top of the scale', async () => {
    const a = await load();
    const pitch = (streak: number) => {
      a.sfx.chain(streak);
      const c = ctx();
      return c.oscillators[c.oscillators.length - 2].frequency.events[0][1];
    };
    const p0 = pitch(0);
    const p1 = pitch(1);
    const p11 = pitch(11);
    expect(p1).toBeGreaterThan(p0);
    expect(p11).toBeCloseTo(p0 * Math.pow(2, 19 / 12));
    expect(pitch(50)).toBeCloseTo(p11);
  });

  it('sneak plays a falling or rising whistle', async () => {
    const a = await load();
    a.sfx.sneak(true);
    a.sfx.sneak(false);
    const [on, off] = ctx().oscillators.map((o) => o.frequency.events.map(([, v]) => v));
    expect(on[0]).toBeGreaterThan(on[1]);
    expect(off[0]).toBeLessThan(off[1]);
  });

  it('spaces out the notes of a jingle', async () => {
    const a = await load();
    a.sfx.win();
    const starts = ctx().oscillators.map((o) => o.startAt!);
    for (let i = 1; i < starts.length; i++) expect(starts[i]).toBeGreaterThan(starts[i - 1]);
  });

  it('loops the noise only for long sounds', async () => {
    const a = await load();
    a.sfx.dig();
    a.sfx.boom();
    expect(ctx().sources.map((s) => s.loop)).toEqual([false, true]);
  });
});

describe('mute', () => {
  it('starts unmuted by default', async () => {
    const a = await load();
    expect(a.isMuted()).toBe(false);
  });

  it('starts muted when the save says so, with the master at zero and no sounds made', async () => {
    const a = await load({ muted: true });
    expect(a.isMuted()).toBe(true);
    a.sfx.jump();
    a.sfx.dig();
    expect(a.audioOut()!.master.gain.value).toBe(0);
    expect(ctx().oscillators).toHaveLength(0);
    expect(ctx().sources).toHaveLength(0);
  });

  it('toggles, silences the master and remembers the choice in the save', async () => {
    const a = await load();
    const master = a.audioOut()!.master;
    expect(a.toggleMute()).toBe(true);
    expect(master.gain.value).toBe(0);
    expect(JSON.parse(store.data.get('captain-acorn-save-v1')!).muted).toBe(true);
    expect(a.toggleMute()).toBe(false);
    expect(master.gain.value).toBe(0.5);
    expect(JSON.parse(store.data.get('captain-acorn-save-v1')!).muted).toBe(false);
  });

  it('can toggle before any sound has played', async () => {
    const a = await load();
    expect(a.toggleMute()).toBe(true);
    expect(FakeAudioContext.made).toHaveLength(0);
  });
});

describe('unlockAudio', () => {
  it('resumes and plays a silent one-sample buffer while the context is not running', async () => {
    const a = await load();
    a.unlockAudio();
    const c = ctx();
    expect(c.resumes).toBeGreaterThan(0);
    const silent = c.sources[c.sources.length - 1];
    expect(silent.connections).toEqual([c.destination]);
    expect(silent.startAt).toBe(0);
    expect(c.buffers[c.buffers.length - 1].length).toBe(1);
  });

  it('does nothing once the context is running', async () => {
    const a = await load();
    a.audioOut();
    ctx().state = 'running';
    a.unlockAudio();
    expect(ctx().sources).toHaveLength(0);
  });
});

describe('jetpack sound', () => {
  it('does nothing before the audio is set up', async () => {
    const a = await load();
    a.setJetSound(true);
    expect(FakeAudioContext.made).toHaveLength(0);
  });

  it('starts one looping roar, fades it out and stops it', async () => {
    const a = await load();
    a.audioOut();
    a.setJetSound(true);
    a.setJetSound(true);
    const c = ctx();
    expect(c.sources).toHaveLength(1);
    const src = c.sources[0];
    expect(src.loop).toBe(true);
    expect(c.filters[0].type).toBe('bandpass');
    expect(src.stopAt).toBe(null);
    c.currentTime = 2;
    a.setJetSound(false);
    expect(src.stopAt).toBeCloseTo(2.15);
    const fade = c.gains[c.gains.length - 1].gain.events;
    expect(fade[fade.length - 1]).toEqual(['linearRampToValueAtTime', 0.0001, 2.12]);
    // Can start again after stopping.
    a.setJetSound(true);
    expect(c.sources).toHaveLength(2);
  });

  it('stays silent while muted', async () => {
    const a = await load({ muted: true });
    a.audioOut();
    a.setJetSound(true);
    expect(ctx().sources).toHaveLength(0);
    a.setJetSound(false);
  });
});
