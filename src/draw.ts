import Phaser from 'phaser';

/* Small Canvas 2D drawing helpers shared by the art modules. */

export type C = CanvasRenderingContext2D;
export const OUT = '#1e293b';
export const TAU = Math.PI * 2;

/**
 * Draws a canvas texture once. `scale` draws it on a bigger canvas (w * scale by h * scale) with the same
 * drawing code, for sprites that are shown enlarged on menus. Show such a texture with baseScale(), which
 * gives the display scale that makes it the logical w by h size.
 */
export function tex(scene: Phaser.Scene, key: string, w: number, h: number, draw: (c: C) => void, scale = 1): void {
  if (scene.textures.exists(key)) return;
  const s = scale > 0 ? scale : 1;
  const t = scene.textures.createCanvas(key, Math.round(w * s), Math.round(h * s));
  if (!t) return;
  const c = t.getContext();
  c.lineJoin = 'round';
  c.lineCap = 'round';
  if (s !== 1) c.scale(s, s);
  draw(c);
  t.refresh();
  if (s !== 1) (t.customData as { hiScale?: number }).hiScale = s;
}

/** The display scale that shows a texture made with tex(..., scale) at its logical size (1 for normal textures). */
export function baseScale(scene: Phaser.Scene, key: string): number {
  if (!scene.textures.exists(key)) return 1;
  const s = (scene.textures.get(key).customData as { hiScale?: number }).hiScale;
  return typeof s === 'number' && s > 0 ? 1 / s : 1;
}

export function finish(c: C, fill: string, lw: number): void {
  c.fillStyle = fill;
  c.fill();
  if (lw > 0) {
    c.lineWidth = lw;
    c.strokeStyle = OUT;
    c.stroke();
  }
}
export function circle(c: C, x: number, y: number, r: number, fill: string, lw = 2.5): void {
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  finish(c, fill, lw);
}
export function ellipse(c: C, x: number, y: number, rx: number, ry: number, fill: string, lw = 2.5, rot = 0): void {
  c.beginPath();
  c.ellipse(x, y, rx, ry, rot, 0, TAU);
  finish(c, fill, lw);
}
/** Rounded-rectangle path. Uses arcTo instead of ctx.roundRect, which older tablets' browsers lack. */
export function roundRectPath(c: C, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  c.moveTo(x + rr, y);
  c.arcTo(x + w, y, x + w, y + h, rr);
  c.arcTo(x + w, y + h, x, y + h, rr);
  c.arcTo(x, y + h, x, y, rr);
  c.arcTo(x, y, x + w, y, rr);
  c.closePath();
}
export function rrect(c: C, x: number, y: number, w: number, h: number, r: number, fill: string, lw = 2.5): void {
  c.beginPath();
  roundRectPath(c, x, y, w, h, r);
  finish(c, fill, lw);
}
export function poly(c: C, pts: number[], fill: string, lw = 2.5): void {
  c.beginPath();
  c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.closePath();
  finish(c, fill, lw);
}
export function line(c: C, x1: number, y1: number, x2: number, y2: number, color: string, w: number): void {
  c.beginPath();
  c.moveTo(x1, y1);
  c.lineTo(x2, y2);
  c.strokeStyle = color;
  c.lineWidth = w;
  c.stroke();
}
export function rng(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function goldLink(c: C, x: number, y: number, rot: number, s = 1): void {
  c.beginPath();
  c.ellipse(x, y, 3.2 * s, 2.2 * s, rot, 0, TAU);
  c.fillStyle = '#facc15';
  c.fill();
  c.lineWidth = 1.2;
  c.strokeStyle = '#a16207';
  c.stroke();
}


export function star(c: C, cx: number, cy: number, outer: number, inner: number, fill: string, lw = 1.5): void {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? inner : outer;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.closePath();
  finish(c, fill, lw);
}


export function dirtTile(c: C, ox: number, base: string, dark: string, light: string): void {
  c.fillStyle = base;
  c.fillRect(ox, 0, 32, 32);
  c.fillStyle = light;
  c.fillRect(ox, 0, 32, 3);
  c.fillStyle = dark;
  const r = rng(ox + 7);
  for (let i = 0; i < 9; i++) {
    c.beginPath();
    c.arc(ox + 3 + r() * 26, 5 + r() * 24, 1.2 + r() * 1.8, 0, TAU);
    c.fill();
  }
  c.strokeStyle = dark;
  c.lineWidth = 1.5;
  c.beginPath();
  c.moveTo(ox + 6, 10);
  c.lineTo(ox + 12, 16);
  c.lineTo(ox + 9, 22);
  c.moveTo(ox + 22, 8);
  c.lineTo(ox + 26, 14);
  c.stroke();
  c.strokeStyle = 'rgba(0,0,0,0.25)';
  c.strokeRect(ox + 0.5, 0.5, 31, 31);
}

/** A cracked block that Captain Acorn's acorns can break. */
export function crackedTile(c: C, ox: number, base: string, dark: string): void {
  rrect(c, ox + 1, 1, 30, 30, 5, base, 2);
  c.strokeStyle = dark;
  c.lineWidth = 2.5;
  c.beginPath();
  c.moveTo(ox + 16, 2);
  c.lineTo(ox + 13, 11);
  c.lineTo(ox + 19, 16);
  c.lineTo(ox + 12, 24);
  c.lineTo(ox + 15, 30);
  c.moveTo(ox + 19, 16);
  c.lineTo(ox + 28, 19);
  c.moveTo(ox + 13, 11);
  c.lineTo(ox + 4, 9);
  c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.35)';
  c.fillRect(ox + 4, 3, 8, 3);
}

