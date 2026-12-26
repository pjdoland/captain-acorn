import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { levelSongId, songFor, makePhrase, makeBreakdown, MENU_SONGS, type Song } from './music';
import { LEVELS } from './levels';
import { FakeAudioContext, fakeWindow, fakeDocument, audioProblems, type FakeOscillator } from './test/fakeAudio';
import { installStorage } from './test/memoryStorage';

const WAVES = ['pulse12', 'pulse25', 'square', 'triangle', 'saw', 'sine'];
const ARPS = ['up', 'down', 'updown', 'pulse'];
const BASSES = ['eighths', 'offbeat', 'octave', 'gallop', 'long'];
const DRUMS = ['four', 'break', 'half', 'drive', 'maqsum', 'tide'];

/** Every song id the game asks for. */
const GAME_SONGS = [
  'title', 'map', 'ending',
  ...LEVELS.map(levelSongId),
  ...[1, 2, 3, 4].map((w) => `win-${w}`),
];

const midiOf = (s: Song, deg: number, octave: number) =>
  s.root + 12 * (octave + Math.floor(deg / 7)) + s.scale[((deg % 7) + 7) % 7];

describe('song ids', () => {
  it('gives each level its world theme variation, and each boss a remix', () => {
    expect(levelSongId(LEVELS[0])).toBe('w1-1');
    expect(levelSongId(LEVELS[6])).toBe('w2-3');
    expect(levelSongId(LEVELS[3])).toBe('boss-1');
    expect(levelSongId(LEVELS[15])).toBe('boss-4');
  });

  it('gives every non-boss level its own song id', () => {
    const ids = LEVELS.filter((l) => !l.boss).map(levelSongId);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each(GAME_SONGS)('%s exists', (id) => {
    expect(songFor(id)).not.toBe(null);
  });

  it.each(['', 'nope', 'w5-1', 'w0-1', 'boss-5', 'boss-x', 'win-0', 'win-9', 'w1', 'w1-x', 'boss-12'])('%s is unknown', (id) => {
    expect(songFor(id)).toBe(null);
  });

  it('wraps extra level numbers onto the three variations', () => {
    expect(songFor('w1-4')!.chords).toEqual(songFor('w1-1')!.chords);
  });

  it('returns a fresh object each time', () => {
    expect(songFor('w1-1')).not.toBe(songFor('w1-1'));
    expect(songFor('w1-1')).toEqual(songFor('w1-1'));
  });
});

describe.each(GAME_SONGS)('song %s', (id) => {
  const s = songFor(id)!;

  it('has sane settings', () => {
    expect(s.bpm).toBeGreaterThanOrEqual(60);
    expect(s.bpm).toBeLessThanOrEqual(200);
    expect(s.root).toBeGreaterThanOrEqual(36);
    expect(s.root).toBeLessThanOrEqual(72);
    expect(Number.isInteger(s.seed)).toBe(true);
    expect(s.intensity).toBeGreaterThanOrEqual(0);
    expect(s.intensity).toBeLessThanOrEqual(1);
    expect([0, 1, 2, 3]).toContain(s.leadOctave);
    for (const w of [s.lead, s.arp, s.bass]) expect(WAVES).toContain(w);
    expect(ARPS).toContain(s.arpStyle);
    expect(BASSES).toContain(s.bassStyle);
    expect(DRUMS).toContain(s.drums);
    if (s.echoes !== undefined) expect(s.echoes).toBeGreaterThanOrEqual(0);
    if (s.vibrato !== undefined) expect(s.vibrato).toBeGreaterThanOrEqual(0);
    if (s.leadAttack !== undefined) expect(s.leadAttack).toBeGreaterThan(0);
  });

  it('has a seven-note scale rising from the root within an octave', () => {
    expect(s.scale).toHaveLength(7);
    expect(s.scale[0]).toBe(0);
    for (let i = 1; i < 7; i++) expect(s.scale[i]).toBeGreaterThan(s.scale[i - 1]);
    expect(s.scale[6]).toBeLessThan(12);
  });

  it('has chords on scale degrees', () => {
    expect(s.chords.length).toBeGreaterThan(0);
    for (const c of s.chords) expect(Number.isInteger(c) && c >= 0 && c <= 6).toBe(true);
  });

  it('writes a four-bar phrase that fits the loop', () => {
    for (const seed of [s.seed, s.seed + 17]) {
      const p = makePhrase(s, seed);
      expect(p.length).toBeGreaterThan(4);
      let last = -1;
      for (const n of p) {
        expect(n.step).toBeGreaterThan(last);
        expect(n.step).toBeLessThan(64);
        expect(n.len).toBeGreaterThan(0);
        expect(n.len).toBeLessThanOrEqual(8);
        expect(Number.isInteger(n.deg)).toBe(true);
        last = n.step;
      }
      // Notes do not overlap the next one.
      for (let i = 0; i + 1 < p.length; i++) expect(p[i].step + p[i].len).toBeLessThanOrEqual(p[i + 1].step);
    }
  });

  it('keeps the lead in a comfortable range', () => {
    for (const n of [...makePhrase(s, s.seed), ...makeBreakdown(s, s.seed + 31)]) {
      const m = midiOf(s, n.deg, s.leadOctave);
      expect(m).toBeGreaterThanOrEqual(36);
      expect(m).toBeLessThanOrEqual(108);
    }
  });

  it('ends the phrase on the last chord\'s root (or its octave)', () => {
    const p = makePhrase(s, s.seed);
    const c = s.chords[3 % s.chords.length];
    expect([c, c + 7]).toContain(p[p.length - 1].deg);
  });

  it('writes a breakdown of two long notes per bar', () => {
    const b = makeBreakdown(s, s.seed + 31);
    expect(b.map((n) => n.step)).toEqual([0, 8, 16, 24, 32, 40, 48, 56]);
    for (const n of b) expect(n.len).toBe(7);
  });
});

describe('melody generation', () => {
  const s = songFor('w2-1')!;

  it('is deterministic for a seed', () => {
    expect(makePhrase(s, 5)).toEqual(makePhrase(s, 5));
    expect(makeBreakdown(s, 5)).toEqual(makeBreakdown(s, 5));
  });

  it('differs between seeds', () => {
    expect(makePhrase(s, 5)).not.toEqual(makePhrase(s, 6));
  });

  it('repeats bar 1\'s motif in bar 3, moved to the new chord', () => {
    const p = makePhrase(s, 11);
    const bar = (b: number) => p.filter((n) => n.step >= b * 16 && n.step < b * 16 + 16);
    const shift = s.chords[2 % s.chords.length] - s.chords[0];
    expect(bar(2).map((n) => [n.step - 32, n.deg - shift])).toEqual(bar(0).map((n) => [n.step, n.deg]));
  });

  it('uses slower rhythms for soft, swelling leads', () => {
    const soft = songFor('w3-1')!;
    expect(soft.leadAttack).toBeGreaterThan(0.03);
    const notes = (song: Song) => makePhrase(song, 1).filter((n) => n.step < 32).length;
    expect(notes(soft)).toBeLessThanOrEqual(6);
  });

  it('makes every level song different', () => {
    const ids = LEVELS.filter((l) => !l.boss).map(levelSongId);
    const tunes = ids.map((id) => JSON.stringify(makePhrase(songFor(id)!, songFor(id)!.seed)));
    expect(new Set(tunes).size).toBe(ids.length);
  });

  it('has three menu songs', () => {
    expect(Object.keys(MENU_SONGS).sort()).toEqual(['ending', 'map', 'title']);
  });
});

// ---------------------------------------------------------------- the player, on a fake audio context

type MusicModule = typeof import('./music');
let doc: ReturnType<typeof fakeDocument>;

async function load(withAudio = true): Promise<{ m: MusicModule; ctx: () => FakeAudioContext }> {
  vi.resetModules();
  vi.stubGlobal('window', fakeWindow(withAudio ? FakeAudioContext : undefined));
  doc = fakeDocument();
  vi.stubGlobal('document', doc);
  const m = await import('./music');
  return { m, ctx: () => FakeAudioContext.made[FakeAudioContext.made.length - 1] };
}

/** Runs the scheduler for `seconds` of audio time. */
function run(c: FakeAudioContext, seconds: number) {
  const end = c.currentTime + seconds;
  while (c.currentTime < end) {
    c.currentTime += 0.025;
    vi.advanceTimersByTime(25);
  }
}

describe('music player', () => {
  beforeEach(() => {
    installStorage();
    vi.useFakeTimers();
    FakeAudioContext.made = [];
    audioProblems.length = 0;
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('does nothing without Web Audio', async () => {
    const { m } = await load(false);
    expect(() => m.playMusic('title')).not.toThrow();
    expect(m.currentMusicId()).toBe(null);
    expect(() => m.duckMusic(true)).not.toThrow();
  });

  it('ignores an unknown song', async () => {
    const { m } = await load();
    m.playMusic('nope');
    expect(m.currentMusicId()).toBe(null);
  });

  it('plays a song, and keeps playing when asked for the same one', async () => {
    const { m, ctx } = await load();
    m.playMusic('title');
    expect(m.currentMusicId()).toBe('title');
    const c = ctx();
    run(c, 1);
    const made = c.oscillators.length;
    expect(made).toBeGreaterThan(0);
    m.playMusic('title');
    run(c, 1);
    // Still one player: about the same number of new notes in the second second.
    expect(c.oscillators.length).toBeLessThan(made * 3);
  });

  it('schedules notes a little ahead of time, never in the past', async () => {
    const { m, ctx } = await load();
    m.playMusic('w1-1');
    const c = ctx();
    for (let i = 0; i < 40; i++) {
      const before = c.oscillators.length;
      c.currentTime += 0.025;
      vi.advanceTimersByTime(25);
      for (const o of c.oscillators.slice(before)) {
        expect(o.startAt!).toBeGreaterThanOrEqual(c.currentTime - 0.6);
        expect(o.startAt!).toBeLessThan(c.currentTime + 0.5);
      }
    }
  });

  it('skips ahead after a long stall instead of playing a burst of late notes', async () => {
    const { m, ctx } = await load();
    m.playMusic('w1-1');
    const c = ctx();
    run(c, 0.5);
    c.currentTime += 10;
    const before = c.oscillators.length;
    vi.advanceTimersByTime(25);
    const late = c.oscillators.slice(before);
    expect(late.length).toBeGreaterThan(0);
    for (const o of late) expect(o.startAt!).toBeGreaterThan(c.currentTime - 0.6);
  });

  it.each(GAME_SONGS)('%s plays a full loop with valid, audible notes', async (id) => {
    const { m, ctx } = await load();
    m.playMusic(id);
    const c = ctx();
    const song = songFor(id)!;
    const loop = (60 / song.bpm / 4) * 16 * 16;
    run(c, loop + 0.5);
    expect(audioProblems).toEqual([]);
    expect(c.oscillators.length).toBeGreaterThan(100);
    const hz = (o: FakeOscillator) => o.frequency.events.map(([, v]) => v);
    for (const o of c.oscillators) {
      for (const f of hz(o)) {
        if (o.frequency.events.length && f !== 0) {
          expect(f).toBeGreaterThan(20);
          expect(f).toBeLessThan(10000);
        }
      }
      expect(o.stopAt!).toBeGreaterThan(o.startAt!);
    }
    // Drums use the shared noise buffer.
    expect(c.sources.length).toBeGreaterThan(0);
  });

  it('builds the 8-bit pulse waves once and reuses them', async () => {
    const { m, ctx } = await load();
    // City songs use both pulse widths (lead and arpeggio); play past the intro so the lead comes in.
    m.playMusic('w1-1');
    run(ctx(), 12);
    expect(ctx().waves).toBe(2);
    m.playMusic('w1-2');
    run(ctx(), 12);
    expect(ctx().waves).toBe(2);
  });

  it('fades the old song out when switching', async () => {
    const { m, ctx } = await load();
    m.playMusic('title');
    run(ctx(), 0.5);
    const c = ctx();
    const player = c.gains.find((g) => g.connections.length && g.gain.events.some(([e, v]) => e === 'linearRampToValueAtTime' && v === 1))!;
    m.playMusic('map');
    expect(m.currentMusicId()).toBe('map');
    const last = player.gain.events[player.gain.events.length - 1];
    expect(last[0]).toBe('linearRampToValueAtTime');
    expect(last[1]).toBe(0);
    vi.advanceTimersByTime(5000);
    expect(player.disconnected).toBe(true);
  });

  it('stopMusic stops the song and stops scheduling', async () => {
    const { m, ctx } = await load();
    m.playMusic('ending');
    run(ctx(), 0.5);
    m.stopMusic();
    expect(m.currentMusicId()).toBe(null);
    const n = ctx().oscillators.length;
    run(ctx(), 2);
    expect(ctx().oscillators.length).toBe(n);
    expect(() => m.stopMusic()).not.toThrow();
  });

  it('ducks the music down and back up', async () => {
    const { m, ctx } = await load();
    m.playMusic('map');
    // The master volume is the first gain made; the music bus feeds it.
    const master = ctx().gains[0];
    const busGain = ctx().gains.find((g) => g.connections.includes(master))!;
    expect(busGain.gain.value).toBe(0.5);
    m.duckMusic(true);
    expect(busGain.gain.events[busGain.gain.events.length - 1].slice(0, 2)).toEqual(['linearRampToValueAtTime', 0.15]);
    m.duckMusic(false);
    expect(busGain.gain.events[busGain.gain.events.length - 1].slice(0, 2)).toEqual(['linearRampToValueAtTime', 0.5]);
  });

  it('pauses the audio while the tab is hidden and resumes when it is back', async () => {
    const { m, ctx } = await load();
    m.playMusic('title');
    m.playMusic('map');
    expect(doc.listeners.get('visibilitychange')).toHaveLength(1);
    doc.hidden = true;
    doc.fire('visibilitychange');
    expect(ctx().suspends).toBe(1);
    doc.hidden = false;
    const resumes = ctx().resumes;
    doc.fire('visibilitychange');
    expect(ctx().resumes).toBe(resumes + 1);
  });
});
