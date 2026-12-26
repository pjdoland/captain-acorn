/*
 * A small fake Web Audio API: enough of AudioContext for the sound effects and the music player to run
 * under Node. It records what was made and checks arguments the way a browser does (exponential ramps
 * cannot reach zero, times and values must be finite numbers).
 */

export const audioProblems: string[] = [];

export class FakeParam {
  value: number;
  readonly events: [string, number, number][] = [];
  constructor(value = 0) {
    this.value = value;
  }
  private check(m: string, v: number, t: number): void {
    if (!Number.isFinite(v) || !Number.isFinite(t)) audioProblems.push(`${m}(${v}, ${t})`);
    if (t < 0) audioProblems.push(`${m}: negative time ${t}`);
    this.events.push([m, v, t]);
  }
  setValueAtTime(v: number, t: number): this {
    this.check('setValueAtTime', v, t);
    return this;
  }
  linearRampToValueAtTime(v: number, t: number): this {
    this.check('linearRampToValueAtTime', v, t);
    return this;
  }
  exponentialRampToValueAtTime(v: number, t: number): this {
    // Browsers throw a RangeError for this.
    if (v === 0) throw new RangeError('exponentialRampToValueAtTime: value must not be 0');
    this.check('exponentialRampToValueAtTime', v, t);
    return this;
  }
  cancelScheduledValues(t: number): this {
    this.check('cancelScheduledValues', 0, t);
    return this;
  }
  setTargetAtTime(v: number, t: number): this {
    this.check('setTargetAtTime', v, t);
    return this;
  }
}

export class FakeNode {
  readonly connections: unknown[] = [];
  disconnected = false;
  connect<T>(n: T): T {
    this.connections.push(n);
    return n;
  }
  disconnect(): void {
    this.disconnected = true;
  }
}

class Scheduled extends FakeNode {
  startAt: number | null = null;
  stopAt: number | null = null;
  start(t = 0): void {
    if (!Number.isFinite(t) || t < 0) audioProblems.push(`start(${t})`);
    if (this.startAt !== null) throw new Error('InvalidStateError: start called twice');
    this.startAt = t;
  }
  stop(t = 0): void {
    if (!Number.isFinite(t) || t < 0) audioProblems.push(`stop(${t})`);
    this.stopAt = t;
  }
}

export class FakeOscillator extends Scheduled {
  type: OscillatorType = 'sine';
  readonly frequency = new FakeParam(440);
  readonly detune = new FakeParam(0);
  wave: unknown = null;
  setPeriodicWave(w: unknown): void {
    this.wave = w;
    this.type = 'custom';
  }
}

export class FakeBufferSource extends Scheduled {
  buffer: unknown = null;
  loop = false;
}

export class FakeGain extends FakeNode {
  readonly gain = new FakeParam(1);
}

export class FakeFilter extends FakeNode {
  type = 'lowpass';
  readonly frequency = new FakeParam(350);
  readonly Q = new FakeParam(1);
  readonly gain = new FakeParam(0);
}

export class FakeCompressor extends FakeNode {
  readonly threshold = new FakeParam(-24);
  readonly knee = new FakeParam(30);
  readonly ratio = new FakeParam(12);
  readonly attack = new FakeParam(0.003);
  readonly release = new FakeParam(0.25);
}

export class FakeAudioContext {
  /** Every context made, newest last. */
  static made: FakeAudioContext[] = [];

  currentTime = 0;
  sampleRate = 8000;
  state: 'suspended' | 'running' | 'closed' = 'suspended';
  readonly destination = new FakeNode();
  readonly oscillators: FakeOscillator[] = [];
  readonly sources: FakeBufferSource[] = [];
  readonly gains: FakeGain[] = [];
  readonly filters: FakeFilter[] = [];
  readonly compressors: FakeCompressor[] = [];
  readonly buffers: { length: number; data: Float32Array }[] = [];
  waves = 0;
  resumes = 0;
  suspends = 0;

  constructor() {
    FakeAudioContext.made.push(this);
  }

  /** Like a browser, the state only changes once the returned promise settles. */
  resume(): Promise<void> {
    this.resumes++;
    return Promise.resolve().then(() => {
      this.state = 'running';
    });
  }
  suspend(): Promise<void> {
    this.suspends++;
    return Promise.resolve().then(() => {
      this.state = 'suspended';
    });
  }
  createGain(): FakeGain {
    const g = new FakeGain();
    this.gains.push(g);
    return g;
  }
  createOscillator(): FakeOscillator {
    const o = new FakeOscillator();
    this.oscillators.push(o);
    return o;
  }
  createBufferSource(): FakeBufferSource {
    const s = new FakeBufferSource();
    this.sources.push(s);
    return s;
  }
  createBiquadFilter(): FakeFilter {
    const f = new FakeFilter();
    this.filters.push(f);
    return f;
  }
  createDynamicsCompressor(): FakeCompressor {
    const c = new FakeCompressor();
    this.compressors.push(c);
    return c;
  }
  createBuffer(channels: number, length: number, sampleRate: number) {
    const data = new Float32Array(length);
    const b = { numberOfChannels: channels, length, sampleRate, data, getChannelData: () => data };
    this.buffers.push(b);
    return b;
  }
  createPeriodicWave(real: Float32Array, imag: Float32Array) {
    this.waves++;
    return { real, imag };
  }
}

/** A `window` stand-in with the given AudioContext (or none), whose timers use the global (fakeable) ones. */
export function fakeWindow(AC: unknown) {
  return {
    AudioContext: AC,
    setInterval: (fn: () => void, ms: number) => globalThis.setInterval(fn, ms),
    clearInterval: (id: number) => globalThis.clearInterval(id),
    setTimeout: (fn: () => void, ms: number) => globalThis.setTimeout(fn, ms),
    clearTimeout: (id: number) => globalThis.clearTimeout(id),
  };
}

/** A `document` stand-in that keeps event listeners so tests can fire them. */
export function fakeDocument() {
  const listeners = new Map<string, (() => void)[]>();
  return {
    hidden: false,
    addEventListener(type: string, fn: () => void) {
      listeners.set(type, [...(listeners.get(type) ?? []), fn]);
    },
    fire(type: string) {
      for (const fn of listeners.get(type) ?? []) fn();
    },
    listeners,
  };
}
