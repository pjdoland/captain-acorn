import Phaser from 'phaser';
import { HERO_KINDS, type HeroKind } from './heroes';

/*
 * Placeholder art, drawn with the Canvas 2D API at startup. Every texture key used by the game
 * is created here, so swapping in real sprites later only means loading images with the same keys.
 */

type C = CanvasRenderingContext2D;
const OUT = '#1e293b';
const TAU = Math.PI * 2;

function tex(scene: Phaser.Scene, key: string, w: number, h: number, draw: (c: C) => void): void {
  if (scene.textures.exists(key)) return;
  const t = scene.textures.createCanvas(key, w, h);
  if (!t) return;
  const c = t.getContext();
  c.lineJoin = 'round';
  c.lineCap = 'round';
  draw(c);
  t.refresh();
}

function finish(c: C, fill: string, lw: number): void {
  c.fillStyle = fill;
  c.fill();
  if (lw > 0) {
    c.lineWidth = lw;
    c.strokeStyle = OUT;
    c.stroke();
  }
}
function circle(c: C, x: number, y: number, r: number, fill: string, lw = 2.5): void {
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  finish(c, fill, lw);
}
function ellipse(c: C, x: number, y: number, rx: number, ry: number, fill: string, lw = 2.5, rot = 0): void {
  c.beginPath();
  c.ellipse(x, y, rx, ry, rot, 0, TAU);
  finish(c, fill, lw);
}
/** Rounded-rectangle path. Uses arcTo instead of ctx.roundRect, which older tablets' browsers lack. */
function roundRectPath(c: C, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  c.moveTo(x + rr, y);
  c.arcTo(x + w, y, x + w, y + h, rr);
  c.arcTo(x + w, y + h, x, y + h, rr);
  c.arcTo(x, y + h, x, y, rr);
  c.arcTo(x, y, x + w, y, rr);
  c.closePath();
}
function rrect(c: C, x: number, y: number, w: number, h: number, r: number, fill: string, lw = 2.5): void {
  c.beginPath();
  roundRectPath(c, x, y, w, h, r);
  finish(c, fill, lw);
}
function poly(c: C, pts: number[], fill: string, lw = 2.5): void {
  c.beginPath();
  c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.closePath();
  finish(c, fill, lw);
}
function line(c: C, x1: number, y1: number, x2: number, y2: number, color: string, w: number): void {
  c.beginPath();
  c.moveTo(x1, y1);
  c.lineTo(x2, y2);
  c.strokeStyle = color;
  c.lineWidth = w;
  c.stroke();
}
function rng(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function goldLink(c: C, x: number, y: number, rot: number, s = 1): void {
  c.beginPath();
  c.ellipse(x, y, 3.2 * s, 2.2 * s, rot, 0, TAU);
  c.fillStyle = '#facc15';
  c.fill();
  c.lineWidth = 1.2;
  c.strokeStyle = '#a16207';
  c.stroke();
}

// ---------------------------------------------------------------- heroes

const LOOK: Record<HeroKind, { armor: string; light: string; fur: string; furLight: string; visor: string }> = {
  acorn: { armor: '#3b82f6', light: '#93c5fd', fur: '#b5651d', furLight: '#e9b384', visor: '#67e8f9' },
  dog: { armor: '#ef4444', light: '#fca5a5', fur: '#d6a565', furLight: '#f5deb3', visor: '#fde047' },
  cat: { armor: '#a855f7', light: '#d8b4fe', fur: '#f59e0b', furLight: '#fde68a', visor: '#4ade80' },
};

function helmet(c: C, x: number, y: number, r: number, color: string): void {
  c.beginPath();
  c.arc(x, y, r, Math.PI * 1.02, Math.PI * 1.98);
  c.closePath();
  finish(c, color, 2.5);
}

function drawHero(c: C, kind: HeroKind, f: number): void {
  const L = LOOK[kind];
  // Tails (behind everything)
  if (kind === 'acorn') {
    c.beginPath();
    c.moveTo(16, 36);
    c.quadraticCurveTo(-1, 35, 4, 19);
    c.quadraticCurveTo(8, 2, 21, 7);
    c.quadraticCurveTo(12, 13, 14, 22);
    c.quadraticCurveTo(16, 30, 20, 32);
    c.closePath();
    finish(c, L.fur, 2.5);
    c.beginPath();
    c.moveTo(10, 30);
    c.quadraticCurveTo(5, 20, 12, 11);
    c.strokeStyle = L.furLight;
    c.lineWidth = 3;
    c.stroke();
  } else if (kind === 'dog') {
    ellipse(c, 10, 27, 3.5, 8, L.fur, 2.5, f ? -0.9 : -0.4);
  } else {
    const tail = () => {
      c.beginPath();
      c.moveTo(16, 35);
      c.quadraticCurveTo(2, 36, 5, 22);
      c.quadraticCurveTo(7, 13, f ? 2 : 4, 8);
    };
    tail();
    c.strokeStyle = OUT;
    c.lineWidth = 7;
    c.stroke();
    tail();
    c.strokeStyle = L.fur;
    c.lineWidth = 4;
    c.stroke();
  }
  // Jetpack
  if (kind === 'acorn') {
    rrect(c, 9, 22, 9, 15, 3, '#94a3b8');
    rrect(c, 10, 36, 7, 4, 1, '#475569', 1.5);
  }
  // Legs
  const s = f ? 4 : 0;
  rrect(c, 17 - s, 37, 8, 10, 3, '#475569');
  rrect(c, 27 + s, 37, 8, 10, 3, '#475569');
  // Body armor
  rrect(c, 14, 21, 24, 19, 8, L.armor);
  rrect(c, 18, 25, 10, 6, 3, L.light, 0);
  circle(c, 33, 35, 1.5, '#1e3a8a', 0);
  circle(c, 19, 35, 1.5, '#1e3a8a', 0);
  // Arm
  if (kind === 'acorn') {
    rrect(c, 30, 28, 14, 7, 3, '#64748b');
    circle(c, 44, 31.5, 2, '#0f172a', 0);
  } else if (kind === 'dog') {
    rrect(c, 30, 29, 10, 7, 3, '#94a3b8');
    poly(c, [40, 29, 45, 30, 40, 32], '#e2e8f0', 1.5);
    poly(c, [40, 33, 45, 35, 40, 36], '#e2e8f0', 1.5);
  } else {
    rrect(c, 30, 29, 9, 7, 3, L.light);
    circle(c, 40, 32, 3.5, L.fur, 2);
  }
  // Head
  if (kind === 'acorn') {
    poly(c, [23, 9, 24, 1, 30, 7], L.fur);
    poly(c, [31, 6, 35, 1, 38, 8], L.fur);
    circle(c, 31, 15, 10, L.fur);
    ellipse(c, 36, 19, 6.5, 4.5, L.furLight, 0);
    helmet(c, 31, 15, 11, L.armor);
    rrect(c, 29, 10, 13, 6, 3, L.visor, 2);
    rrect(c, 31, 11, 4, 2, 1, '#ffffff', 0);
    circle(c, 41.5, 18, 2, '#3f1d0b', 0);
  } else if (kind === 'dog') {
    circle(c, 30, 15, 10, L.fur);
    ellipse(c, 39, 19, 7, 5, L.furLight, 2);
    circle(c, 45, 17, 2.5, '#111827', 0);
    helmet(c, 30, 15, 11, L.armor);
    rrect(c, 28, 10, 12, 6, 3, L.visor, 2);
    rrect(c, 30, 11, 4, 2, 1, '#ffffff', 0);
    ellipse(c, 24, 18, 4, 8, '#7c4a1e', 2, 0.35);
  } else {
    poly(c, [21, 11, 22, 1, 29, 6], L.fur);
    poly(c, [33, 6, 39, 0, 41, 11], L.fur);
    poly(c, [24, 8, 24.5, 4, 27, 6], '#f9a8d4', 0);
    circle(c, 31, 15, 10, L.fur);
    ellipse(c, 37, 19, 5, 4, L.furLight, 0);
    poly(c, [39, 17, 42, 17, 40.5, 19], '#ec4899', 0);
    line(c, 39, 20, 47, 18, OUT, 1);
    line(c, 39, 21, 47, 22, OUT, 1);
    helmet(c, 31, 15, 11, L.armor);
    rrect(c, 29, 10, 13, 6, 3, L.visor, 2);
    rrect(c, 31, 11, 4, 2, 1, '#ffffff', 0);
  }
  // Captain Acorn's golden chain necklace
  if (kind === 'acorn') {
    for (let i = 0; i <= 6; i++) {
      const a = Math.PI * (0.15 + (i / 6) * 0.7);
      goldLink(c, 26 + Math.cos(a) * 9, 21 + Math.sin(a) * 6, i % 2 ? Math.PI / 2 : 0, 0.8);
    }
  }
}

// ---------------------------------------------------------------- enemies

function drawBabyCroc(c: C, armored: boolean, f: number): void {
  const G = '#22c55e';
  const D = '#15803d';
  poly(c, [2, 18, 14, 12, 14, 22], G);
  rrect(c, 13 + (f ? 2 : 0), 19, 6, 8, 2, D);
  rrect(c, 27 - (f ? 2 : 0), 19, 6, 8, 2, D);
  ellipse(c, 21, 17, 12, 7, G);
  circle(c, 15, 10.5, 2.5, D, 0);
  circle(c, 21, 10, 2.5, D, 0);
  circle(c, 27, 10.5, 2.5, D, 0);
  rrect(c, 26, 9, 20, 11, 5, G);
  c.fillStyle = '#ffffff';
  for (const x of [31, 35, 39, 43]) {
    c.beginPath();
    c.moveTo(x, 19);
    c.lineTo(x + 2.5, 19);
    c.lineTo(x + 1.2, 22.5);
    c.closePath();
    c.fill();
  }
  circle(c, 44, 12, 1.2, OUT, 0);
  circle(c, 31, 8, 4, '#ffffff', 2);
  circle(c, 32, 8.5, 2, armored ? '#ef4444' : '#111827', 0);
  if (armored) {
    c.beginPath();
    c.arc(31, 8, 6.5, Math.PI, TAU);
    c.closePath();
    finish(c, '#9ca3af', 2);
    rrect(c, 10, 6, 20, 6, 3, '#cbd5e1', 2);
    for (const x of [14, 20, 26]) circle(c, x, 9, 1.2, '#64748b', 0);
  }
}

function drawPigeon(c: C, f: number): void {
  poly(c, [3, 17, 11, 15, 11, 21, 2, 24], '#64748b', 2);
  line(c, 17, 25, 16, 31, '#f97316', 2);
  line(c, 22, 25, 23, 31, '#f97316', 2);
  ellipse(c, 18, 19, 11, 8, '#94a3b8');
  c.globalAlpha = 0.85;
  ellipse(c, 26, 15, 5, 5, '#10b981', 0);
  c.globalAlpha = 1;
  circle(c, 30, 11, 7, '#64748b');
  poly(c, [36, 9, 42, 12, 36, 14], '#f97316', 1.5);
  circle(c, 32, 9, 2.6, '#ef4444', 1);
  circle(c, 32.5, 8.5, 0.8, '#ffffff', 0);
  if (f === 0) {
    poly(c, [11, 17, 25, 17, 14, 2], '#e2e8f0');
    line(c, 14, 15, 15, 7, '#94a3b8', 1.5);
  } else {
    poly(c, [11, 18, 25, 18, 16, 31], '#e2e8f0');
    line(c, 15, 20, 16, 27, '#94a3b8', 1.5);
  }
}

// ---------------------------------------------------------------- bosses

function drawTurkey(c: C, tired: boolean): void {
  const cols = ['#ef4444', '#f97316', '#facc15', '#22c55e', '#3b82f6', '#a855f7'];
  for (let i = 0; i < 9; i++) {
    const a = (-175 + i * 18) * (Math.PI / 180);
    ellipse(c, 50 + Math.cos(a) * 34, 74 + Math.sin(a) * 34, 26, 8, cols[i % cols.length], 2.5, a);
    circle(c, 50 + Math.cos(a) * 54, 74 + Math.sin(a) * 54, 3, '#e5e7eb', 1.5);
  }
  rrect(c, 50, 100, 8, 22, 3, '#f59e0b');
  rrect(c, 70, 100, 8, 22, 3, '#f59e0b');
  poly(c, [44, 124, 54, 116, 64, 124], '#f59e0b', 2);
  poly(c, [64, 124, 74, 116, 84, 124], '#f59e0b', 2);
  circle(c, 62, 80, 32, '#b45309');
  ellipse(c, 70, 90, 20, 16, '#d6a35c', 0);
  for (let i = 0; i < 5; i++) circle(c, 50 + i * 7, 62 + (i % 2) * 3, 1.8, '#78350f', 0);
  ellipse(c, 54, 82, 16, 11, '#92400e', 2.5, 0.35);
  line(c, 44, 80, 62, 88, '#78350f', 2);
  rrect(c, 80, 34, 18, 42, 8, '#a8a29e');
  line(c, 82, 50, 96, 50, '#78716c', 2);
  line(c, 82, 60, 96, 60, '#78716c', 2);
  circle(c, 92, 34, 15, '#78716c');
  line(c, 88, 20, 84, 7, '#334155', 3);
  circle(c, 84, 6, 4, '#ef4444', 2);
  if (tired) {
    poly(c, [104, 28, 122, 32, 104, 36], '#fbbf24', 2);
    poly(c, [104, 40, 118, 47, 104, 44], '#fbbf24', 2);
  } else {
    poly(c, [104, 29, 122, 37, 104, 44], '#fbbf24', 2);
  }
  ellipse(c, 106, 54, 5, 10, '#dc2626');
  circle(c, 96, 30, 6.5, '#ffffff');
  if (tired) {
    line(c, 92, 26, 100, 34, OUT, 2.5);
    line(c, 100, 26, 92, 34, OUT, 2.5);
  } else {
    circle(c, 97, 30, 3.5, '#ef4444', 0);
    line(c, 88, 21, 103, 25, OUT, 4);
  }
}

function drawBigCroc(c: C, mode: 'normal' | 'open' | 'tired'): void {
  const G = '#16a34a';
  const D = '#166534';
  poly(c, [4, 74, 62, 52, 62, 94], G);
  rrect(c, 58, 84, 18, 22, 6, D);
  rrect(c, 112, 84, 18, 22, 6, D);
  for (let x = 50; x <= 120; x += 14) poly(c, [x, 46, x + 7, 32, x + 14, 46], D, 2);
  ellipse(c, 92, 70, 52, 30, G);
  ellipse(c, 98, 84, 38, 10, '#86efac', 0);
  // Stolen gold chains around his neck
  for (let r = 0; r < 3; r++) {
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const x = 118 + t * 26;
      const y = 50 + r * 8 + Math.sin(t * Math.PI) * 10;
      goldLink(c, x, y, i % 2 ? Math.PI / 2 : 0, 1);
    }
  }
  const open = mode === 'open';
  if (open) {
    ellipse(c, 162, 64, 28, 10, '#b91c1c', 2);
    rrect(c, 132, 70, 58, 14, 7, G);
    c.fillStyle = '#ffffff';
    for (let x = 140; x < 186; x += 8) {
      c.beginPath();
      c.moveTo(x, 70);
      c.lineTo(x + 3, 63);
      c.lineTo(x + 6, 70);
      c.fill();
    }
  } else {
    rrect(c, 132, 58, 60, 14, 7, G);
  }
  rrect(c, 130, 34, 64, open ? 22 : 26, 12, G);
  c.fillStyle = '#ffffff';
  const ty = open ? 56 : 60;
  for (let x = 138; x < 188; x += 8) {
    c.beginPath();
    c.moveTo(x, ty);
    c.lineTo(x + 3, ty + 6);
    c.lineTo(x + 6, ty);
    c.fill();
  }
  circle(c, 186, 40, 2, OUT, 0);
  circle(c, 180, 40, 2, OUT, 0);
  // Crown
  poly(c, [136, 30, 139, 13, 147, 23, 154, 9, 161, 23, 169, 13, 172, 30], '#facc15');
  circle(c, 154, 24, 2.5, '#ef4444', 1);
  if (mode === 'tired') {
    c.save();
    c.translate(154, 44);
    c.rotate(0.35);
    rrect(c, -16, -2, 32, 10, 4, '#111827');
    c.restore();
    circle(c, 147, 38, 5, '#ffffff', 2);
    circle(c, 161, 38, 5, '#ffffff', 2);
    line(c, 145, 36, 149, 40, OUT, 1.5);
    line(c, 159, 36, 163, 40, OUT, 1.5);
    ellipse(c, 176, 74, 5, 8, '#f472b6', 2);
  } else {
    rrect(c, 138, 32, 32, 12, 4, '#111827');
    line(c, 142, 35, 148, 35, '#64748b', 2);
    line(c, 156, 35, 162, 35, '#64748b', 2);
  }
}

