import { audioOut } from './audio';
import { rng } from './draw';
import type { LevelDef } from './levels';

/*
 * Chiptune music, synthesized live with the Web Audio API (no audio files).
 *
 * Each song is a 16-step-per-bar sequencer with 8-bit voices: lead and arpeggio, bass, optional
 * chord pad and drone, and noise/sine drums. A song loops 16 bars:
 *   bars 0-3   groove intro (drums, bass, arpeggio)
 *   bars 4-7   melody A
 *   bars 8-11  melody A' (variation) with busier percussion
 *   bars 12-15 breakdown (lighter drums, long-note melody B, snare roll back into the loop)
 * Melodies are generated from a seed and follow the song's chords, so every level gets its own tune.
 */

type Wave = 'pulse12' | 'pulse25' | 'square' | 'triangle' | 'saw' | 'sine';
type ArpStyle = 'up' | 'down' | 'updown' | 'pulse';
type BassStyle = 'eighths' | 'offbeat' | 'octave' | 'gallop' | 'long';
/** maqsum: Egyptian darbuka rhythm (doum and tek). tide: soft kicks and a shaker. */
type DrumStyle = 'four' | 'break' | 'half' | 'drive' | 'maqsum' | 'tide';

export interface Song {
  bpm: number;
  /** MIDI note of the scale's root, around octave 3 (bass plays an octave below). */
  root: number;
  /** Semitone offsets of a 7-note scale. */
  scale: number[];
  /** Scale degree (0-based) of each bar's chord; loops. */
  chords: number[];
  lead: Wave;
  arp: Wave;
  bass: Wave;
  arpStyle: ArpStyle;
  bassStyle: BassStyle;
  drums: DrumStyle;
  seed: number;
  /** Lead octave above the root octave. */
  leadOctave: number;
  /** 0..1: how busy the hats and fills are. */
  intensity: number;
  /** Fading repeats of each lead note (underwater). */
  echoes?: number;
  /** Soft sustained chord under each bar (underwater). */
  pad?: boolean;
  /** Low root-and-fifth drone (desert). */
  drone?: boolean;
  /** Lead vibrato depth in cents. */
  vibrato?: number;
  /** Lead bends up into longer notes (desert). */
  slide?: boolean;
  /** Quick grace note before longer lead notes (desert). */
  ornaments?: boolean;
  /** Lead fade-in time in seconds (soft, swelling notes). */
  leadAttack?: number;
}

const MINOR = [0, 2, 3, 5, 7, 8, 10];
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const HARMONIC_MINOR = [0, 2, 3, 5, 7, 8, 11];
/** Lydian: bright and floaty, with a raised fourth. */
const LYDIAN = [0, 2, 4, 6, 7, 9, 11];
/** Double harmonic ("Arabic"): the classic Egyptian sound, with two augmented seconds. */
const DOUBLE_HARMONIC = [0, 1, 4, 5, 7, 8, 11];

// ---------------------------------------------------------------- song list

interface WorldTheme {
  base: Omit<Song, 'chords' | 'seed' | 'arpStyle' | 'bassStyle' | 'drums'>;
  /** Per level (1-3): chords, arpeggio, bass and drums. */
  levels: { chords: number[]; arpStyle: ArpStyle; bassStyle: BassStyle; drums: DrumStyle; bpmDelta: number; leadOctave?: number; lead?: Wave }[];
  boss: Partial<Song> & { chords: number[] };
}