/** Where a sky's light comes from: a sun (or glow) at (x, y) of radius r, with a halo of radius `halo`. */
export interface SkyLight {
  x: number;
  y: number;
  r: number;
  /** Disc colour, and the glow colour as 'r,g,b'. */
  core: string;
  glow: string;
  halo: number;
  /** Strength of the glow at the centre (0..1). */
  glowAlpha?: number;
  /** A white-hot inner disc for very bright suns. */
  hot?: boolean;
}

const DEFAULT_SUN: SkyLight = { x: 820, y: 90, r: 42, core: '#fde047', glow: '254,240,138', halo: 110 };

export function gradientSky(c: C, top: string, bottom: string, sun: SkyLight = DEFAULT_SUN): void {
  const g = c.createLinearGradient(0, 0, 0, 540);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  c.fillStyle = g;
  c.fillRect(0, 0, 960, 540);
  const a = sun.glowAlpha ?? 1;
  const glow = c.createRadialGradient(sun.x, sun.y, sun.r * 0.25, sun.x, sun.y, sun.halo);
  glow.addColorStop(0, `rgba(${sun.glow},${a})`);
  glow.addColorStop(0.4, `rgba(${sun.glow},${a * 0.6})`);
  glow.addColorStop(1, `rgba(${sun.glow},0)`);
  c.fillStyle = glow;
  c.fillRect(sun.x - sun.halo, sun.y - sun.halo, sun.halo * 2, sun.halo * 2);
  circle(c, sun.x, sun.y, sun.r, sun.core, 0);
  if (sun.hot) circle(c, sun.x, sun.y, sun.r * 0.72, '#ffffff', 0);
}

/**
 * A sunburst where the sun hits the water surface at (sx, 0), with light rays fanning out from it.
 * Shared by the reef and the sunken ship so their rays always come from the visible light.
 */