// ---------------------------------------------------------------- tiles

function brick(c: C, ox: number): void {
  c.fillStyle = '#c2410c';
  c.fillRect(ox, 0, 32, 32);
  c.fillStyle = '#7c2d12';
  for (let y = 0; y < 32; y += 8) {
    c.fillRect(ox, y + 7, 32, 1);
    const off = (y / 8) % 2 ? 8 : 0;
    for (let x = off; x < 32; x += 16) c.fillRect(ox + x, y, 1, 7);
  }
}

function tilesWorld1(c: C): void {
  brick(c, 0);
  c.fillStyle = '#e2e8f0';
  c.fillRect(0, 0, 32, 8);
  c.fillStyle = '#94a3b8';
  c.fillRect(0, 8, 32, 3);
  c.fillStyle = '#f8fafc';
  c.fillRect(0, 0, 32, 2);
  brick(c, 32);
  // girder platform
  c.fillStyle = '#f59e0b';
  c.fillRect(64, 0, 32, 12);
  c.fillStyle = '#1f2937';
  for (let x = 0; x < 32; x += 8) {
    c.beginPath();
    c.moveTo(64 + x, 12);
    c.lineTo(64 + x + 4, 12);
    c.lineTo(64 + x + 8, 4);
    c.lineTo(64 + x + 4, 4);
    c.fill();
  }
  c.fillStyle = '#b45309';
  c.fillRect(64, 0, 32, 3);
  c.fillRect(64, 12, 32, 2);
  dirtTile(c, 96, '#c08457', '#8b5a2b', '#e0a872');
}