const WORLDS: Record<number, WorldTheme> = {
  // City Rooftops: driving A-minor techno.
  1: {
    base: { bpm: 128, root: 57, scale: MINOR, lead: 'pulse25', arp: 'pulse12', bass: 'square', leadOctave: 1, intensity: 0.7 },
    levels: [
      { chords: [0, 5, 2, 6], arpStyle: 'up', bassStyle: 'offbeat', drums: 'four', bpmDelta: 0 },
      { chords: [0, 3, 5, 4], arpStyle: 'updown', bassStyle: 'octave', drums: 'break', bpmDelta: 4 },
      { chords: [5, 6, 0, 0], arpStyle: 'down', bassStyle: 'eighths', drums: 'four', bpmDelta: 6, leadOctave: 2 },
    ],
    boss: { bpm: 144, scale: HARMONIC_MINOR, chords: [0, 0, 5, 4], lead: 'square', intensity: 1 },
  },
  // School Playground: bouncy D major.
  2: {
    base: { bpm: 132, root: 50, scale: MAJOR, lead: 'pulse12', arp: 'pulse25', bass: 'triangle', leadOctave: 2, intensity: 0.6 },
    levels: [
      { chords: [0, 4, 5, 3], arpStyle: 'updown', bassStyle: 'octave', drums: 'four', bpmDelta: 0 },
      { chords: [0, 3, 4, 4], arpStyle: 'pulse', bassStyle: 'eighths', drums: 'break', bpmDelta: 3 },
      { chords: [5, 3, 0, 4], arpStyle: 'up', bassStyle: 'offbeat', drums: 'four', bpmDelta: 5 },
    ],
    boss: { bpm: 148, scale: HARMONIC_MINOR, chords: [0, 5, 4, 4], lead: 'pulse25', bass: 'square', intensity: 1 },
  },
  // Underwater Reef: ethereal. Slow Lydian, swelling chord pads, a glassy sine lead with vibrato and echoes.
  3: {
    base: {
      bpm: 96, root: 53, scale: LYDIAN, lead: 'sine', arp: 'triangle', bass: 'triangle', leadOctave: 2, intensity: 0.25,
      echoes: 3, pad: true, vibrato: 14, leadAttack: 0.07,
    },
    levels: [
      { chords: [0, 1, 0, 1], arpStyle: 'updown', bassStyle: 'long', drums: 'tide', bpmDelta: 0 },
      { chords: [0, 5, 3, 1], arpStyle: 'up', bassStyle: 'long', drums: 'tide', bpmDelta: 4 },
      { chords: [3, 1, 0, 0], arpStyle: 'down', bassStyle: 'offbeat', drums: 'tide', bpmDelta: 8 },
    ],
    boss: {
      bpm: 132, scale: MINOR, chords: [0, 5, 6, 4], lead: 'pulse25', arp: 'pulse12', bass: 'square',
      echoes: 1, pad: true, vibrato: 0, leadAttack: 0.005, intensity: 1,
    },
  },
  // Desert Pyramids: double harmonic scale, darbuka rhythm, drone, and a reedy bending lead with ornaments.
  4: {
    base: {
      bpm: 116, root: 50, scale: DOUBLE_HARMONIC, lead: 'pulse12', arp: 'pulse25', bass: 'triangle', leadOctave: 2, intensity: 0.6,
      drone: true, vibrato: 28, slide: true, ornaments: true,
    },
    levels: [
      { chords: [0, 0, 1, 0], arpStyle: 'pulse', bassStyle: 'gallop', drums: 'maqsum', bpmDelta: 0 },
      { chords: [0, 1, 6, 0], arpStyle: 'updown', bassStyle: 'long', drums: 'maqsum', bpmDelta: 6, lead: 'saw' },
      { chords: [3, 1, 0, 0], arpStyle: 'up', bassStyle: 'gallop', drums: 'maqsum', bpmDelta: 10, leadOctave: 1 },
    ],
    boss: { bpm: 140, chords: [0, 1, 0, 6], lead: 'square', drums: 'maqsum', intensity: 1 },
  },
};

const BOSS_STYLE = { arpStyle: 'up' as ArpStyle, bassStyle: 'gallop' as BassStyle, drums: 'drive' as DrumStyle };

export const MENU_SONGS: Record<string, Song> = {
  title: {
    bpm: 124, root: 57, scale: MINOR, chords: [0, 5, 2, 6], lead: 'pulse25', arp: 'pulse12', bass: 'square',
    arpStyle: 'updown', bassStyle: 'offbeat', drums: 'four', seed: 7, leadOctave: 1, intensity: 0.6,
  },
  map: {
    bpm: 112, root: 48, scale: MAJOR, chords: [0, 5, 3, 4], lead: 'pulse12', arp: 'pulse25', bass: 'triangle',
    arpStyle: 'up', bassStyle: 'octave', drums: 'half', seed: 21, leadOctave: 2, intensity: 0.3,
  },
  ending: {
    bpm: 128, root: 48, scale: MAJOR, chords: [0, 4, 5, 3], lead: 'pulse12', arp: 'pulse25', bass: 'square',
    arpStyle: 'updown', bassStyle: 'octave', drums: 'four', seed: 99, leadOctave: 2, intensity: 0.8,
  },
};