export function surfaceSunburst(c: C, sx: number, ray: string): void {
  c.fillStyle = ray;
  for (const a of [-0.55, -0.25, 0.05, 0.32, 0.6]) {
    const w = 0.07;
    c.beginPath();
    c.moveTo(sx + Math.tan(a - w) * 30, 0);
    c.lineTo(sx + Math.tan(a + w) * 30, 0);
    c.lineTo(sx + Math.tan(a + w) * 560, 560);
    c.lineTo(sx + Math.tan(a - w) * 560, 560);
    c.closePath();
    c.fill();
  }
  const glow = c.createRadialGradient(sx, 0, 6, sx, 0, 170);
  glow.addColorStop(0, 'rgba(255,255,240,0.75)');
  glow.addColorStop(0.35, 'rgba(255,255,240,0.25)');
  glow.addColorStop(1, 'rgba(255,255,240,0)');
  c.fillStyle = glow;
  c.fillRect(sx - 170, 0, 340, 170);
  ellipse(c, sx, 2, 44, 10, 'rgba(255,255,255,0.85)', 0);
}

/** One soft cartoon cloud: merged puffs with a flat bottom and a little blue shading underneath. */
export function cloud(c: C, x: number, y: number, s: number, alpha = 0.95): void {
  const puffs: [number, number, number][] = [[-30, 4, 18], [-12, -8, 24], [12, -12, 26], [32, -2, 20], [46, 6, 14], [-42, 8, 12]];
  const shape = () => {
    c.beginPath();
    for (const [dx, dy, r] of puffs) {
      c.moveTo(x + (dx + r) * s, y + dy * s);
      c.arc(x + dx * s, y + dy * s, r * s, 0, TAU);
    }
    c.rect(x - 46 * s, y, 96 * s, 16 * s);
  };
  c.save();
  c.globalAlpha = alpha;
  shape();
  c.fillStyle = '#ffffff';
  c.fill();
  c.clip();
  c.fillStyle = 'rgba(186,215,240,0.7)';
  c.beginPath();
  c.ellipse(x + 2 * s, y + 18 * s, 60 * s, 14 * s, 0, 0, TAU);
  c.fill();
  c.restore();
}

export function clouds(c: C, seed: number): void {
  const r = rng(seed);
  for (let i = 0; i < 5; i++) {
    cloud(c, 90 + i * 190 + r() * 50, 60 + r() * 100, 0.7 + r() * 0.5);
  }
}

// ---------------------------------------------------------------- trees

export type Pt = { x: number; y: number };

export function quad(p0: Pt, p1: Pt, p2: Pt, t: number): Pt {
  const u = 1 - t;
  return { x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x, y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y };
}

/** A filled ribbon along a quadratic curve whose half-width is width(t). Used for trunks and palm fronds. */
export function ribbonPath(c: C, p0: Pt, p1: Pt, p2: Pt, width: (t: number) => number, steps = 16): void {
  const left: Pt[] = [];
  const right: Pt[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const p = quad(p0, p1, p2, t);
    const a = quad(p0, p1, p2, Math.max(0, t - 0.01));
    const b = quad(p0, p1, p2, Math.min(1, t + 0.01));
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const nx = -(b.y - a.y) / len;
    const ny = (b.x - a.x) / len;
    const w = width(t);
    left.push({ x: p.x + nx * w, y: p.y + ny * w });
    right.push({ x: p.x - nx * w, y: p.y - ny * w });
  }
  c.beginPath();
  c.moveTo(left[0].x, left[0].y);
  for (const p of left) c.lineTo(p.x, p.y);
  for (let i = right.length - 1; i >= 0; i--) c.lineTo(right[i].x, right[i].y);
  c.closePath();
}

export function groundShadow(c: C, x: number, ground: number, rx: number, ry: number): void {
  c.fillStyle = 'rgba(15,23,42,0.18)';
  c.beginPath();
  c.ellipse(x, ground, rx, ry, 0, 0, TAU);
  c.fill();
}

/**
 * A round, leafy cartoon tree standing on `ground`. The canopy is one merged silhouette (a single outline
 * around all the leaf clumps) with shading underneath, highlights on top and a little leaf texture.
 */
