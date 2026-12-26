/*
 * A tiny stand-in for the browser canvas and the bits of a Phaser scene the art code calls, so the art
 * generators can run under Node. The 2D context accepts any method call and property, and checks the
 * arguments the way a browser would: negative radii and out-of-range gradient stops throw (as they do in
 * a real browser), and non-finite numbers are recorded as problems (a browser silently ignores those
 * calls, which hides bugs).
 */

export interface DrawLog {
  /** Drawing calls made, over all canvases. */
  ops: number;
  /** Suspicious calls (non-finite numbers, bad images), as readable strings. */
  problems: string[];
}

export const drawLog: DrawLog = { ops: 0, problems: [] };

export function resetDrawLog(): void {
  drawLog.ops = 0;
  drawLog.problems.length = 0;
}

const DEFAULTS: Record<string, unknown> = {
  globalAlpha: 1,
  globalCompositeOperation: 'source-over',
  lineWidth: 1,
  lineCap: 'butt',
  lineJoin: 'miter',
  miterLimit: 10,
  lineDashOffset: 0,
  fillStyle: '#000000',
  strokeStyle: '#000000',
  font: '10px sans-serif',
  textAlign: 'start',
  textBaseline: 'alphabetic',
  shadowBlur: 0,
  shadowColor: 'rgba(0,0,0,0)',
  shadowOffsetX: 0,
  shadowOffsetY: 0,
  imageSmoothingEnabled: true,
  filter: 'none',
};

function isImage(v: unknown): boolean {
  return !!v && typeof v === 'object' && typeof (v as { width?: unknown }).width === 'number';
}

export class FakeCanvas {
  width: number;
  height: number;
  /** Set when the canvas is made through a FakeScene texture, for readable problem reports. */
  label = 'canvas';
  /** Every call made on this canvas's context as [method, args], and property sets as ['=prop', [value]]. */
  readonly calls: [string, unknown[]][] = [];
  private ctx: CanvasRenderingContext2D | null = null;

  constructor(width = 300, height = 150) {
    this.width = width;
    this.height = height;
  }

  getContext(_type?: string, _opts?: unknown): CanvasRenderingContext2D {
    if (!this.ctx) this.ctx = makeContext(this);
    return this.ctx;
  }
}

/** A gradient that checks its stops like a browser does. */
function gradient(where: string) {
  return {
    addColorStop(offset: number, color: string): void {
      if (!(offset >= 0 && offset <= 1)) throw new RangeError(`${where}: color stop offset ${offset} is outside 0..1`);
      if (typeof color !== 'string' || color === '' || color.includes('NaN') || color.includes('undefined')) {
        drawLog.problems.push(`${where}: bad color stop '${color}'`);
      }
    },
  };
}