/** The song id for a level: each world has a theme, each level a variation, and each boss a harder remix. */
export function levelSongId(def: LevelDef): string {
  return def.boss ? `boss-${def.world}` : `w${def.world}-${def.id.split('-')[1]}`;
}

/** The song for an id, or null for an unknown id. Exported for tests. */
export function songFor(id: string): Song | null {
  if (MENU_SONGS[id]) return MENU_SONGS[id];
  // After a boss: a short, cheerful major-key reprise of the world's theme.
  const win = /^win-(\d)$/.exec(id);
  if (win) {
    const world = WORLDS[Number(win[1])];
    if (!world) return null;
    return {
      ...world.base,
      scale: MAJOR,
      chords: [0, 3, 4, 0],
      bpm: world.base.bpm + 14,
      arpStyle: 'updown',
      bassStyle: 'octave',
      drums: 'four',
      lead: 'pulse12',
      drone: false,
      ornaments: false,
      intensity: 0.9,
      seed: Number(win[1]) * 1000 + 7,
    };
  }
  const boss = /^boss-(\d)$/.exec(id);
  const lvl = /^w(\d)-(\d)$/.exec(id);
  const world = WORLDS[Number((boss ?? lvl)?.[1])];
  if (!world) return null;
  if (boss) {
    return { ...world.base, ...BOSS_STYLE, seed: Number(boss[1]) * 1000 + 99, ...world.boss } as Song;
  }
  const n = Number(lvl![2]);
  const v = world.levels[(n - 1) % world.levels.length];
  return {
    ...world.base,
    chords: v.chords,
    arpStyle: v.arpStyle,
    bassStyle: v.bassStyle,
    drums: v.drums,
    bpm: world.base.bpm + v.bpmDelta,
    leadOctave: v.leadOctave ?? world.base.leadOctave,
    lead: v.lead ?? world.base.lead,
    seed: Number(lvl![1]) * 100 + n,
  };
}

// ---------------------------------------------------------------- melody generation

export interface NoteEv {
  step: number;
  /** Scale degree relative to the song root (can be negative or above 7). */
  deg: number;
  len: number;
}