export function drawTree(c: C, x: number, ground: number, s: number, seed = 1): void {
  const r = rng(seed);
  groundShadow(c, x, ground, 46 * s, 8 * s);

  // Trunk: tapered, with a root flare and two branches reaching into the canopy.
  const top = ground - 64 * s;
  c.beginPath();
  c.moveTo(x - 17 * s, ground);
  c.quadraticCurveTo(x - 9 * s, ground - 6 * s, x - 8 * s, ground - 26 * s);
  c.lineTo(x - 6 * s, top + 8 * s);
  c.lineTo(x - 24 * s, top - 14 * s);
  c.lineTo(x - 17 * s, top - 19 * s);
  c.lineTo(x - 1 * s, top - 2 * s);
  c.lineTo(x + 15 * s, top - 20 * s);
  c.lineTo(x + 22 * s, top - 14 * s);
  c.lineTo(x + 6 * s, top + 8 * s);
  c.lineTo(x + 8 * s, ground - 26 * s);
  c.quadraticCurveTo(x + 9 * s, ground - 6 * s, x + 17 * s, ground);
  c.closePath();
  finish(c, '#a0522d', 2.5);
  // Bark: a shaded side and a few grain lines.
  c.fillStyle = 'rgba(69,26,3,0.3)';
  c.beginPath();
  c.moveTo(x + 2 * s, top + 8 * s);
  c.lineTo(x + 6 * s, top + 8 * s);
  c.lineTo(x + 8 * s, ground - 26 * s);
  c.quadraticCurveTo(x + 9 * s, ground - 6 * s, x + 15 * s, ground - 1);
  c.lineTo(x + 3 * s, ground - 1);
  c.closePath();
  c.fill();
  c.strokeStyle = 'rgba(69,26,3,0.45)';
  c.lineWidth = 1.5;
  for (const [dx, y0, y1] of [[-3, 0.25, 0.6], [1, 0.45, 0.85], [-1, 0.7, 0.95]] as const) {
    c.beginPath();
    c.moveTo(x + dx * s, top + (ground - top) * y0);
    c.lineTo(x + dx * s + 1, top + (ground - top) * y1);
    c.stroke();
  }

  // Canopy: overlapping leaf clumps merged into one shape.
  const cy = top - 30 * s;
  const lobes: [number, number, number][] = [
    [0, -22, 30], [-24, -12, 24], [24, -10, 24], [-36, 10, 24], [36, 12, 24],
    [-16, 18, 26], [18, 20, 26], [0, 2, 32],
  ];
  const canopy = () => {
    c.beginPath();
    for (const [dx, dy, rr] of lobes) {
      c.moveTo(x + dx * s + rr * s, cy + dy * s);
      c.arc(x + dx * s, cy + dy * s, rr * s, 0, TAU);
    }
  };
  // Outline pass (thick stroke), then fill on top so only the outer edge of the outline shows.
  canopy();
  c.strokeStyle = OUT;
  c.lineWidth = 5;
  c.stroke();
  canopy();
  c.fillStyle = '#22c55e';
  c.fill();
  c.save();
  canopy();
  c.clip();
  // Shade underneath, highlight on top.
  c.fillStyle = '#16a34a';
  c.beginPath();
  c.ellipse(x + 8 * s, cy + 34 * s, 64 * s, 26 * s, 0, 0, TAU);
  c.fill();
  c.fillStyle = 'rgba(134,239,172,0.55)';
  for (const [dx, dy, rr] of lobes) {
    if (dy > -5) continue;
    c.beginPath();
    c.arc(x + (dx - 5) * s, cy + (dy - 7) * s, rr * 0.42 * s, 0, TAU);
    c.fill();
  }
  // Leaf texture: little scalloped strokes.
  c.strokeStyle = 'rgba(21,128,61,0.75)';
  c.lineWidth = 2;
  for (let i = 0; i < 12; i++) {
    const lx = x + (r() * 2 - 1) * 46 * s;
    const ly = cy + (r() * 2 - 1) * 30 * s;
    c.beginPath();
    c.arc(lx, ly, 5 * s, 0.15 * Math.PI, 0.85 * Math.PI);
    c.stroke();
  }
  c.restore();
}