export function makeContext(canvas: FakeCanvas): CanvasRenderingContext2D {
  const state: Record<string, unknown> = { ...DEFAULTS };
  const stack: Record<string, unknown>[] = [];
  let matrix = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
  const where = (m: string) => `${canvas.label}.${m}`;

  const checkNumbers = (m: string, args: unknown[]) => {
    for (const a of args) {
      if (typeof a === 'number' && !Number.isFinite(a)) {
        drawLog.problems.push(`${where(m)}(${args.map((x) => (typeof x === 'number' ? x : typeof x)).join(', ')})`);
        return;
      }
    }
  };

  const special: Record<string, (...args: never[]) => unknown> = {
    save: () => {
      stack.push({ ...state, __m: { ...matrix } });
    },
    restore: () => {
      const s = stack.pop();
      if (!s) return;
      matrix = s.__m as typeof matrix;
      delete s.__m;
      Object.assign(state, s);
    },
    scale: (x: number, y: number) => {
      matrix = { ...matrix, a: matrix.a * x, b: matrix.b * x, c: matrix.c * y, d: matrix.d * y };
    },
    translate: (x: number, y: number) => {
      matrix = { ...matrix, e: matrix.e + matrix.a * x + matrix.c * y, f: matrix.f + matrix.b * x + matrix.d * y };
    },
    rotate: (r: number) => {
      const cos = Math.cos(r);
      const sin = Math.sin(r);
      const { a, b, c, d } = matrix;
      matrix = { ...matrix, a: a * cos + c * sin, b: b * cos + d * sin, c: c * cos - a * sin, d: d * cos - b * sin };
    },
    setTransform: (a: number, b: number, c: number, d: number, e: number, f: number) => {
      matrix = { a, b, c, d, e, f };
    },
    resetTransform: () => {
      matrix = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
    },
    getTransform: () => ({ ...matrix }),
    arc: (_x: number, _y: number, r: number) => {
      if (r < 0) throw new RangeError(`${where('arc')}: negative radius ${r}`);
    },
    arcTo: (_x1: number, _y1: number, _x2: number, _y2: number, r: number) => {
      if (r < 0) throw new RangeError(`${where('arcTo')}: negative radius ${r}`);
    },
    ellipse: (_x: number, _y: number, rx: number, ry: number) => {
      if (rx < 0 || ry < 0) throw new RangeError(`${where('ellipse')}: negative radius ${rx}, ${ry}`);
    },
    roundRect: () => undefined,
    createLinearGradient: () => gradient(where('createLinearGradient')),
    createRadialGradient: (_x0: number, _y0: number, r0: number, _x1: number, _y1: number, r1: number) => {
      if (r0 < 0 || r1 < 0) throw new RangeError(`${where('createRadialGradient')}: negative radius ${r0}, ${r1}`);
      return gradient(where('createRadialGradient'));
    },
    createConicGradient: () => gradient(where('createConicGradient')),
    createPattern: () => ({ setTransform: () => undefined }),
    measureText: (text: string) => {
      const px = Number(/(\d+(?:\.\d+)?)px/.exec(String(state.font))?.[1] ?? 10);
      return { width: String(text).length * px * 0.6, actualBoundingBoxAscent: px * 0.8, actualBoundingBoxDescent: px * 0.2 };
    },
    getImageData: (_x: number, _y: number, w: number, h: number) => ({
      data: new Uint8ClampedArray(Math.max(0, Math.floor(w)) * Math.max(0, Math.floor(h)) * 4),
      width: w,
      height: h,
    }),
    createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
    drawImage: (img: unknown) => {
      if (!isImage(img)) drawLog.problems.push(`${where('drawImage')}: not an image (${String(img)})`);
    },
    getLineDash: () => [],
    isPointInPath: () => false,
    isPointInStroke: () => false,
  };

  const ctx = new Proxy({} as Record<string | symbol, unknown>, {
    get(_t, prop) {
      if (prop === 'canvas') return canvas;
      if (typeof prop !== 'string') return undefined;
      if (prop in special) {
        return (...args: unknown[]) => {
          drawLog.ops++;
          canvas.calls.push([prop, args]);
          checkNumbers(prop, args);
          return (special[prop] as (...a: unknown[]) => unknown)(...args);
        };
      }
      if (prop in state) return state[prop];
      // Any other drawing method (beginPath, moveTo, fill, fillRect, fillText...).
      return (...args: unknown[]) => {
        drawLog.ops++;
        canvas.calls.push([prop, args]);
        checkNumbers(prop, args);
      };
    },
    set(_t, prop, value) {
      if (typeof prop !== 'string') return true;
      if (typeof value === 'number' && !Number.isFinite(value)) drawLog.problems.push(`${where(prop)} = ${value}`);
      canvas.calls.push([`=${prop}`, [value]]);
      state[prop] = value;
      return true;
    },
  });
  return ctx as unknown as CanvasRenderingContext2D;
}

/** Every canvas made through the fake document, in order (clear it with madeCanvases.length = 0). */
export const madeCanvases: FakeCanvas[] = [];