const RHYTHMS = [
  [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0],
  [1, 0, 1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0, 0, 0],
  [1, 0, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 0],
  [1, 1, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0],
  [0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0],
  [1, 0, 0, 1, 0, 1, 0, 1, 1, 0, 0, 0, 1, 0, 0, 0],
];
/** Slower, floatier rhythms for songs with a soft lead. */
const SLOW_RHYTHMS = [
  [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0],
  [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
  [1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
];
const CADENCE = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0];

/** A 4-bar phrase: bar 3 repeats bar 1's motif moved to follow the chords; bar 4 resolves. */
export function makePhrase(song: Song, seed: number): NoteEv[] {
  const r = rng(seed);
  const pick = <T>(a: T[]) => a[Math.floor(r() * a.length)];
  const pool = song.leadAttack && song.leadAttack > 0.03 ? SLOW_RHYTHMS : RHYTHMS;
  const rA = pick(pool);
  const rB = pick(pool);
  const chord = (bar: number) => song.chords[bar % song.chords.length];
  const bars: NoteEv[][] = [];
  const genBar = (bar: number, rhythm: number[], start: number): NoteEv[] => {
    const c = chord(bar);
    const out: NoteEv[] = [];
    let deg = start;
    for (let s = 0; s < 16; s++) {
      if (!rhythm[s]) continue;
      if (s === 0 || s === 8) {
        // Strong beats land on a chord tone near the previous note.
        const tones = [c, c + 2, c + 4, c + 7];
        deg = tones.reduce((best, t) => (Math.abs(t - deg) < Math.abs(best - deg) ? t : best), tones[0]);
      } else {
        deg += pick([-2, -1, -1, 1, 1, 2, 0]);
      }
      deg = Math.max(c - 3, Math.min(c + 9, deg));
      out.push({ step: s, deg, len: 0 });
    }
    return out;
  };
  bars[0] = genBar(0, rA, chord(0) + 2);
  bars[1] = genBar(1, rB, bars[0].length ? bars[0][bars[0].length - 1].deg : chord(1));
  const shift = chord(2) - chord(0);
  bars[2] = bars[0].map((n) => ({ ...n, deg: n.deg + shift }));
  bars[3] = genBar(3, CADENCE, bars[2].length ? bars[2][bars[2].length - 1].deg : chord(3));
  if (bars[3].length) bars[3][bars[3].length - 1].deg = chord(3) + (r() < 0.5 ? 0 : 7);

  const flat = bars.flatMap((b, i) => b.map((n) => ({ ...n, step: n.step + i * 16 })));
  flat.forEach((n, i) => {
    const next = i + 1 < flat.length ? flat[i + 1].step : 64;
    n.len = Math.min(next - n.step, i === flat.length - 1 ? 8 : 6);
  });
  return flat;
}

/** Breakdown melody: long, high chord tones. */
export function makeBreakdown(song: Song, seed: number): NoteEv[] {
  const r = rng(seed);
  const out: NoteEv[] = [];
  for (let bar = 0; bar < 4; bar++) {
    const c = song.chords[bar % song.chords.length];
    out.push({ step: bar * 16, deg: c + 4 + (r() < 0.5 ? 0 : 3), len: 7 });
    out.push({ step: bar * 16 + 8, deg: c + (r() < 0.5 ? 2 : 7), len: 7 });
  }
  return out;
}

// ---------------------------------------------------------------- synthesis

let noiseBuf: AudioBuffer | null = null;
const waves = new Map<string, PeriodicWave>();

function pulseWave(ctx: AudioContext, duty: number): PeriodicWave {
  const key = `p${duty}`;
  let w = waves.get(key);
  if (!w) {
    const n = 48;
    const real = new Float32Array(n);
    const imag = new Float32Array(n);
    for (let i = 1; i < n; i++) real[i] = (2 / (i * Math.PI)) * Math.sin(i * Math.PI * duty);
    w = ctx.createPeriodicWave(real, imag);
    waves.set(key, w);
  }
  return w;
}

function setWave(ctx: AudioContext, o: OscillatorNode, wave: Wave): void {
  if (wave === 'pulse12') o.setPeriodicWave(pulseWave(ctx, 0.125));
  else if (wave === 'pulse25') o.setPeriodicWave(pulseWave(ctx, 0.25));
  else if (wave === 'saw') o.type = 'sawtooth';
  else o.type = wave;
}

const midiHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

interface ToneOpts {
  attack?: number;
  release?: number;
  /** Level held after the initial decay, relative to vol. */
  sustain?: number;
  /** Vibrato depth in cents. */
  vibrato?: number;
  /** Start this many semitones low and bend up into the note. */
  slideFrom?: number;
  detune?: number;
}

/** Notes are scheduled this far ahead, so brief freezes (level loading) don't leave gaps. */
const LOOKAHEAD = 0.35;
const TICK_MS = 25;

class Player {
  private gain: GainNode;
  private timer: number | undefined;
  private step = 0;
  private nextTime = 0;
  private readonly stepDur: number;
  private readonly phraseA: NoteEv[];
  private readonly phraseA2: NoteEv[];
  private readonly phraseB: NoteEv[];

  constructor(
    private ctx: AudioContext,
    out: AudioNode,
    private song: Song,
  ) {
    this.gain = ctx.createGain();
    this.gain.gain.value = 0;
    this.gain.gain.linearRampToValueAtTime(1, ctx.currentTime + 0.3);
    this.gain.connect(out);
    this.stepDur = 60 / song.bpm / 4;
    this.phraseA = makePhrase(song, song.seed);
    // A': same opening, new answer in bars 3-4.
    const alt = makePhrase(song, song.seed + 17);
    this.phraseA2 = [...this.phraseA.filter((n) => n.step < 32), ...alt.filter((n) => n.step >= 32)];
    this.phraseB = makeBreakdown(song, song.seed + 31);
    if (!noiseBuf) {
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
  }

  start(): void {
    this.nextTime = this.ctx.currentTime + 0.08;
    this.tick();
    this.timer = window.setInterval(() => this.tick(), TICK_MS);
  }

  stop(fade = 0.4): void {
    window.clearInterval(this.timer);
    const t = this.ctx.currentTime;
    this.gain.gain.cancelScheduledValues(t);
    this.gain.gain.setValueAtTime(this.gain.gain.value, t);
    this.gain.gain.linearRampToValueAtTime(0, t + fade);
    const g = this.gain;
    window.setTimeout(() => g.disconnect(), (fade + LOOKAHEAD + 0.5) * 1000);
  }

  private tick(): void {
    const now = this.ctx.currentTime;
    // After a long stall (more than the lookahead), skip ahead instead of firing a burst of late notes.
    if (this.nextTime < now - 0.05) this.nextTime = now + 0.02;
    while (this.nextTime < now + LOOKAHEAD) {
      this.playStep(this.step, this.nextTime);
      this.nextTime += this.stepDur;
      this.step++;
    }
  }

  private noteMidi(deg: number, octave: number): number {
    const sc = this.song.scale;
    const o = Math.floor(deg / 7);
    const i = ((deg % 7) + 7) % 7;
    return this.song.root + 12 * (octave + o) + sc[i];
  }

  private tone(wave: Wave, midi: number, t: number, dur: number, vol: number, opts: ToneOpts = {}): void {
    const { attack = 0.005, release = 0.06, sustain = 0.55, vibrato = 0, slideFrom = 0, detune = 0 } = opts;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    setWave(this.ctx, o, wave);
    const hz = midiHz(midi);
    o.detune.value = detune;
    if (slideFrom) {
      o.frequency.setValueAtTime(midiHz(midi - slideFrom), t);
      o.frequency.exponentialRampToValueAtTime(hz, t + Math.min(0.09, dur * 0.5));
    } else {
      o.frequency.setValueAtTime(hz, t);
    }
    if (vibrato && dur > 0.18) {
      const lfo = this.ctx.createOscillator();
      const depth = this.ctx.createGain();
      lfo.frequency.value = 5.5;
      depth.gain.setValueAtTime(0, t);
      depth.gain.linearRampToValueAtTime(hz * (Math.pow(2, vibrato / 1200) - 1), t + Math.min(0.25, dur));
      lfo.connect(depth);
      depth.connect(o.frequency);
      lfo.start(t);
      lfo.stop(t + dur + release + 0.05);
    }
    const peakAt = t + attack;
    const decayTo = Math.max(peakAt + 0.01, t + Math.min(dur, attack + 0.12));
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, peakAt);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, vol * sustain), decayTo);
    g.gain.setValueAtTime(Math.max(0.0001, vol * sustain), Math.max(decayTo, t + dur));
    g.gain.exponentialRampToValueAtTime(0.0001, Math.max(decayTo, t + dur) + release);
    o.connect(g);
    g.connect(this.gain);
    o.start(t);
    o.stop(Math.max(decayTo, t + dur) + release + 0.02);
  }

  private kick(t: number, vol = 0.55, from = 160, to = 42, len = 0.22): void {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(to, t + len * 0.55);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + len);
    o.connect(g);
    g.connect(this.gain);
    o.start(t);
    o.stop(t + len + 0.03);
  }

  private noise(t: number, dur: number, vol: number, hp: number): void {
    const src = this.ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = hp;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.gain);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.02);
  }

  private snare(t: number, vol = 0.22): void {
    this.noise(t, 0.14, vol, 1400);
    this.tone('triangle', 52, t, 0.04, vol * 0.6);
  }

  /** Darbuka: the deep "doum" and the sharp "tek". */
  private doum(t: number, vol = 0.45): void {
    this.kick(t, vol, 130, 72, 0.3);
  }
  private tek(t: number, vol = 0.16): void {
    this.noise(t, 0.05, vol, 3500);
    this.tone('square', 96, t, 0.012, vol * 0.25, { release: 0.02 });
  }

  private drums(step: number, bar: number, section: number, t: number): void {
    const s = this.song;
    const breakdown = section === 3;
    const lastBar = bar % 4 === 3;

    if (s.drums === 'maqsum') {
      // Maqsum: DOUM tek . tek DOUM . tek .  (in eighths), with a tambourine shimmer.
      const doums = [0, 8];
      const teks = [2, 6, 12];
      if (doums.includes(step) && !(breakdown && step === 8)) this.doum(t, breakdown ? 0.3 : 0.45);
      if (teks.includes(step)) this.tek(t);
      if (section === 2 && (step === 10 || step === 14)) this.tek(t, 0.1);
      if (!breakdown || step % 4 === 2) this.noise(t, 0.05, step % 2 ? 0.018 : 0.03, 9000);
      if (s.intensity >= 1 && (step === 4 || step === 12)) this.kick(t, 0.35);
      if (lastBar && step >= 13) this.tek(t, 0.12 + (step - 13) * 0.03);
      return;
    }

    if (s.drums === 'tide') {
      // Gentle: soft kick, a shaker in eighths, no snare.
      if (step === 0 || (step === 10 && bar % 2 === 1)) this.kick(t, breakdown ? 0.18 : 0.28, 120, 40, 0.3);
      if (step % 2 === 0) this.noise(t, 0.07, step % 4 === 2 ? 0.035 : 0.018, 5500);
      return;
    }

    let kicks: number[];
    let snares: number[];
    let hats: number[];
    switch (s.drums) {
      case 'break':
        kicks = [0, 3, 8, 10];
        snares = [4, 12];
        hats = [0, 2, 4, 6, 8, 10, 12, 14];
        break;
      case 'half':
        kicks = [0, 10];
        snares = [8];
        hats = [2, 6, 10, 14];
        break;
      case 'drive':
        kicks = [0, 4, 8, 12, 14];
        snares = [4, 12];
        hats = [...Array(16).keys()];
        break;
      default:
        kicks = [0, 4, 8, 12];
        snares = [4, 12];
        hats = [2, 6, 10, 14];
    }
    if (section === 2 && s.intensity >= 0.5) hats = [...Array(16).keys()];
    if (breakdown) {
      // Lighter, but never silent: a half-time pulse and hats, then a snare roll back in.
      if (step === 0 || step === 8) this.kick(t, 0.3);
      if (bar === 15 && step >= 8) this.snare(t, 0.08 + (step - 8) * 0.025);
      else if (step % 2 === 0) this.noise(t, 0.04, step % 4 === 2 ? 0.06 : 0.03, 7000);
      return;
    }
    if (kicks.includes(step)) this.kick(t);
    if (snares.includes(step) && !(section === 0 && bar === 0)) this.snare(t);
    if (hats.includes(step)) this.noise(t, step % 4 === 2 ? 0.08 : 0.035, step % 4 === 2 ? 0.07 : 0.04, 7000);
    if (lastBar && s.intensity > 0.5 && step >= 13) this.snare(t, 0.12);
  }

  private playStep(globalStep: number, t: number): void {
    const s = this.song;
    const step = globalStep % 16;
    const bar = Math.floor(globalStep / 16) % 16;
    const section = Math.floor(bar / 4);
    const barInSection = bar % 4;
    const chord = s.chords[bar % s.chords.length];
    const breakdown = section === 3;
    const barDur = this.stepDur * 16;

    this.drums(step, bar, section, t);

    // ---- pad: soft swelling chord, two slightly detuned voices
    if (s.pad && step === 0) {
      for (const d of [chord, chord + 2, chord + 4]) {
        const m = this.noteMidi(d, 1);
        for (const det of [-7, 7]) {
          this.tone('triangle', m, t, barDur * 0.92, 0.022, { attack: barDur * 0.35, release: barDur * 0.3, sustain: 1, detune: det });
        }
      }
    }

    // ---- drone: low root and fifth held under every bar
    if (s.drone && step === 0) {
      const root = this.noteMidi(0, -1);
      this.tone('triangle', root, t, barDur, 0.12, { attack: 0.08, release: 0.1, sustain: 1 });
      this.tone('pulse12', root + 7, t, barDur, 0.018, { attack: 0.1, release: 0.1, sustain: 1 });
    }

    // ---- bass
    const bassRoot = this.noteMidi(chord, -1);
    let bassHits: number[];
    switch (s.bassStyle) {
      case 'offbeat':
        bassHits = [2, 6, 10, 14];
        break;
      case 'gallop':
        bassHits = [0, 3, 6, 8, 11, 14];
        break;
      case 'long':
        bassHits = [0];
        break;
      default:
        bassHits = [0, 2, 4, 6, 8, 10, 12, 14];
    }
    if (breakdown && s.bassStyle !== 'long') bassHits = [0, 8];
    if (bassHits.includes(step)) {
      const octaveUp = s.bassStyle === 'octave' && step % 4 === 2 ? 12 : 0;
      const len = s.bassStyle === 'long' ? 14 : breakdown ? 6 : 1.6;
      this.tone(s.bass, bassRoot + octaveUp, t, this.stepDur * len, s.bass === 'triangle' ? 0.2 : 0.09, {
        sustain: s.bassStyle === 'long' ? 0.8 : 0.55,
      });
    }

    // ---- arpeggio (16ths through the chord)
    const tones = [chord, chord + 2, chord + 4, chord + 7];
    let idx: number;
    switch (s.arpStyle) {
      case 'down':
        idx = 3 - (step % 4);
        break;
      case 'updown':
        idx = [0, 1, 2, 3, 2, 1][step % 6];
        break;
      case 'pulse':
        idx = step % 2 === 0 ? 0 : 2;
        break;
      default:
        idx = step % 4;
    }
    const arpOctave = s.pad ? 2 : 1;
    const arpVol = s.arp === 'triangle' ? 0.05 : breakdown ? 0.045 : 0.035;
    this.tone(s.arp, this.noteMidi(tones[idx], arpOctave), t, this.stepDur * 0.7, arpVol);

    // ---- lead
    const phrase = section === 1 ? this.phraseA : section === 2 ? this.phraseA2 : section === 3 ? this.phraseB : null;
    if (phrase) {
      const local = barInSection * 16 + step;
      for (const n of phrase) {
        if (n.step !== local) continue;
        const midi = this.noteMidi(n.deg, s.leadOctave);
        const vol = s.lead === 'saw' ? 0.045 : s.lead === 'triangle' ? 0.16 : s.lead === 'sine' ? 0.13 : 0.07;
        const dur = this.stepDur * n.len * 0.9;
        const long = n.len >= 3;
        // Ornament: a quick grace note from the scale step above, just before a longer note.
        if (s.ornaments && long && t - this.stepDur * 0.5 > this.ctx.currentTime) {
          this.tone(s.lead, this.noteMidi(n.deg + 1, s.leadOctave), t - this.stepDur * 0.5, this.stepDur * 0.4, vol * 0.8);
        }
        const opts: ToneOpts = {
          attack: s.leadAttack ?? 0.005,
          vibrato: s.vibrato,
          slideFrom: s.slide && long ? 1 : 0,
          release: s.pad ? 0.25 : 0.06,
          sustain: s.lead === 'sine' ? 0.8 : 0.55,
        };
        this.tone(s.lead, midi, t, dur, vol, opts);
        for (let e = 1; e <= (s.echoes ?? 0); e++) {
          this.tone(s.lead, midi, t + this.stepDur * 3 * e, dur * 0.8, vol * Math.pow(0.42, e), { ...opts, attack: 0.03 });
        }
      }
    }
  }
}

