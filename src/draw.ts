import Phaser from 'phaser';

/* Small Canvas 2D drawing helpers shared by the art modules. */

export type C = CanvasRenderingContext2D;
export const OUT = '#1e293b';
export const TAU = Math.PI * 2;

export function tex(scene: Phaser.Scene, key: string, w: number, h: number, draw: (c: C) => void): void {
  if (scene.textures.exists(key)) return;
  const t = scene.textures.createCanvas(key, w, h);
  if (!t) return;
  const c = t.getContext();
  c.lineJoin = 'round';
  c.lineCap = 'round';
  draw(c);
  t.refresh();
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

export function gradientSky(c: C, top: string, bottom: string): void {
  const g = c.createLinearGradient(0, 0, 0, 540);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  c.fillStyle = g;
  c.fillRect(0, 0, 960, 540);
  const sun = c.createRadialGradient(820, 90, 10, 820, 90, 110);
  sun.addColorStop(0, 'rgba(254,240,138,1)');
  sun.addColorStop(0.4, 'rgba(254,240,138,0.6)');
  sun.addColorStop(1, 'rgba(254,240,138,0)');
  c.fillStyle = sun;
  c.fillRect(700, 0, 260, 220);
  circle(c, 820, 90, 42, '#fde047', 0);
}

export function clouds(c: C, seed: number): void {
  const r = rng(seed);
  c.fillStyle = 'rgba(255,255,255,0.9)';
  for (let i = 0; i < 6; i++) {
    const x = 60 + i * 150 + r() * 60;
    const y = 50 + r() * 110;
    for (let j = 0; j < 4; j++) {
      c.beginPath();
      c.ellipse(x + j * 22, y + (j % 2) * -8, 26, 16, 0, 0, TAU);
      c.fill();
    }
  }
}