/** Installs a fake `document` whose createElement('canvas') makes FakeCanvas objects. Returns an undo function. */
export function installFakeDocument(): () => void {
  const g = globalThis as { document?: unknown };
  const had = 'document' in g;
  const before = g.document;
  g.document = {
    createElement: (tag: string) => {
      if (tag !== 'canvas') throw new Error(`fake document cannot make <${tag}>`);
      const c = new FakeCanvas();
      madeCanvases.push(c);
      return c;
    },
  };
  return () => {
    if (had) g.document = before;
    else delete g.document;
  };
}

// ---------------------------------------------------------------- Phaser scene

export interface FrameRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export class FakeTexture {
  customData: Record<string, unknown> = {};
  frames = new Map<string | number, FrameRect>();
  refreshed = 0;
  constructor(
    readonly key: string,
    readonly canvas: FakeCanvas,
  ) {
    canvas.label = key;
  }
  getContext(): CanvasRenderingContext2D {
    return this.canvas.getContext('2d');
  }
  getCanvas(): FakeCanvas {
    return this.canvas;
  }
  getSourceImage(): FakeCanvas {
    return this.canvas;
  }
  refresh(): this {
    this.refreshed++;
    return this;
  }
  add(name: string | number, _source: number, x: number, y: number, w: number, h: number): FrameRect {
    const f = { x, y, w, h };
    this.frames.set(name, f);
    return f;
  }
  has(name: string | number): boolean {
    return this.frames.has(name);
  }
}

export interface AnimConfig {
  key: string;
  frames: { key: string; frame?: string | number }[];
  frameRate?: number;
  repeat?: number;
}

export class FakeScene {
  readonly texMap = new Map<string, FakeTexture>();
  readonly animMap = new Map<string, AnimConfig>();
  /** Every add.image / add.tileSprite call, as [factory, texture key]. */
  readonly added: [string, string][] = [];

  readonly textures = {
    exists: (key: string) => this.texMap.has(key),
    createCanvas: (key: string, w: number, h: number) => {
      if (this.texMap.has(key)) return null;
      if (!(Number.isInteger(w) && Number.isInteger(h) && w > 0 && h > 0)) throw new Error(`texture ${key}: bad size ${w}x${h}`);
      const t = new FakeTexture(key, new FakeCanvas(w, h));
      this.texMap.set(key, t);
      return t;
    },
    get: (key: string) => {
      const t = this.texMap.get(key);
      if (!t) throw new Error(`texture ${key} does not exist`);
      return t;
    },
    remove: (key: string) => {
      this.texMap.delete(key);
    },
  };

  readonly anims = {
    exists: (key: string) => this.animMap.has(key),
    create: (cfg: AnimConfig) => {
      if (this.animMap.has(cfg.key)) return false;
      this.animMap.set(cfg.key, cfg);
      return cfg;
    },
  };

  readonly add = {
    image: (x: number, y: number, key: string, frame?: string | number) => {
      this.added.push(['image', key]);
      return chainableObject('image', [x, y, key, frame]);
    },
    tileSprite: (x: number, y: number, w: number, h: number, key: string) => {
      this.added.push(['tileSprite', key]);
      return chainableObject('tileSprite', [x, y, w, h, key]);
    },
  };

  /** The canvas behind a texture (throws if it is missing). */
  canvas(key: string): FakeCanvas {
    return this.textures.get(key).canvas;
  }

  /** Width and height of a texture's canvas. */
  size(key: string): [number, number] {
    const c = this.canvas(key);
    return [c.width, c.height];
  }
}

/** A chainable game object whose setters (setOrigin, setScale...) return itself. */
export function chainableObject(kind: string, args: unknown[]): Record<string, unknown> {
  const calls: [string, unknown[]][] = [];
  const target: Record<string, unknown> = { kind, args, calls };
  const proxy: Record<string, unknown> = new Proxy(target, {
    get(t, prop) {
      if (typeof prop !== 'string') return undefined;
      if (prop in t) return t[prop];
      return (...a: unknown[]) => {
        calls.push([prop, a]);
        return proxy;
      };
    },
    set(t, prop, value) {
      t[prop as string] = value;
      return true;
    },
  });
  return proxy;
}

