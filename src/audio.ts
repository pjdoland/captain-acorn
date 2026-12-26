import { loadSave, writeSave } from './save';

// All sound effects are synthesized with the Web Audio API, so no audio files are needed.

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
/** One second of white noise, made once and reused by every noisy sound. */
let noiseBuf: AudioBuffer | null = null;
let muted = loadSave().muted;

function getCtx(): AudioContext | null {
  if (!ctx) {
    const AC =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    // A gentle limiter so stacked sounds (a boss fight over the music) never crackle.
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -14;
    limiter.knee.value = 8;
    limiter.ratio.value = 4;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.2;
    master.connect(limiter);
    limiter.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(f0: number, f1: number, dur: number, type: OscillatorType = 'square', vol = 0.15, delay = 0) {
  const c = getCtx();
  if (!c || !master || muted) return;
  const t = c.currentTime + delay;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g);
  g.connect(master);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(dur: number, vol = 0.2, freq = 1000, delay = 0) {
  const c = getCtx();
  if (!c || !master || muted || !noiseBuf) return;
  const t = c.currentTime + delay;
  const src = c.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = dur > 0.9;
  const filter = c.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = freq;
  const g = c.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(filter);
  filter.connect(g);
  g.connect(master);
  // Start somewhere random in the shared buffer so repeated sounds don't sound identical.
  src.start(t, Math.random() * 0.5);
  src.stop(t + dur + 0.05);
}

const seq = (notes: number[], step: number, dur: number, type: OscillatorType = 'square', vol = 0.12) =>
  notes.forEach((f, i) => tone(f, f, dur, type, vol, i * step));

export const sfx = {
  jump: () => tone(320, 720, 0.14, 'square', 0.09),
  shoot: () => tone(900, 280, 0.1, 'square', 0.08),
  /** Chain pickup. `streak` raises the pitch a scale step for each chain grabbed in quick succession. */
  chain: (streak = 0) => {
    const step = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19][Math.min(streak, 11)];
    const k = Math.pow(2, step / 12);
    tone(988 * k, 988 * k, 0.07, 'square', 0.08);
    tone(1319 * k, 1319 * k, 0.14, 'square', 0.08, 0.06);
  },
  /** The level's last chain. */
  allChains: () => seq([784, 988, 1175, 1568, 1175, 1568, 2093], 0.08, 0.16, 'square', 0.1),
  /** A secret found. */
  secret: () => {
    seq([1047, 1319, 1568, 2093, 2637], 0.06, 0.25, 'triangle', 0.12);
    tone(2093, 4186, 0.5, 'sine', 0.05, 0.3);
  },
  /** Floated back up out of a pit. */
  rescue: () => {
    tone(300, 1200, 0.6, 'sine', 0.14);
    seq([660, 880, 1100], 0.12, 0.1, 'triangle', 0.08);
  },
  /** A boss is dizzy: now's your chance. */
  now: () => seq([1319, 1760, 2093], 0.07, 0.12, 'square', 0.09),
  /** A level unlocks on the map. */
  unlock: () => {
    noise(0.12, 0.2, 3000);
    seq([784, 1047, 1319], 0.08, 0.14, 'triangle', 0.12);
  },
  /** A whole new world opens. */
  worldOpen: () => seq([523, 659, 784, 1047, 784, 1047, 1319], 0.11, 0.2, 'square', 0.1),
  heart: () => seq([523, 659, 784], 0.08, 0.12, 'triangle', 0.15),
  fuel: () => tone(300, 1200, 0.25, 'triangle', 0.12),
  stomp: () => tone(520, 110, 0.15, 'square', 0.13),
  hurt: () => tone(420, 90, 0.35, 'sawtooth', 0.13),
  dig: () => noise(0.18, 0.3, 700),
  bonk: () => tone(160, 90, 0.12, 'square', 0.12),
  ping: () => tone(1600, 1500, 0.08, 'triangle', 0.1),
  sneak: (on: boolean) => tone(on ? 700 : 300, on ? 300 : 700, 0.18, 'sine', 0.18),
  checkpoint: () => seq([392, 523, 659, 784], 0.07, 0.12, 'square', 0.1),
  zap: () => tone(1400, 180, 0.14, 'sawtooth', 0.07),
  boing: () => tone(180, 820, 0.28, 'sine', 0.25),
  fall: () => tone(800, 90, 0.55, 'triangle', 0.14),
  oops: () => seq([440, 330, 247], 0.13, 0.15, 'triangle', 0.15),
  select: () => tone(660, 990, 0.08, 'square', 0.08),
  chitter: () => seq([1400, 1700, 1400, 1800], 0.04, 0.04, 'square', 0.06),
  bark: () => {
    tone(520, 260, 0.09, 'sawtooth', 0.13);
    tone(520, 260, 0.09, 'sawtooth', 0.13, 0.13);
  },
  meow: () => {
    tone(600, 900, 0.15, 'triangle', 0.12);
    tone(900, 500, 0.2, 'triangle', 0.12, 0.15);
  },
  gobble: () => {
    for (let i = 0; i < 6; i++) tone(i % 2 ? 640 : 480, 300, 0.06, 'sawtooth', 0.1, i * 0.065);
  },
  roar: () => {
    noise(0.7, 0.35, 350);
    tone(130, 55, 0.7, 'sawtooth', 0.18);
  },
  bossHit: () => {
    tone(240, 80, 0.2, 'square', 0.18);
    noise(0.15, 0.2, 1500);
  },
  boom: () => {
    noise(1.0, 0.45, 450);
    tone(90, 30, 0.9, 'sine', 0.3);
  },
  feather: () => {
    noise(0.18, 0.18, 3000);
    tone(900, 500, 0.12, 'triangle', 0.06);
  },
  swim: () => tone(380, 900, 0.1, 'sine', 0.12),
  crack: () => {
    noise(0.25, 0.35, 1200);
    tone(300, 120, 0.15, 'square', 0.1);
  },
  chomp: () => {
    tone(200, 80, 0.12, 'sawtooth', 0.18);
    tone(200, 80, 0.12, 'sawtooth', 0.18, 0.16);
  },
  charge: () => tone(200, 1400, 0.6, 'sawtooth', 0.08),
  win: () => seq([523, 659, 784, 1047, 784, 1047], 0.12, 0.18, 'square', 0.1),
  bigWin: () => seq([523, 523, 659, 784, 659, 784, 1047, 1047, 1319], 0.14, 0.2, 'square', 0.1),
};

/**
 * Call from inside a tap or key press. Resumes the audio context and plays a silent sound,
 * which some browsers (older iPad Safari) need before they will play anything.
 */
let jetLoop: { src: AudioBufferSourceNode; gain: GainNode } | null = null;

/** Jetpack roar: one looping, filtered noise that fades in while flying and out when it stops. */
export function setJetSound(on: boolean): void {
  const c = ctx;
  if (!c || !master || !noiseBuf) return;
  if (on && !jetLoop && !muted) {
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1400;
    filter.Q.value = 0.8;
    const gain = c.createGain();
    gain.gain.setValueAtTime(0.0001, c.currentTime);
    gain.gain.linearRampToValueAtTime(0.06, c.currentTime + 0.08);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start();
    jetLoop = { src, gain };
  } else if (!on && jetLoop) {
    const { src, gain } = jetLoop;
    const t = c.currentTime;
    gain.gain.cancelScheduledValues(t);
    gain.gain.setValueAtTime(gain.gain.value, t);
    gain.gain.linearRampToValueAtTime(0.0001, t + 0.12);
    src.stop(t + 0.15);
    jetLoop = null;
  }
}

export function unlockAudio(): void {
  const c = getCtx();
  if (!c || c.state === 'running') return;
  void c.resume();
  const src = c.createBufferSource();
  src.buffer = c.createBuffer(1, 1, c.sampleRate);
  src.connect(c.destination);
  src.start();
}

/** The shared audio context and master volume (which mute controls), for the music player. */
export function audioOut(): { ctx: AudioContext; master: GainNode } | null {
  const c = getCtx();
  return c && master ? { ctx: c, master } : null;
}

export function isMuted(): boolean {
  return muted;
}

export function toggleMute(): boolean {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  const s = loadSave();
  s.muted = muted;
  writeSave(s);
  return muted;
}