/** A palm tree with a curved, ringed trunk, drooping fronds and coconuts. lean is 1 (right) or -1 (left). */
export function drawPalm(c: C, x: number, ground: number, s: number, lean = 1): void {
  groundShadow(c, x + 10 * s * lean, ground, 40 * s, 7 * s);
  const base = { x, y: ground };
  const ctrl = { x: x + 34 * s * lean, y: ground - 70 * s };
  const crown = { x: x + 22 * s * lean, y: ground - 134 * s };

  // Trunk: tapers toward the top, with ring segments.
  ribbonPath(c, base, ctrl, crown, (t) => (10 - 5 * t) * s);
  finish(c, '#b7793e', 2.5);
  c.strokeStyle = 'rgba(92,51,23,0.55)';
  c.lineWidth = 2;
  for (let i = 1; i < 12; i++) {
    const t = i / 12;
    const p = quad(base, ctrl, crown, t);
    const w = (10 - 5 * t) * s;
    c.beginPath();
    c.moveTo(p.x - w, p.y - 2 * s);
    c.quadraticCurveTo(p.x, p.y + 3 * s, p.x + w, p.y - 2 * s);
    c.stroke();
  }

  const frond = (angleDeg: number, len: number, color: string) => {
    const a = (angleDeg * Math.PI) / 180;
    const L = len * s;
    const tip = { x: crown.x + Math.cos(a) * L, y: crown.y + Math.sin(a) * L + L * 0.45 };
    const mid = { x: crown.x + Math.cos(a) * L * 0.55, y: crown.y + Math.sin(a) * L * 0.55 - L * 0.25 };
    ribbonPath(c, crown, mid, tip, (t) => Math.sin(Math.PI * Math.min(1, t * 1.1)) * 9 * s + 0.5);
    finish(c, color, 2.5);
    // Midrib
    c.beginPath();
    c.moveTo(crown.x, crown.y);
    c.quadraticCurveTo(mid.x, mid.y, tip.x, tip.y);
    c.strokeStyle = 'rgba(20,83,45,0.7)';
    c.lineWidth = 1.5;
    c.stroke();
  };
  // Back fronds (darker) first, then front fronds.
  for (const a of [-150, -95, -30]) frond(a, 64, '#15803d');
  for (const a of [-178, -125, -62, 0, 25]) frond(a, 70, '#22c55e');
  // Coconuts
  for (const [dx, dy] of [[-6, 6], [5, 8], [0, 14]]) circle(c, crown.x + dx * s, crown.y + dy * s, 5.5 * s, '#78350f', 2);
  circle(c, crown.x - 7 * s, crown.y + 4 * s, 1.6 * s, 'rgba(255,255,255,0.4)', 0);
}

/** A feathered wing, up (f=0) or down (f=1), attached at the shoulder. */
export function featherWing(c: C, sx: number, sy: number, f: number, color: string, vein: string, span = 1): void {
  const dir = f === 0 ? -1 : 1;
  const tips: number[] = [];
  for (let i = 0; i < 4; i++) {
    const a = (f === 0 ? -1.9 : 1.9) + i * 0.32 * (f === 0 ? 1 : -1);
    tips.push(sx + Math.cos(a) * (15 - i * 1.5) * span, sy + Math.sin(a) * (15 - i * 1.5) * span);
  }
  const pts = [sx - 2, sy, ...tips, sx + 10 * span, sy + dir * 3];
  poly(c, pts, color, 2);
  for (let i = 0; i < 4; i++) line(c, sx + 1, sy + dir, tips[i * 2] * 0.7 + sx * 0.3, tips[i * 2 + 1] * 0.7 + sy * 0.3, vein, 1);
}