// ---------------------------------------------------------------- public API

let musicBus: GainNode | null = null;
let current: { id: string; player: Player } | null = null;
let visibilityHooked = false;
const MUSIC_VOLUME = 0.5;
const DUCKED_VOLUME = 0.15;

function bus(): { ctx: AudioContext; out: GainNode } | null {
  const a = audioOut();
  if (!a) return null;
  if (!musicBus) {
    musicBus = a.ctx.createGain();
    musicBus.gain.value = MUSIC_VOLUME;
    musicBus.connect(a.master);
  }
  if (!visibilityHooked) {
    visibilityHooked = true;
    // Pause the music while the tab is hidden, and pick up again when it comes back.
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) void a.ctx.suspend();
      else void a.ctx.resume();
    });
  }
  return { ctx: a.ctx, out: musicBus };
}

/** Start a song by id ('title', 'map', 'ending', 'w2-3', 'boss-4'...). Keeps playing if it is already on. */
export function playMusic(id: string): void {
  if (current?.id === id) return;
  stopMusic(0.3);
  const song = songFor(id);
  const b = bus();
  if (!song || !b) return;
  const player = new Player(b.ctx, b.out, song);
  player.start();
  current = { id, player };
  duckMusic(false);
}

/** Which song is playing, if any (for debugging). */
export function currentMusicId(): string | null {
  return current?.id ?? null;
}

export function stopMusic(fade = 0.4): void {
  current?.player.stop(fade);
  current = null;
}

/** Turn the music down (while paused or under a jingle) or back up. */
export function duckMusic(ducked: boolean): void {
  const a = audioOut();
  if (!a || !musicBus) return;
  const t = a.ctx.currentTime;
  musicBus.gain.cancelScheduledValues(t);
  musicBus.gain.setValueAtTime(musicBus.gain.value, t);
  musicBus.gain.linearRampToValueAtTime(ducked ? DUCKED_VOLUME : MUSIC_VOLUME, t + 0.2);
}