function dirtTile(c: C, ox: number, base: string, dark: string, light: string): void {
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

function tilesWorld2(c: C): void {
  const soil = (ox: number) => {
    c.fillStyle = '#92400e';
    c.fillRect(ox, 0, 32, 32);
    const r = rng(ox + 3);
    for (let i = 0; i < 5; i++) {
      c.fillStyle = i % 2 ? '#78350f' : '#a8a29e';
      c.beginPath();
      c.ellipse(ox + 4 + r() * 24, 4 + r() * 24, 2.5, 1.8, 0, 0, TAU);
      c.fill();
    }
  };
  soil(0);
  c.fillStyle = '#16a34a';
  c.fillRect(0, 0, 32, 11);
  c.fillStyle = '#4ade80';
  c.fillRect(0, 0, 32, 8);
  c.fillStyle = '#16a34a';
  for (let x = 2; x < 32; x += 6) {
    c.beginPath();
    c.moveTo(x, 11);
    c.lineTo(x + 3, 15);
    c.lineTo(x + 6, 11);
    c.fill();
  }
  soil(32);
  rrect(c, 65, 1, 30, 12, 6, '#3b82f6', 2);
  rrect(c, 69, 3, 20, 3, 1.5, '#93c5fd', 0);
  dirtTile(c, 96, '#fcd34d', '#d97706', '#fef3c7');
}

// ---------------------------------------------------------------- backgrounds

function gradientSky(c: C, top: string, bottom: string): void {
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

function clouds(c: C, seed: number): void {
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

function skyline(c: C, seed: number, color: string, win: string, minH: number, maxH: number, base: number, litChance: number): void {
  const r = rng(seed);
  let x = 0;
  while (x < 940) {
    const w = 60 + Math.floor(r() * 70);
    const h = minH + r() * (maxH - minH);
    const bw = Math.min(w, 960 - x);
    c.fillStyle = color;
    c.fillRect(x, base - h, bw, h + 60);
    if (r() < 0.3) c.fillRect(x + bw / 2 - 3, base - h - 24, 6, 24);
    for (let wy = base - h + 12; wy < base - 10; wy += 22) {
      for (let wx = x + 10; wx < x + bw - 14; wx += 18) {
        c.fillStyle = r() < litChance ? win : 'rgba(255,255,255,0.12)';
        c.fillRect(wx, wy, 9, 12);
      }
    }
    x += bw + 6 + Math.floor(r() * 18);
  }
}

function schoolScene(c: C): void {
  // trees
  const tree = (x: number, s: number) => {
    rrect(c, x - 6 * s, 420 - 50 * s, 12 * s, 60 * s, 4, '#92400e', 2);
    circle(c, x, 420 - 70 * s, 34 * s, '#22c55e', 2);
    circle(c, x - 22 * s, 420 - 52 * s, 24 * s, '#16a34a', 2);
    circle(c, x + 22 * s, 420 - 52 * s, 24 * s, '#16a34a', 2);
  };
  tree(80, 1.1);
  tree(210, 0.9);
  // school
  rrect(c, 330, 250, 320, 190, 4, '#dc2626', 3);
  poly(c, [320, 255, 490, 190, 660, 255], '#7f1d1d', 3);
  rrect(c, 455, 150, 70, 110, 4, '#ef4444', 3);
  poly(c, [445, 155, 490, 110, 535, 155], '#7f1d1d', 3);
  circle(c, 490, 190, 20, '#f8fafc', 3);
  line(c, 490, 190, 490, 178, OUT, 3);
  line(c, 490, 190, 499, 194, OUT, 3);
  for (let i = 0; i < 4; i++) {
    rrect(c, 350 + i * 80, 280, 46, 40, 4, '#bfdbfe', 3);
    rrect(c, 350 + i * 80, 345, 46, 40, 4, '#bfdbfe', 3);
  }
  rrect(c, 465, 370, 50, 70, 6, '#7c2d12', 3);
  tree(760, 1.2);
  tree(890, 0.85);
  // fence
  c.fillStyle = '#f8fafc';
  for (let x = 0; x < 960; x += 24) c.fillRect(x, 400, 10, 40);
  c.fillRect(0, 410, 960, 6);
  c.fillRect(0, 428, 960, 6);
}

// ---------------------------------------------------------------- items

function heartPath(c: C, x: number, y: number, s: number): void {
  c.beginPath();
  c.moveTo(x, y + 6 * s);
  c.bezierCurveTo(x, y + 2 * s, x - 3 * s, y - 2 * s, x - 6 * s, y - 2 * s);
  c.bezierCurveTo(x - 11 * s, y - 2 * s, x - 11 * s, y + 4 * s, x - 11 * s, y + 4 * s);
  c.bezierCurveTo(x - 11 * s, y + 8 * s, x - 6 * s, y + 12 * s, x, y + 16 * s);
  c.bezierCurveTo(x + 6 * s, y + 12 * s, x + 11 * s, y + 8 * s, x + 11 * s, y + 4 * s);
  c.bezierCurveTo(x + 11 * s, y + 4 * s, x + 11 * s, y - 2 * s, x + 6 * s, y - 2 * s);
  c.bezierCurveTo(x + 3 * s, y - 2 * s, x, y + 2 * s, x, y + 6 * s);
  c.closePath();
}

function star(c: C, cx: number, cy: number, outer: number, inner: number, fill: string, lw = 1.5): void {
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

// ---------------------------------------------------------------- entry point

export function generateArt(scene: Phaser.Scene): void {
  for (const kind of HERO_KINDS) {
    for (const f of [0, 1]) tex(scene, `${kind}-${f}`, 48, 48, (c) => drawHero(c, kind, f));
  }
  for (const f of [0, 1]) {
    tex(scene, `crocb-${f}`, 48, 28, (c) => drawBabyCroc(c, false, f));
    tex(scene, `croca-${f}`, 48, 28, (c) => drawBabyCroc(c, true, f));
    tex(scene, `pigeon-${f}`, 44, 34, (c) => drawPigeon(c, f));
  }
  tex(scene, 'turkey', 128, 128, (c) => drawTurkey(c, false));
  tex(scene, 'turkey-tired', 128, 128, (c) => drawTurkey(c, true));
  tex(scene, 'bigcroc', 200, 110, (c) => drawBigCroc(c, 'normal'));
  tex(scene, 'bigcroc-open', 200, 110, (c) => drawBigCroc(c, 'open'));
  tex(scene, 'bigcroc-tired', 200, 110, (c) => drawBigCroc(c, 'tired'));

  tex(scene, 'tiles1', 128, 32, tilesWorld1);
  tex(scene, 'tiles2', 128, 32, tilesWorld2);

  tex(scene, 'sky1', 960, 540, (c) => gradientSky(c, '#38bdf8', '#e0f2fe'));
  tex(scene, 'far1', 960, 540, (c) => {
    clouds(c, 11);
    skyline(c, 5, 'rgba(165,180,252,0.75)', 'rgba(224,231,255,0.9)', 140, 280, 470, 0.5);
  });
  tex(scene, 'near1', 960, 540, (c) => skyline(c, 9, '#6d72c3', '#fde68a', 80, 190, 450, 0.35));
  tex(scene, 'sky2', 960, 540, (c) => gradientSky(c, '#7dd3fc', '#fef9c3'));
  tex(scene, 'far2', 960, 540, (c) => {
    clouds(c, 21);
    ellipse(c, 150, 470, 260, 120, '#86efac', 0);
    ellipse(c, 560, 480, 320, 140, '#86efac', 0);
    ellipse(c, 900, 470, 240, 120, '#86efac', 0);
  });
  tex(scene, 'near2', 960, 540, schoolScene);

  tex(scene, 'chain', 30, 26, (c) => {
    for (let i = 0; i <= 9; i++) {
      const t = i / 9;
      goldLink(c, 4 + t * 22, 4 + Math.sin(t * Math.PI) * 13, i % 2 ? Math.PI / 2 : 0, 1.05);
    }
    circle(c, 15, 21, 4, '#fde047', 1.5);
  });
  tex(scene, 'heart', 26, 24, (c) => {
    heartPath(c, 13, 4, 1.1);
    finish(c, '#ef4444', 2.5);
    c.fillStyle = 'rgba(255,255,255,0.7)';
    c.beginPath();
    c.ellipse(8, 7, 2.5, 1.8, -0.5, 0, TAU);
    c.fill();
  });
  tex(scene, 'heart-empty', 26, 24, (c) => {
    heartPath(c, 13, 4, 1.1);
    c.fillStyle = 'rgba(30,41,59,0.55)';
    c.fill();
    c.lineWidth = 2;
    c.strokeStyle = '#cbd5e1';
    c.stroke();
  });
  tex(scene, 'fuel', 22, 28, (c) => {
    rrect(c, 3, 5, 16, 21, 4, '#f97316');
    rrect(c, 7, 1, 8, 5, 2, '#64748b', 2);
    poly(c, [12, 9, 7, 17, 11, 17, 9, 23, 15, 14, 11, 14], '#fde047', 1);
  });
  tex(scene, 'acorn', 16, 18, (c) => {
    ellipse(c, 8, 11, 5.5, 6, '#d4a373', 1.5);
    c.beginPath();
    c.arc(8, 8, 6.5, Math.PI, TAU);
    c.closePath();
    finish(c, '#78350f', 1.5);
    line(c, 8, 1.5, 9, 0, '#78350f', 2);
  });
  tex(scene, 'egg', 18, 22, (c) => {
    ellipse(c, 9, 12, 7, 9, '#f1f5f9', 2);
    rrect(c, 2, 10, 14, 4, 1, '#94a3b8', 1);
    circle(c, 9, 6, 1.2, '#ef4444', 0);
  });
  tex(scene, 'puff', 16, 16, (c) => {
    const g = c.createRadialGradient(8, 8, 0, 8, 8, 8);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 16, 16);
  });
  tex(scene, 'spark', 10, 10, (c) => circle(c, 5, 5, 4, '#ffffff', 0));
  tex(scene, 'star', 16, 16, (c) => star(c, 8, 8, 7, 3, '#fde047'));
  tex(scene, 'flag-off', 32, 64, (c) => {
    rrect(c, 13, 4, 5, 58, 2, '#cbd5e1', 2);
    poly(c, [18, 6, 31, 12, 18, 20], '#9ca3af', 2);
    rrect(c, 7, 58, 17, 6, 2, '#64748b', 2);
  });
  tex(scene, 'flag-on', 32, 64, (c) => {
    rrect(c, 13, 4, 5, 58, 2, '#cbd5e1', 2);
    poly(c, [18, 6, 31, 12, 18, 20], '#22c55e', 2);
    circle(c, 22, 13, 3, '#78350f', 0);
    rrect(c, 7, 58, 17, 6, 2, '#64748b', 2);
  });
  tex(scene, 'goal', 48, 96, (c) => {
    rrect(c, 20, 8, 7, 84, 3, '#e5e7eb', 2.5);
    circle(c, 23.5, 7, 5.5, '#facc15', 2);
    rrect(c, 27, 12, 20, 28, 4, '#facc15', 2.5);
    star(c, 37, 26, 8, 3.5, '#ffffff', 1.5);
    rrect(c, 10, 88, 28, 8, 3, '#64748b', 2);
  });
  tex(scene, 'tramp', 64, 22, (c) => {
    line(c, 10, 10, 6, 21, '#334155', 4);
    line(c, 54, 10, 58, 21, '#334155', 4);
    rrect(c, 2, 4, 60, 10, 5, '#2563eb', 2.5);
    rrect(c, 6, 2, 52, 7, 3.5, '#ef4444', 2);
  });
  tex(scene, 'laser', 32, 32, (c) => {
    c.fillStyle = 'rgba(239,68,68,0.35)';
    c.fillRect(9, 0, 14, 32);
    c.fillStyle = 'rgba(248,113,113,0.85)';
    c.fillRect(13, 0, 6, 32);
    c.fillStyle = '#fee2e2';
    c.fillRect(15, 0, 2, 32);
  });
  tex(scene, 'laser-base', 36, 14, (c) => {
    rrect(c, 2, 2, 32, 11, 4, '#475569', 2);
    circle(c, 18, 7, 3, '#ef4444', 0);
  });
  tex(scene, 'sign', 44, 50, (c) => {
    rrect(c, 19, 26, 6, 24, 2, '#92400e', 2);
    rrect(c, 2, 2, 40, 32, 7, '#fbbf24', 2.5);
    rrect(c, 6, 6, 32, 24, 5, '#fef3c7', 0);
  });
  tex(scene, 'lock', 28, 32, (c) => {
    c.beginPath();
    c.arc(14, 13, 7, Math.PI, TAU);
    c.strokeStyle = OUT;
    c.lineWidth = 6;
    c.stroke();
    c.strokeStyle = '#cbd5e1';
    c.lineWidth = 3;
    c.stroke();
    rrect(c, 4, 13, 20, 16, 4, '#facc15', 2.5);
    circle(c, 14, 20, 2.5, OUT, 0);
  });
}

export function createAnims(scene: Phaser.Scene): void {
  const a = scene.anims;
  for (const kind of HERO_KINDS) {
    if (!a.exists(`${kind}-run`)) {
      a.create({ key: `${kind}-run`, frames: [{ key: `${kind}-0` }, { key: `${kind}-1` }], frameRate: 10, repeat: -1 });
    }
  }
  const pairs: [string, string, number][] = [
    ['crocb-walk', 'crocb', 6],
    ['croca-walk', 'croca', 6],
    ['pigeon-fly', 'pigeon', 8],
  ];
  for (const [key, base, rate] of pairs) {
    if (!a.exists(key)) a.create({ key, frames: [{ key: `${base}-0` }, { key: `${base}-1` }], frameRate: rate, repeat: -1 });
  }
}