/*
 * Terrain edge variants. Every tileset sheet starts with five 32px frames (top, fill, one-way platform,
 * dirt, cracked). autoTiles() adds frames after them: the top and the fill once for each combination of
 * exposed sides (left, right, underside), with a dark rim along the open edges, rounded outer corners,
 * a cap that wraps over the corner on top tiles and a soft shadow under the lip, plus two extra fill
 * variants so big walls don't show a grid. LevelScene.createMap picks a frame from each tile's neighbours.
 */
export const EDGE_LEFT = 1;
export const EDGE_RIGHT = 2;
export const EDGE_UNDER = 4;
/** First top frame: frame TOP_EDGES + mask (mask 0..7 from the EDGE_ bits). */
export const TOP_EDGES = 5;
/** First fill frame: frame FILL_EDGES + mask. */
export const FILL_EDGES = 13;
/** Two more plain fill frames (nothing exposed) with different stains and pebbles. */
export const FILL_VARIANTS = [21, 22];
/** Total frames in a tileset sheet, and its width. */
export const TILE_FRAMES = 23;
export const TILESET_W = TILE_FRAMES * 32;

export interface EdgeStyle {
  /** The cap (grass, sand, ledge) colour that wraps over a corner, and a darker shade of it. */
  cap: string;
  capDark: string;
  /** Where the cap and its decorations end: the shadow under the lip starts here. */
  lip: number;
  /** Stain and pebble colours for the fill variants. */
  specks: string[];
  /** Draws the tileset's fill at x offset ox. Given, the fill variants are drawn with it (fresh pebbles, nails). */
  fill?: (ox: number) => void;
}

/** Rounded-rectangle path with a radius per corner (top-left, top-right, bottom-right, bottom-left). */
function cornerPath(c: C, x0: number, y0: number, x1: number, y1: number, r: [number, number, number, number]): void {
  c.beginPath();
  c.moveTo(x0 + r[0], y0);
  c.lineTo(x1 - r[1], y0);
  if (r[1]) c.arcTo(x1, y0, x1, y0 + r[1], r[1]);
  c.lineTo(x1, y1 - r[2]);
  if (r[2]) c.arcTo(x1, y1, x1 - r[2], y1, r[2]);
  c.lineTo(x0 + r[3], y1);
  if (r[3]) c.arcTo(x0, y1, x0, y1 - r[3], r[3]);
  c.lineTo(x0, y0 + r[0]);
  if (r[0]) c.arcTo(x0, y0, x0 + r[0], y0, r[0]);
  c.closePath();
}

function edgeFrame(c: C, frame: number, top: boolean, mask: number, s: EdgeStyle, variant: number, src = top ? 0 : 1): void {
  const sheet = c.canvas;
  const o = document.createElement('canvas');
  o.width = 32;
  o.height = 32;
  const g = o.getContext('2d')!;
  g.lineJoin = 'round';
  g.lineCap = 'round';
  const L = (mask & EDGE_LEFT) !== 0;
  const R = (mask & EDGE_RIGHT) !== 0;
  const U = (mask & EDGE_UNDER) !== 0;
  // Sides that aren't open sit outside the frame, so the rim only shows along the open ones.
  const x0 = L ? 0 : -8;
  const x1 = R ? 32 : 40;
  const y0 = top ? 0 : -8;
  const y1 = U ? 32 : 40;
  const rad = 7;
  const radii: [number, number, number, number] = [top && L ? rad : 0, top && R ? rad : 0, U && R ? rad : 0, U && L ? rad : 0];
  cornerPath(g, x0, y0, x1, y1, radii);
  g.save();
  g.clip();
  g.drawImage(sheet, src * 32, 0, 32, 32, 0, 0, 32, 32);
  if (!top || variant > 0) {
    // Stains and pebbles, different in every frame, so repeated fill doesn't read as a grid.
    const r = rng(frame * 97 + variant * 13 + 5);
    const n = 2 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) {
      const px = 4 + r() * 24;
      const py = (top ? s.lip + 6 : 3) + r() * (top ? 26 - s.lip - 6 : 26);
      g.globalAlpha = 0.2 + r() * 0.2;
      g.fillStyle = s.specks[i % s.specks.length];
      g.beginPath();
      g.ellipse(px, py, 1.4 + r() * 2.4, 1 + r() * 1.6, r() * 3, 0, TAU);
      g.fill();
    }
    g.globalAlpha = 1;
  }
  // Open sides and undersides fall into shade.
  if (L) {
    const sh = g.createLinearGradient(0, 0, 6, 0);
    sh.addColorStop(0, 'rgba(15,23,42,0.22)');
    sh.addColorStop(1, 'rgba(15,23,42,0)');
    g.fillStyle = sh;
    g.fillRect(0, top ? s.lip : 0, 6, 32);
  }
  if (R) {
    const sh = g.createLinearGradient(32, 0, 26, 0);
    sh.addColorStop(0, 'rgba(15,23,42,0.3)');
    sh.addColorStop(1, 'rgba(15,23,42,0)');
    g.fillStyle = sh;
    g.fillRect(26, top ? s.lip : 0, 6, 32);
  }
  if (U) {
    const sh = g.createLinearGradient(0, 32, 0, 24);
    sh.addColorStop(0, 'rgba(15,23,42,0.35)');
    sh.addColorStop(1, 'rgba(15,23,42,0)');
    g.fillStyle = sh;
    g.fillRect(0, 24, 32, 8);
  }
  if (top) {
    // A soft shadow under the lip of the cap.
    const sh = g.createLinearGradient(0, s.lip, 0, s.lip + 6);
    sh.addColorStop(0, 'rgba(15,23,42,0.28)');
    sh.addColorStop(1, 'rgba(15,23,42,0)');
    g.fillStyle = sh;
    g.fillRect(0, s.lip, 32, 6);
    // The cap wraps over an open corner and hangs a little way down the side.
    const drop = Math.min(s.lip + 6, U ? 24 : 30);
    for (const [open, x] of [[L, 0], [R, 27]] as const) {
      if (!open) continue;
      g.beginPath();
      roundRectPath(g, x, 0, 5, drop, 2.5);
      g.fillStyle = s.cap;
      g.fill();
      g.fillStyle = s.capDark;
      g.fillRect(x === 0 ? 4 : 27, 2, 1, drop - 4);
    }
    // A bright highlight along the top edge.
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.fillRect(L ? 4 : 0, 2, 32 - (L ? 4 : 0) - (R ? 4 : 0), 1.5);
  }
  // The dark outline rim on open edges (half the stroke is clipped away, leaving 2px inside).
  cornerPath(g, x0, y0, x1, y1, radii);
  g.lineWidth = 4;
  g.strokeStyle = OUT;
  g.stroke();
  g.restore();
  c.clearRect(frame * 32, 0, 32, 32);
  c.drawImage(o, frame * 32, 0);
}

/** Draws the edge and fill-variant frames after the first five frames of a tileset sheet. */
export function autoTiles(c: C, s: EdgeStyle): void {
  // Fresh fills first (seeded by their position), so the variants and the walls don't all match.
  const fills = s.fill ? FILL_VARIANTS : [1, 1];
  if (s.fill) for (const f of FILL_VARIANTS) s.fill(f * 32);
  for (let m = 0; m < 8; m++) {
    edgeFrame(c, TOP_EDGES + m, true, m, s, 0);
    edgeFrame(c, FILL_EDGES + m, false, m, s, 0, m === 0 ? 1 : fills[m % 2]);
  }
  edgeFrame(c, FILL_VARIANTS[0], false, 0, s, 1, fills[0]);
  edgeFrame(c, FILL_VARIANTS[1], false, 0, s, 2, fills[1]);
}
