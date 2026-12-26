import Phaser from 'phaser';
import { HERO_KINDS, type HeroKind } from './heroes';
import { type C, OUT, TAU, tex, finish, circle, ellipse, rrect, poly, line, rng, goldLink, star, dirtTile, crackedTile, gradientSky, clouds, drawTree, featherWing, roundRectPath, autoTiles, TILESET_W } from './draw';
import { generateWorldArt, createWorldAnims } from './artWorlds';
import { generateSceneArt } from './artScenes';
import { generateUiArt } from './artUi';
import { shade, shadeEllipse, googly, brow, cheek, tongue, spiralEye, wobblyMouth, ouchEye, grit, sweat, dangerHalo } from './artKit';
import { generateFreedArt } from './artFreed';

/*
 * Placeholder art, drawn with the Canvas 2D API at startup. Every texture key used by the game
 * is created here, so swapping in real sprites later only means loading images with the same keys.
 */

// ---------------------------------------------------------------- heroes

const LOOK: Record<HeroKind, { armor: string; light: string; fur: string; furLight: string; visor: string }> = {
  acorn: { armor: '#3b82f6', light: '#93c5fd', fur: '#b5651d', furLight: '#e9b384', visor: '#67e8f9' },
  // Dog's suit leans orange, so he doesn't match the red robot crabs.
  dog: { armor: '#f26b1d', light: '#fdba74', fur: '#d6a565', furLight: '#f5deb3', visor: '#fde047' },
  cat: { armor: '#a855f7', light: '#d8b4fe', fur: '#f59e0b', furLight: '#fde68a', visor: '#4ade80' },
};

/** Hero suit colors as numbers, for tints and particles. */
export const HERO_COLOR: Record<HeroKind, number> = { acorn: 0x3b82f6, dog: 0xf26b1d, cat: 0xa855f7 };

/** Hex color with an alpha, as an rgba() string. */
function withAlpha(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

function helmet(c: C, x: number, y: number, r: number, color: string): void {
  c.beginPath();
  c.arc(x, y, r, Math.PI * 1.02, Math.PI * 1.98);
  c.closePath();
  finish(c, color, 2.5);
  // shine
  c.beginPath();
  c.arc(x, y, r - 3, Math.PI * 1.2, Math.PI * 1.45);
  c.strokeStyle = 'rgba(255,255,255,0.55)';
  c.lineWidth = 2;
  c.stroke();
}

/** Captain Acorn's helmet: a scaly acorn cap with a stem on top and a metal rim band. */
function acornCap(c: C, x: number, y: number, r: number): void {
  // stem
  c.save();
  c.translate(x + 1, y - r + 1);
  c.rotate(0.3);
  rrect(c, -1.8, -6, 3.6, 7, 1.6, '#6b3a12', 2);
  c.restore();
  const dome = () => {
    c.beginPath();
    c.arc(x, y, r, Math.PI * 1.0, Math.PI * 2.0);
    c.closePath();
  };
  dome();
  finish(c, '#b47c3e', 0);
  // crosshatched scales, clipped to the cap
  c.save();
  dome();
  c.clip();
  c.fillStyle = 'rgba(60,30,8,0.25)';
  c.fillRect(x - r, y - 4, r * 2, 4);
  c.strokeStyle = 'rgba(91,52,19,0.85)';
  c.lineWidth = 0.9;
  for (let d = -r * 2; d < r * 2; d += 3.8) {
    c.beginPath();
    c.moveTo(x + d - r, y - r - 1);
    c.lineTo(x + d + r, y + 1);
    c.moveTo(x + d + r, y - r - 1);
    c.lineTo(x + d - r, y + 1);
    c.stroke();
  }
  // a light fleck on each scale
  for (let row = 0; row < 4; row++) {
    for (let col = -4; col <= 4; col++) {
      circle(c, x + col * 3.8 + (row % 2 ? 1.9 : 0), y - 4.5 - row * 2.6, 0.75, '#e0b77a', 0);
    }
  }
  c.restore();
  dome();
  c.lineWidth = 2.5;
  c.strokeStyle = OUT;
  c.stroke();
  // shine
  c.beginPath();
  c.arc(x, y, r - 3, Math.PI * 1.2, Math.PI * 1.42);
  c.strokeStyle = 'rgba(255,240,210,0.6)';
  c.lineWidth = 2;
  c.stroke();
  // metal rim band with rivets
  rrect(c, x - r - 1.5, y - 3.2, r * 2 + 3, 4.6, 2.2, '#cbd5e1', 2);
  line(c, x - r + 1, y - 2.2, x + r - 1, y - 2.2, 'rgba(255,255,255,0.8)', 0.9);
  for (const rx of [x - r + 2.5, x - r / 2, x + 1]) circle(c, rx, y - 0.9, 0.8, '#64748b', 0);
}

export type Pose = 'run' | 'jump' | 'fall' | 'hurt' | 'idle' | 'blink' | 'cheer' | 'fidget';

type Face = 'focus' | 'wide' | 'ouch' | 'open' | 'shut' | 'happy';

/** One cartoon eye behind the visor glass. */
function eye(c: C, x: number, y: number, r: number, face: Face, lid: string): void {
  if (face === 'shut') {
    c.beginPath();
    c.arc(x, y - 1.2, r * 0.85, Math.PI * 0.2, Math.PI * 0.8);
    c.strokeStyle = OUT;
    c.lineWidth = 1.6;
    c.stroke();
    return;
  }
  if (face === 'happy') {
    c.beginPath();
    c.arc(x, y + 1.6, r * 0.85, Math.PI * 1.15, Math.PI * 1.85);
    c.strokeStyle = OUT;
    c.lineWidth = 1.8;
    c.stroke();
    return;
  }
  if (face === 'ouch') return;
  const wide = face === 'wide';
  const er = wide ? r * 1.12 : r;
  circle(c, x, y, er, '#ffffff', 1.2);
  const pr = wide ? er * 0.38 : er * 0.55;
  const px = x + (wide ? 0.2 : er * 0.3);
  circle(c, px, y + 0.2, pr, '#1e1b4b', 0);
  circle(c, px - pr * 0.35, y - pr * 0.4, pr * 0.42, '#ffffff', 0);
  if (face === 'focus') {
    // a determined lid across the top of the eye
    c.save();
    c.beginPath();
    c.arc(x, y, er, 0, TAU);
    c.clip();
    c.beginPath();
    c.moveTo(x - er - 1, y - er * 0.15);
    c.lineTo(x + er + 1, y - er * 0.65);
    c.lineTo(x + er + 1, y - er - 1);
    c.lineTo(x - er - 1, y - er - 1);
    c.closePath();
    c.fillStyle = lid;
    c.fill();
    c.restore();
    line(c, x - er + 0.3, y - er * 0.15, x + er - 0.3, y - er * 0.62, OUT, 1.2);
  }
}

/** Squeezed-shut "ouch" eyes: > < */
function ouchEyes(c: C, x1: number, x2: number, y: number): void {
  c.strokeStyle = OUT;
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(x1 - 2, y - 2.2);
  c.lineTo(x1 + 1.6, y);
  c.lineTo(x1 - 2, y + 2.2);
  c.moveTo(x2 + 2, y - 2.2);
  c.lineTo(x2 - 1.6, y);
  c.lineTo(x2 + 2, y + 2.2);
  c.stroke();
}

/** Eyes behind a see-through visor strip. */
function visorFace(c: C, vx: number, vy: number, L: (typeof LOOK)[HeroKind], face: Face, glass: boolean): void {
  const ey = vy + 4.6;
  if (face === 'ouch') ouchEyes(c, vx + 5, vx + 10.8, ey);
  else {
    eye(c, vx + 5, ey, 2.7, face, L.fur);
    eye(c, vx + 10.8, ey, 3.1, face, L.fur);
  }
  if (!glass) return;
  rrect(c, vx, vy, 15.5, 9.2, 4, withAlpha(L.visor, 0.45), 2);
  line(c, vx + 13, vy + 1.8, vx + 11.6, vy + 4.2, 'rgba(255,255,255,0.85)', 1.2);
  line(c, vx + 2.5, vy + 2, vx + 5, vy + 2, 'rgba(255,255,255,0.7)', 1.2);
}

/** A small smile on the muzzle: a buck tooth for Acorn, a tongue tip for Dog, a little w for Cat. */
function mouth(c: C, kind: HeroKind, x: number, y: number, face: Face): void {
  c.strokeStyle = OUT;
  c.lineWidth = 1.3;
  if (face === 'happy') {
    // big open cheer smile
    c.beginPath();
    c.moveTo(x - 3.2, y - 1.2);
    c.quadraticCurveTo(x, y - 0.2, x + 3.2, y - 1.2);
    c.quadraticCurveTo(x + 2.4, y + 4.2, x, y + 4.2);
    c.quadraticCurveTo(x - 2.4, y + 4.2, x - 3.2, y - 1.2);
    c.closePath();
    finish(c, '#7f1d1d', 1.2);
    ellipse(c, x + 0.4, y + 3, 1.6, 1, '#fb7185', 0);
    if (kind === 'acorn') rrect(c, x - 1, y - 1, 2, 2, 0.5, '#ffffff', 0.8);
    return;
  }
  if (kind === 'cat') {
    c.beginPath();
    c.moveTo(x - 2.4, y - 0.6);
    c.quadraticCurveTo(x - 1.2, y + 1.6, x, y);
    c.quadraticCurveTo(x + 1.2, y + 1.6, x + 2.4, y - 0.6);
    c.stroke();
    return;
  }
  if (kind === 'dog') ellipse(c, x + 0.6, y + 1.6, 1.5, 1.3, '#fb7185', 0.9);
  c.beginPath();
  c.arc(x, y - 2.2, 2.8, Math.PI * 0.18, Math.PI * 0.82);
  c.strokeStyle = OUT;
  c.lineWidth = 1.3;
  c.stroke();
  if (kind === 'acorn') rrect(c, x - 0.9, y + 0.3, 1.8, 2, 0.5, '#ffffff', 0.8);
}

/** An arm from the shoulder at an angle (radians), with a fist or paw on the end. */
function arm(c: C, x: number, y: number, ang: number, len: number, color: string, hand: string): void {
  c.save();
  c.translate(x, y);
  c.rotate(ang);
  rrect(c, -3.5, -3.5, len + 3.5, 7, 3.5, color);
  circle(c, len + 1, 0, 3.4, hand, 2);
  c.restore();
}

function faceFor(kind: HeroKind, pose: Pose): Face {
  switch (pose) {
    case 'run': return 'focus';
    case 'jump':
    case 'fall': return 'wide';
    case 'hurt': return 'ouch';
    case 'blink': return 'shut';
    case 'cheer': return 'happy';
    case 'fidget': return kind === 'dog' ? 'happy' : 'shut';
    default: return 'open';
  }
}

/** The hero itself, before the outline and keyline pass. */
function heroFigure(c: C, kind: HeroKind, f: number, scuba: boolean, pose: Pose): void {
  if (pose === 'hurt') {
    // Knocked back: the whole hero tips over, with a sweat drop and a little star.
    c.save();
    c.translate(24, 30);
    c.rotate(-0.35);
    c.translate(-24, -30);
    heroBody(c, kind, 1, scuba, 'run', 'ouch');
    c.restore();
    c.beginPath();
    c.moveTo(43, 1);
    c.quadraticCurveTo(48, 8, 43, 10);
    c.quadraticCurveTo(38, 8, 43, 1);
    finish(c, '#7dd3fc', 1.5);
    star(c, 39, 30, 5, 2, '#fde047', 1);
    return;
  }
  heroBody(c, kind, f, scuba, pose, faceFor(kind, pose));
}

function heroBody(c: C, kind: HeroKind, f: number, scuba: boolean, pose: Pose, face: Face): void {
  const L = LOOK[kind];
  const still = pose === 'idle' || pose === 'blink' || pose === 'fidget';
  const cheer = pose === 'cheer';
  // Tails (behind everything)
  if (kind === 'acorn') {
    // A huge bushy S-curve tail that sweeps up over his head.
    const flick = pose === 'fidget' ? 2 : f ? 1 : 0;
    c.beginPath();
    c.moveTo(18, 38);
    c.quadraticCurveTo(-1, 40, 1, 26);
    c.quadraticCurveTo(2, 17, 9, 13);
    c.quadraticCurveTo(14, 10, 10, 5);
    c.quadraticCurveTo(14, -1 - flick, 23, 0 - flick);
    c.quadraticCurveTo(28, 1 - flick, 26, 5 - flick);
    c.quadraticCurveTo(22, 3, 19, 6);
    c.quadraticCurveTo(23, 13, 15, 19);
    c.quadraticCurveTo(9, 23, 11, 29);
    c.quadraticCurveTo(13, 33, 21, 33);
    c.closePath();
    finish(c, L.fur, 2.5);
    // fur tufts and a light streak
    c.beginPath();
    c.moveTo(6, 32);
    c.quadraticCurveTo(3, 22, 10, 17);
    c.moveTo(13, 6);
    c.quadraticCurveTo(16, 2, 22, 3);
    c.strokeStyle = L.furLight;
    c.lineWidth = 2.5;
    c.stroke();
    c.beginPath();
    c.moveTo(4, 24);
    c.lineTo(1.5, 22);
    c.moveTo(7, 15);
    c.lineTo(5, 12.5);
    c.moveTo(15, 2);
    c.lineTo(14, -0.5);
    c.strokeStyle = OUT;
    c.lineWidth = 1.5;
    c.stroke();
  } else if (kind === 'dog') {
    // A wagging tail: the tip swings between frames.
    const tip: [number, number] =
      pose === 'fidget' ? [12, 12] : pose === 'jump' ? [4, 24] : pose === 'fall' ? [4, 15] :
      still || cheer ? [5, 18] : f ? [9, 15] : [3, 21];
    const tail = () => {
      c.beginPath();
      c.moveTo(15, 32);
      c.quadraticCurveTo(tip[0] + 1, 30, tip[0], tip[1]);
    };
    tail();
    c.strokeStyle = OUT;
    c.lineWidth = 8;
    c.stroke();
    tail();
    c.strokeStyle = L.fur;
    c.lineWidth = 5;
    c.stroke();
    circle(c, tip[0], tip[1], 2.6, L.furLight, 2);
  } else {
    // A tall question-mark tail.
    const wig = pose === 'fidget' ? 2 : f ? 1.5 : 0;
    const tail = () => {
      c.beginPath();
      c.moveTo(18, 35);
      c.quadraticCurveTo(5, 35, 6, 24);
      c.quadraticCurveTo(7, 15, 5 - wig, 9);
      c.quadraticCurveTo(3 - wig, 1, 10 - wig, 1);
      c.quadraticCurveTo(16 - wig, 1, 15 - wig, 7);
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
  // Cheering: the back arm goes up too (behind the body).
  if (cheer) arm(c, 18, 26, -Math.PI * 0.72, 13, kind === 'cat' ? L.light : '#64748b', kind === 'cat' ? L.fur : '#94a3b8');
  // Air tank (scuba) or jetpack
  if (scuba) {
    rrect(c, 7, 19, 9, 19, 4, '#facc15');
    rrect(c, 9, 15, 5, 5, 1.5, '#64748b', 1.5);
  } else if (kind === 'acorn') {
    rrect(c, 9, 22, 9, 15, 3, '#94a3b8');
    rrect(c, 10, 36, 7, 4, 1, '#475569', 1.5);
  }
  // Legs: running stride, tucked up when jumping, dangling apart when falling, together when standing.
  const lw = kind === 'dog' ? 9 : kind === 'cat' ? 7 : 8;
  const legs: [number, number, number][] =
    pose === 'jump' ? [[16, 34, 8], [28, 33, 8]] :
    pose === 'fall' ? [[12, 37, 10], [32, 37, 10]] :
    cheer ? [[14, 37, 10], [29, 37, 10]] :
    still ? [[18, 37, 10], [25, 37, 10]] :
    [[17 - (f ? 4 : 0), 37, 10], [27 + (f ? 4 : 0), 37, 10]];
  for (const [lx, ly, lh] of legs) rrect(c, lx, ly, lw, lh, 3, '#475569');
  for (const [lx, ly, lh] of legs) line(c, lx + 2.2, ly + 2, lx + 2.2, ly + lh - 3, 'rgba(255,255,255,0.25)', 1.5);
  if (scuba) {
    for (const [lx, ly, lh] of legs) poly(c, [lx - 2, ly + lh - 3, lx + lw + 1, ly + lh - 3, lx + lw + 3, ly + lh, lx - 4, ly + lh], '#f97316', 1.5);
  }
  // Body armor: Dog is stocky, Cat is slim.
  const [bx, by, bw, bh, br] =
    kind === 'dog' ? [12, 20, 27, 21, 9] : kind === 'cat' ? [16, 22, 20, 18, 7] : [14, 21, 24, 19, 8];
  rrect(c, bx, by, bw, bh, br, L.armor);
  // armor shading: darker along the bottom
  c.save();
  c.beginPath();
  roundRectPath(c, bx + 1, by + 1, bw - 2, bh - 2, br - 1);
  c.clip();
  c.fillStyle = 'rgba(15,23,42,0.22)';
  c.fillRect(bx, by + bh - 7, bw + 2, 8);
  c.restore();
  rrect(c, bx + 4, by + 4, Math.round(bw * 0.42), 6, 3, L.light, 0);
  circle(c, bx + bw - 5, by + bh - 5, 1.5, '#1e3a8a', 0);
  circle(c, bx + 5, by + bh - 5, 1.5, '#1e3a8a', 0);
  // Arm (raised a little when jumping, more when falling)
  const ay = pose === 'jump' ? -3 : pose === 'fall' ? -7 : still ? 1 : 0;
  const ax = bx + bw - 8;
  if (cheer) {
    // front arm thrown up (behind the head, so the fist pokes out above the face)
    arm(c, ax + 2, 26, -Math.PI * 0.24, 17, kind === 'cat' ? L.light : '#64748b', kind === 'cat' ? L.fur : '#94a3b8');
  } else if (pose === 'fidget' && kind !== 'dog') {
    // drawn after the head (below)
  } else if (kind === 'acorn') {
    rrect(c, ax, 28 + ay, 14, 7, 3, '#64748b');
    circle(c, ax + 14, 31.5 + ay, 2, '#0f172a', 0);
  } else if (kind === 'dog') {
    rrect(c, ax, 29 + ay, 10, 7, 3, '#94a3b8');
    poly(c, [ax + 10, 29 + ay, ax + 15, 30 + ay, ax + 10, 32 + ay], '#e2e8f0', 1.5);
    poly(c, [ax + 10, 33 + ay, ax + 15, 35 + ay, ax + 10, 36 + ay], '#e2e8f0', 1.5);
  } else {
    rrect(c, ax, 29 + ay, 9, 7, 3, L.light);
    circle(c, ax + 10, 32 + ay, 3.5, L.fur, 2);
  }
  // Head
  let mx = 37;
  const glass = !scuba;
  if (kind === 'acorn') {
    poly(c, [19, 11, 17, 2, 25, 6], L.fur);
    poly(c, [20, 9, 19.5, 5, 22.5, 6.5], '#f9a8d4', 0);
    circle(c, 31, 15, 10, L.fur);
    ellipse(c, 36, 19.5, 6.5, 4.5, L.furLight, 0);
    acornCap(c, 31, 15, 12);
    circle(c, 42, 18.5, 2, '#3f1d0b', 0);
    visorFace(c, 28, 8.4, L, face, glass);
    mx = 37.5;
  } else if (kind === 'dog') {
    circle(c, 30, 15, 10, L.fur);
    ellipse(c, 39, 19, 7, 5, L.furLight, 2);
    circle(c, 45, 17, 2.5, '#111827', 0);
    helmet(c, 30, 15, 11, L.armor);
    visorFace(c, 27, 8.4, L, face, glass);
    // big floppy ear hanging out from under the helmet (flops with the stride)
    const flop = pose === 'jump' || pose === 'fall' ? -0.15 : f ? 0.25 : 0.4;
    ellipse(c, 22.5, 21, 5.5, 10, '#7c4a1e', 2.5, flop);
    ellipse(c, 23.5, 22, 2.5, 6.5, '#9a6232', 0, flop);
    mx = 40;
  } else {
    poly(c, [21, 13, 21, -1, 29, 6], L.fur);
    poly(c, [33, 6, 40, -1, 41, 13], L.fur);
    poly(c, [23, 9, 23, 3, 26.5, 6.5], '#f9a8d4', 0);
    poly(c, [36, 6, 39, 2, 39.3, 8], '#f9a8d4', 0);
    circle(c, 31, 15, 10, L.fur);
    ellipse(c, 37, 19.5, 5, 4, L.furLight, 0);
    poly(c, [39.5, 17.6, 42.5, 17.6, 41, 19.4], '#ec4899', 0);
    line(c, 40, 20.5, 47, 18.5, OUT, 1);
    line(c, 40, 21.5, 47, 22.5, OUT, 1);
    helmet(c, 31, 15, 11, L.armor);
    visorFace(c, 28, 8.4, L, face, glass);
    mx = 39;
  }
  // Scuba mask and air hose
  if (scuba) {
    c.beginPath();
    c.moveTo(13, 18);
    c.quadraticCurveTo(14, 4, 28, 6);
    c.strokeStyle = OUT;
    c.lineWidth = 3;
    c.stroke();
    rrect(c, kind === 'dog' ? 25.5 : 26.5, 7.4, 18, 11.5, 5, 'rgba(186,230,253,0.45)', 2.5);
    line(c, kind === 'dog' ? 40.5 : 41.5, 9.2, kind === 'dog' ? 39 : 40, 12, 'rgba(255,255,255,0.9)', 1.4);
    c.beginPath();
    c.moveTo(14, 22);
    c.quadraticCurveTo(21, 28, 29, 23);
    c.strokeStyle = '#1e293b';
    c.lineWidth = 3;
    c.stroke();
    circle(c, 30, 22.5, 2.8, '#334155', 1.5);
  }
  mouth(c, kind, mx, 21.6, face);
  // Fidget: Acorn nibbles an acorn, Cat licks her paw.
  if (pose === 'fidget' && kind !== 'dog') {
    arm(c, ax, 29, -Math.PI * 0.28, 9, kind === 'cat' ? L.light : '#64748b', kind === 'cat' ? L.fur : '#94a3b8');
    if (kind === 'acorn') {
      ellipse(c, mx + 2.5, 23.5, 2.6, 3, '#b45309', 1.5);
      c.beginPath();
      c.arc(mx + 2.5, 22.2, 2.9, Math.PI, TAU);
      c.closePath();
      finish(c, '#78350f', 1.5);
    } else {
      ellipse(c, mx + 0.6, 23.2, 1.3, 1.6, '#fb7185', 0.9);
    }
  }
  // Captain Acorn's golden chain necklace
  if (kind === 'acorn') {
    for (let i = 0; i <= 6; i++) {
      const a = Math.PI * (0.15 + (i / 6) * 0.7);
      goldLink(c, 26 + Math.cos(a) * 9, 21 + Math.sin(a) * 6, i % 2 ? Math.PI / 2 : 0, 0.8);
    }
  }
}

/** A thin white rim light along the top edges of the figure (just inside the outline). */
function rimLight(c: C, w: number, h: number, s: number): void {
  const img = c.getImageData(0, 0, w, h);
  const d = img.data;
  const a = (x: number, y: number) => (y < 0 ? 0 : d[(y * w + x) * 4 + 3]);
  const near = Math.round(3 * s);
  const far = Math.round(4 * s);
  const hit: number[] = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (a(x, y) > 250 && a(x, y - near) > 200 && a(x, y - far) < 40) hit.push((y * w + x) * 4);
    }
  }
  for (const i of hit) {
    d[i] += (255 - d[i]) * 0.5;
    d[i + 1] += (255 - d[i + 1]) * 0.5;
    d[i + 2] += (255 - d[i + 2]) * 0.5;
  }
  c.putImageData(img, 0, 0);
}

/** A copy of the figure's silhouette in one flat color. */
function silhouette(src: HTMLCanvasElement, color: string): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = src.width;
  out.height = src.height;
  const o = out.getContext('2d')!;
  o.drawImage(src, 0, 0);
  o.globalCompositeOperation = 'source-in';
  o.fillStyle = color;
  o.fillRect(0, 0, out.width, out.height);
  return out;
}

/** Stamps a silhouette all around, which grows it outward by r pixels. */
function grow(o: C, sil: HTMLCanvasElement, r: number): void {
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    o.drawImage(sil, Math.cos(a) * r, Math.sin(a) * r);
    o.drawImage(sil, Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5);
  }
}

const KEYLINE = '#fff3d6';

/**
 * Draws a hero into a 48x48 area. The figure is drawn slightly smaller than the frame, then given a heavy
 * dark outline, a cream keyline outside it and a white rim light, so heroes pop on dark levels too.
 * Works on a scaled canvas too (for hi-res copies): the passes run at the canvas's own resolution.
 */
export function drawHero(c: C, kind: HeroKind, f: number, scuba = false, pose: Pose = 'run'): void {
  const m = c.getTransform();
  const s = Math.max(1, Math.hypot(m.a, m.b));
  const size = Math.ceil(48 * s);
  const fig = document.createElement('canvas');
  fig.width = fig.height = size;
  const g = fig.getContext('2d', { willReadFrequently: true })!;
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.scale(s, s);
  g.translate(24, 47.5);
  g.scale(0.93, 0.93);
  g.translate(-24, -47.5);
  heroFigure(g, kind, f, scuba, pose);
  rimLight(g, size, size, s);
  const out = document.createElement('canvas');
  out.width = out.height = size;
  const o = out.getContext('2d')!;
  grow(o, silhouette(fig, KEYLINE), 2.6 * s);
  grow(o, silhouette(fig, OUT), 1.1 * s);
  o.drawImage(fig, 0, 0);
  c.save();
  c.setTransform(1, 0, 0, 1, m.e, m.f);
  c.drawImage(out, 0, 0);
  c.restore();
}

/** The round badge that pops up over a hero's head when you switch to them. */
function drawHeroBadge(c: C, kind: HeroKind): void {
  const L = LOOK[kind];
  circle(c, 16, 16, 13, '#fff3d6', 0);
  circle(c, 16, 16, 11.5, L.armor, 2.5);
  c.beginPath();
  c.arc(16, 16, 8.5, Math.PI * 1.15, Math.PI * 1.5);
  c.strokeStyle = 'rgba(255,255,255,0.6)';
  c.lineWidth = 2;
  c.stroke();
  if (kind === 'acorn') {
    ellipse(c, 16, 18.5, 4.5, 5, '#c08040', 1.5);
    c.beginPath();
    c.arc(16, 15.5, 5.5, Math.PI, TAU);
    c.closePath();
    finish(c, '#78350f', 1.5);
    line(c, 16, 10, 17, 7.5, OUT, 1.8);
  } else if (kind === 'dog') {
    c.save();
    c.translate(16, 16);
    c.rotate(-0.6);
    rrect(c, -5, -1.6, 10, 3.2, 1.5, '#ffffff', 0);
    for (const [bx, by] of [[-5, -2], [-5, 2], [5, -2], [5, 2]]) circle(c, bx, by, 2.2, '#ffffff', 0);
    c.restore();
  } else {
    ellipse(c, 16, 19, 4, 3.3, '#ffffff', 0);
    for (const [px, py] of [[10.5, 14.5], [14, 11.5], [18, 11.5], [21.5, 14.5]]) circle(c, px, py, 1.8, '#ffffff', 0);
  }
}

// ---------------------------------------------------------------- enemies

function drawBabyCroc(c: C, armored: boolean, f: number): void {
  // Yellow-olive with an orange bandana, so it stands out from green grass.
  const G = '#bcc23a';
  const D = '#7c8420';
  const B = '#fef3c7';
  // curved, tapering tail
  c.beginPath();
  c.moveTo(14, 13);
  c.quadraticCurveTo(4, 12, 1, 6);
  c.quadraticCurveTo(5, 18, 14, 22);
  c.closePath();
  finish(c, G, 2);
  // stubby legs with claws
  for (const lx of [13 + (f ? 2 : 0), 27 - (f ? 2 : 0)]) {
    rrect(c, lx, 18, 7, 9, 3, D, 2);
    line(c, lx + 1, 26.5, lx + 7, 26.5, '#f8fafc', 1.2);
  }
  // body with a pale belly, a darker underside and a highlight
  ellipse(c, 21, 16, 12, 8, G);
  c.save();
  c.beginPath();
  c.ellipse(21, 16, 12, 8, 0, 0, TAU);
  c.clip();
  c.fillStyle = B;
  c.fillRect(8, 19, 26, 6);
  c.restore();
  shadeEllipse(c, 21, 16, 12, 8, 0.7);
  // back ridges
  for (const x of [13, 18, 23]) poly(c, [x - 2.5, 9.5, x, 5.5, x + 2.5, 9.5], D, 1.2);
  if (armored) {
    for (const [x, w] of [[10, 8], [18, 7]]) rrect(c, x, 7, w, 6, 2, '#cbd5e1', 1.8);
    for (const x of [14, 21.5]) circle(c, x, 10, 1, '#64748b', 0);
  }
  // orange bandana knotted at the back of the neck
  poly(c, [24, 12, 18.5, 8.5, 19.5, 14], '#ea580c', 1.3);
  poly(c, [24, 13, 19, 18, 21.5, 12], '#ea580c', 1.3);
  rrect(c, 23, 8, 7, 13, 3, '#f97316', 1.6);
  circle(c, 26.5, 11, 0.9, '#fff7ed', 0);
  circle(c, 26.5, 16.5, 0.9, '#fff7ed', 0);
  // head and snout
  rrect(c, 28, 9, 18, 11, 5, G);
  shade(c, () => {
    c.beginPath();
    roundRectPath(c, 28, 9, 18, 11, 5);
  }, 28, 9, 18, 11, 0.65);
  ellipse(c, 43, 10.5, 3, 2.2, G, 1.5);
  circle(c, 44, 10, 0.9, OUT, 0);
  // cheeky grin with a tongue poking out
  tongue(c, 41, 17, 3.2, 5, 1.1);
  c.beginPath();
  c.moveTo(31, 16.5);
  c.quadraticCurveTo(38, 19.5, 45, 15.5);
  c.strokeStyle = OUT;
  c.lineWidth = 1.5;
  c.stroke();
  c.fillStyle = '#ffffff';
  c.strokeStyle = OUT;
  c.lineWidth = 0.8;
  for (const x of [33, 36.5]) {
    c.beginPath();
    c.moveTo(x, 17.4);
    c.lineTo(x + 2.4, 17.9);
    c.lineTo(x + 1.2, 20);
    c.closePath();
    c.fill();
    c.stroke();
  }
  cheek(c, 37, 14, 2.6, 1.6);
  if (armored) {
    // a little robot cap with the googly eye bulging out in front of it
    c.beginPath();
    c.arc(31, 8, 7, Math.PI, TAU);
    c.closePath();
    finish(c, '#9ca3af', 2);
    line(c, 26, 5, 29, 2.5, 'rgba(255,255,255,0.6)', 1.2);
  }
  // big googly eye on top of the head
  googly(c, 32, 7.5, 4.8, 0.5, 0.2, 1.8);
  brow(c, 32.5, 2.2, 7, 0.8, 1.4);
}

function drawPigeon(c: C, f: number): void {
  // tail fan
  poly(c, [12, 17, 2, 14, 1, 20, 3, 25, 12, 22], '#64748b', 2);
  line(c, 10, 19, 3, 19, '#475569', 1);
  // legs
  line(c, 18, 25, 17, 31, '#f97316', 2);
  line(c, 23, 25, 24, 31, '#f97316', 2);
  // plump teardrop body
  const body = () => {
    c.beginPath();
    c.moveTo(10, 19);
    c.quadraticCurveTo(14, 9, 27, 11);
    c.quadraticCurveTo(35, 15, 31, 23);
    c.quadraticCurveTo(21, 30, 10, 19);
    c.closePath();
  };
  body();
  finish(c, '#94a3b8', 2.5);
  ellipse(c, 23, 22, 7, 3.5, '#cbd5e1', 0);
  shade(c, body, 10, 11, 25, 17, 0.65, false);
  // shimmering purple-teal neck, so it pops against the grey skyline
  c.save();
  body();
  c.clip();
  ellipse(c, 28, 15, 5.5, 6.5, '#14b8a6', 0);
  ellipse(c, 29, 19, 4.5, 3.5, '#a855f7', 0);
  ellipse(c, 27, 13, 2.2, 1.4, 'rgba(255,255,255,0.45)', 0, -0.4);
  c.restore();
  // head with see-through robot goggles over a googly eye
  circle(c, 32, 10, 7, '#64748b');
  googly(c, 35.5, 8.8, 3.6, 0.5, 0.1, 1.3);
  rrect(c, 30.5, 5, 10, 7.5, 3, 'rgba(186,230,253,0.3)', 1.5);
  line(c, 32, 6.3, 34, 6.3, 'rgba(255,255,255,0.8)', 1);
  brow(c, 35.5, 3.4, 6, 0.8, 1.4);
  poly(c, [38.5, 11, 44, 12.8, 38.5, 14.8], '#f97316', 1.5);
  cheek(c, 34, 14, 2.2, 1.4);
  // wing over the body
  featherWing(c, 18, 16, f, '#e2e8f0', '#94a3b8');
}

// ---------------------------------------------------------------- bosses

/** The Robot Turkey's tail holds this many feathers; it shoots them and they regrow. */
export const TURKEY_FEATHERS = 9;
/** Feathers are shot from the outside of the fan inward, so the tail stays symmetric. */
const FEATHER_SHOT_ORDER = [0, 8, 1, 7, 2, 6, 3, 5, 4];
export const FEATHER_COLORS = ['#ef4444', '#f97316', '#facc15', '#22c55e', '#3b82f6', '#a855f7'];

export type BossFace = 'normal' | 'tired' | 'ouch';

export function drawTurkey(c: C, face: BossFace | boolean, feathers = TURKEY_FEATHERS): void {
  const mode: BossFace = face === true ? 'tired' : face === false ? 'normal' : face;
  const cols = FEATHER_COLORS;
  const gone = new Set(FEATHER_SHOT_ORDER.slice(0, TURKEY_FEATHERS - feathers));
  for (let i = 0; i < TURKEY_FEATHERS; i++) {
    if (gone.has(i)) continue;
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
  shadeEllipse(c, 62, 80, 32, 32, 0.68);
  for (let i = 0; i < 5; i++) circle(c, 50 + i * 7, 62 + (i % 2) * 3, 1.8, '#78350f', 0);
  ellipse(c, 54, 82, 16, 11, '#92400e', 2.5, 0.35);
  line(c, 44, 80, 62, 88, '#78350f', 2);
  rrect(c, 80, 34, 18, 42, 8, '#a8a29e');
  shade(c, () => {
    c.beginPath();
    roundRectPath(c, 80, 34, 18, 42, 8);
  }, 80, 34, 18, 42, 0.7);
  line(c, 82, 50, 96, 50, '#78716c', 2);
  line(c, 82, 60, 96, 60, '#78716c', 2);
  circle(c, 89, 56, 1.6, '#57534e', 0);
  circle(c, 92, 34, 15, '#78716c');
  shadeEllipse(c, 92, 34, 15, 15, 0.7);
  line(c, 88, 20, 84, 7, '#334155', 3);
  circle(c, 84, 6, 4, '#ef4444', 2);
  if (mode === 'tired') {
    // beak hanging open with the tongue flopping out
    poly(c, [104, 28, 122, 32, 104, 36], '#fbbf24', 2);
    tongue(c, 110, 38, 6, 13, 1.6);
    poly(c, [104, 40, 118, 47, 104, 45], '#fbbf24', 2);
  } else if (mode === 'ouch') {
    poly(c, [104, 26, 121, 31, 104, 33], '#fbbf24', 2);
    grit(c, 103, 33, 14, 8, 1.6);
    poly(c, [104, 42, 119, 45, 104, 48], '#fbbf24', 2);
  } else {
    poly(c, [104, 29, 122, 37, 104, 44], '#fbbf24', 2);
    line(c, 106, 37, 118, 37, 'rgba(120,53,15,0.6)', 1.2);
  }
  ellipse(c, 106, 54, 5, 10, '#dc2626');
  if (mode === 'tired') {
    spiralEye(c, 96, 30, 7.5, 2);
  } else if (mode === 'ouch') {
    ouchEye(c, 96, 29, 8.5, 2);
    sweat(c, 80, 16, 1.2);
  } else {
    googly(c, 96, 30, 7.5, 0.5, 0.1, 2);
    brow(c, 95, 20.5, 14, 2.5, 3);
    cheek(c, 87, 41, 4.5, 2.8);
  }
}

export function drawBigCroc(c: C, mode: 'normal' | 'open' | 'tired' | 'ouch'): void {
  const G = '#16a34a';
  const D = '#166534';
  poly(c, [4, 74, 62, 52, 62, 94], G);
  rrect(c, 58, 84, 18, 22, 6, D);
  rrect(c, 112, 84, 18, 22, 6, D);
  for (let x = 50; x <= 120; x += 14) poly(c, [x, 46, x + 7, 32, x + 14, 46], D, 2);
  ellipse(c, 92, 70, 52, 30, G);
  ellipse(c, 98, 84, 38, 10, '#86efac', 0);
  shadeEllipse(c, 92, 70, 52, 30, 0.72);
  // Stolen gold chains around his neck
  for (let r = 0; r < 3; r++) {
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const x = 118 + t * 26;
      const y = 50 + r * 8 + Math.sin(t * Math.PI) * 10;
      goldLink(c, x, y, i % 2 ? Math.PI / 2 : 0, 1);
    }
  }
  const tooth = (x: number, y: number, dy: number) => {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + 3, y + dy);
    c.lineTo(x + 6, y);
    c.fillStyle = '#ffffff';
    c.fill();
    c.strokeStyle = OUT;
    c.lineWidth = 1.2;
    c.stroke();
  };
  const open = mode === 'open';
  if (open) {
    ellipse(c, 162, 64, 28, 10, '#b91c1c', 2);
    rrect(c, 132, 70, 58, 14, 7, G);
    for (let x = 140; x < 186; x += 8) tooth(x, 70, -7);
  } else {
    rrect(c, 132, 58, 60, 14, 7, G);
  }
  rrect(c, 130, 34, 64, open ? 22 : 26, 12, G);
  shade(c, () => {
    c.beginPath();
    roundRectPath(c, 130, 34, 64, open ? 22 : 26, 12);
  }, 130, 34, 64, open ? 22 : 26, 0.75);
  const ty = open ? 56 : 60;
  if (mode === 'ouch') {
    grit(c, 140, 56, 44, 10, 2);
  } else {
    for (let x = 138; x < 188; x += 8) tooth(x, ty, 6);
  }
  circle(c, 186, 40, 2, OUT, 0);
  circle(c, 180, 40, 2, OUT, 0);
  // Crown
  poly(c, [136, 30, 139, 13, 147, 23, 154, 9, 161, 23, 169, 13, 172, 30], '#facc15');
  circle(c, 154, 24, 2.5, '#ef4444', 1);
  if (mode === 'tired') {
    // Dizzy: spiral eyes, a wobbly mouth and his tongue flopping out.
    spiralEye(c, 147, 40, 6.5, 2);
    spiralEye(c, 162, 40, 6.5, 2);
    wobblyMouth(c, 136, 172, 63, 1.6, 3, 2.2);
    tongue(c, 176, 61, 8, 15, 2);
  } else if (mode === 'ouch') {
    // The sunglasses bounce up off his face.
    c.save();
    c.translate(150, 31);
    c.rotate(-0.25);
    rrect(c, -16, -5, 32, 9, 4, '#111827', 2);
    c.restore();
    ouchEye(c, 147, 42, 7, 2);
    ouchEye(c, 162, 42, 7, 2);
    sweat(c, 128, 26, 1.3);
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
  crackedTile(c, 128, '#94a3b8', '#475569');
  autoTiles(c, { cap: '#e2e8f0', capDark: '#94a3b8', lip: 11, specks: ['#7c2d12', '#9a3412', '#fdba74'] });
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
  // One-way platform: a wooden plank with bolts.
  rrect(c, 65, 1, 30, 12, 3, '#d4a15a', 2);
  c.fillStyle = 'rgba(255,255,255,0.35)';
  c.fillRect(68, 3, 24, 2);
  line(c, 69, 8, 79, 8, '#a16207', 1);
  line(c, 82, 10, 91, 10, '#a16207', 1);
  c.fillStyle = 'rgba(120,53,15,0.35)';
  c.fillRect(66, 10, 28, 2);
  for (const bx of [70, 90]) {
    circle(c, bx, 6.5, 2, '#cbd5e1', 1);
    line(c, bx - 1, 6.5, bx + 1, 6.5, '#475569', 0.8);
  }
  dirtTile(c, 96, '#fcd34d', '#d97706', '#fef3c7');
  crackedTile(c, 128, '#cbd5e1', '#64748b');
  autoTiles(c, { cap: '#4ade80', capDark: '#16a34a', lip: 15, specks: ['#78350f', '#a8a29e', '#b45309'], fill: soil });
}

// ---------------------------------------------------------------- backgrounds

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

// ---------------------------------------------------------------- entry point

export function generateArt(scene: Phaser.Scene): void {
  generateSceneArt(scene);
  generateUiArt(scene);
  for (const kind of HERO_KINDS) {
    for (const f of [0, 1]) {
      tex(scene, `${kind}-${f}`, 48, 48, (c) => drawHero(c, kind, f));
      tex(scene, `${kind}-scuba-${f}`, 48, 48, (c) => drawHero(c, kind, f, true));
    }
    for (const pose of ['jump', 'fall', 'hurt', 'idle', 'blink', 'cheer', 'fidget'] as const) {
      tex(scene, `${kind}-${pose}`, 48, 48, (c) => drawHero(c, kind, 0, false, pose));
      tex(scene, `${kind}-scuba-${pose}`, 48, 48, (c) => drawHero(c, kind, 0, true, pose));
    }
    tex(scene, `${kind}-badge`, 32, 32, (c) => drawHeroBadge(c, kind));
  }
  for (const f of [0, 1]) {
    tex(scene, `crocb-${f}`, 48, 28, (c) => drawBabyCroc(c, false, f));
    tex(scene, `croca-${f}`, 48, 28, (c) => drawBabyCroc(c, true, f));
    tex(scene, `pigeon-${f}`, 44, 34, (c) => drawPigeon(c, f));
  }
  tex(scene, 'turkey', 128, 128, (c) => drawTurkey(c, false));
  tex(scene, 'turkey-ouch', 128, 128, (c) => drawTurkey(c, 'ouch'));
  for (let n = 0; n <= TURKEY_FEATHERS; n++) {
    tex(scene, `turkey-${n}`, 128, 128, (c) => drawTurkey(c, false, n));
    tex(scene, `turkey-tired-${n}`, 128, 128, (c) => drawTurkey(c, true, n));
    tex(scene, `turkey-ouch-${n}`, 128, 128, (c) => drawTurkey(c, 'ouch', n));
  }
  FEATHER_COLORS.forEach((color, i) => {
    // Points right; the projectile is rotated to its direction of travel. A red halo (pulsing between the
    // two textures), a thick outline and a hot red-orange quill give every boss shot the same danger look.
    const feather = (c: C, strong: boolean) => {
      dangerHalo(c, 40, 20, strong);
      ellipse(c, 19, 10, 13, 4.8, color, 3);
      line(c, 7, 10, 31, 10, '#ff3d1f', 2.4);
      circle(c, 32, 10, 3, '#ef4444', 2);
    };
    tex(scene, `feather-${i}`, 40, 20, (c) => feather(c, false));
    tex(scene, `feather-${i}-pulse`, 40, 20, (c) => feather(c, true));
  });
  tex(scene, 'bigcroc', 200, 110, (c) => drawBigCroc(c, 'normal'));
  tex(scene, 'bigcroc-open', 200, 110, (c) => drawBigCroc(c, 'open'));
  tex(scene, 'bigcroc-tired', 200, 110, (c) => drawBigCroc(c, 'tired'));
  tex(scene, 'bigcroc-ouch', 200, 110, (c) => drawBigCroc(c, 'ouch'));

  tex(scene, 'tiles1', TILESET_W, 32, tilesWorld1);
  tex(scene, 'tiles2', TILESET_W, 32, tilesWorld2);
  generateWorldArt(scene);
  generateFreedArt(scene);


  tex(scene, 'chain', 30, 26, (c) => {
    // A chunky Cuban link chain necklace with a gold medallion.
    const path = () => {
      c.beginPath();
      c.moveTo(4, 3);
      c.bezierCurveTo(3, 22, 27, 22, 26, 3);
    };
    path();
    c.strokeStyle = OUT;
    c.lineWidth = 7.5;
    c.stroke();
    path();
    c.strokeStyle = '#eab308';
    c.lineWidth = 4.5;
    c.stroke();
    c.save();
    c.translate(0, -1);
    path();
    c.strokeStyle = '#fef08a';
    c.lineWidth = 1.3;
    c.stroke();
    c.restore();
    // link marks across the chain
    c.strokeStyle = '#a16207';
    c.lineWidth = 1.2;
    for (let t = 0.05; t < 0.97; t += 0.075) {
      const u = 1 - t;
      const x = u * u * u * 4 + 3 * u * u * t * 3 + 3 * u * t * t * 27 + t * t * t * 26;
      const y = u * u * u * 3 + 3 * u * u * t * 22 + 3 * u * t * t * 22 + t * t * t * 3;
      c.beginPath();
      c.moveTo(x - 1.5, y - 1.8);
      c.lineTo(x + 1.5, y + 1.8);
      c.stroke();
    }
    circle(c, 15, 20.5, 4.6, '#facc15', 2);
    circle(c, 15, 20.5, 2.1, '#fde68a', 0);
    circle(c, 13.9, 19.3, 0.9, '#ffffff', 0);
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
    shade(c, () => {
      c.beginPath();
      roundRectPath(c, 3, 5, 16, 21, 4);
    }, 3, 5, 16, 21, 0.65);
    rrect(c, 7, 1, 8, 5, 2, '#64748b', 2);
    line(c, 8.5, 2.5, 11, 2.5, 'rgba(255,255,255,0.6)', 1);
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
  tex(scene, 'puff', 16, 16, (c) => {
    const g = c.createRadialGradient(8, 8, 0, 8, 8, 8);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 16, 16);
  });
  tex(scene, 'spark', 10, 10, (c) => circle(c, 5, 5, 4, '#ffffff', 0));
  tex(scene, 'star', 16, 16, (c) => star(c, 8, 8, 7, 3, '#fde047'));
  const wavingFlag = (c: C, x0: number, y0: number, w: number, h: number, color: string) => {
    c.beginPath();
    c.moveTo(x0, y0);
    c.quadraticCurveTo(x0 + w * 0.5, y0 - 4, x0 + w, y0 + 2);
    c.quadraticCurveTo(x0 + w - 3, y0 + h / 2, x0 + w, y0 + h + 2);
    c.quadraticCurveTo(x0 + w * 0.5, y0 + h - 3, x0, y0 + h);
    c.closePath();
    finish(c, color, 2);
    c.fillStyle = 'rgba(255,255,255,0.25)';
    c.fillRect(x0 + 2, y0 + 1, w * 0.35, h * 0.3);
  };
  const pole = (c: C, x: number, top: number, bottom: number, w: number) => {
    rrect(c, x - w / 2, top, w, bottom - top, w / 2, '#e5e7eb', 2);
    line(c, x - w / 2 + 1.5, top + 3, x - w / 2 + 1.5, bottom - 2, '#ffffff', 1.2);
    circle(c, x, top - 1, w * 0.9, '#facc15', 2);
  };
  for (const on of [false, true]) {
    tex(scene, on ? 'flag-on' : 'flag-off', 32, 64, (c) => {
      pole(c, 15, 5, 60, 4);
      wavingFlag(c, 17, 7, 13, 12, on ? '#22c55e' : '#94a3b8');
      if (on) {
        ellipse(c, 23.5, 14, 2.4, 2.6, '#d4a373', 1);
        c.beginPath();
        c.arc(23.5, 12.6, 3, Math.PI, TAU);
        c.closePath();
        finish(c, '#78350f', 1);
      }
      rrect(c, 7, 57, 17, 7, 3, '#78716c', 2);
    });
  }
  tex(scene, 'goal', 48, 96, (c) => {
    pole(c, 22, 9, 90, 6);
    wavingFlag(c, 25, 12, 21, 26, '#facc15');
    // checkered finish stripe and a star
    c.fillStyle = 'rgba(30,41,59,0.85)';
    for (let i = 0; i < 4; i++) c.fillRect(27 + i * 5, 32 + (i % 2) * 3, 3, 3);
    star(c, 35.5, 22, 7, 3, '#ffffff', 1.5);
    rrect(c, 9, 86, 28, 10, 3, '#78716c', 2);
    rrect(c, 12, 82, 22, 6, 2, '#a8a29e', 2);
  });
  tex(scene, 'tramp', 64, 22, (c) => {
    line(c, 10, 10, 6, 21, '#334155', 4);
    line(c, 54, 10, 58, 21, '#334155', 4);
    rrect(c, 2, 4, 60, 10, 5, '#2563eb', 2.5);
    rrect(c, 6, 2, 52, 7, 3.5, '#ef4444', 2);
  });
  tex(scene, 'laser', 32, 32, (c) => {
    // A red beam with a dark outline and a zigzag down its core, so it reads as danger without relying on colour.
    c.fillStyle = 'rgba(239,68,68,0.3)';
    c.fillRect(6, 0, 20, 32);
    c.fillStyle = 'rgba(69,10,10,0.85)';
    c.fillRect(9, 0, 2, 32);
    c.fillRect(21, 0, 2, 32);
    c.fillStyle = 'rgba(239,68,68,0.92)';
    c.fillRect(11, 0, 10, 32);
    // the zigzag starts and ends at the centre, so the tiles join seamlessly
    c.beginPath();
    c.moveTo(16, 0);
    c.lineTo(19.5, 4);
    c.lineTo(12.5, 12);
    c.lineTo(19.5, 20);
    c.lineTo(12.5, 28);
    c.lineTo(16, 32);
    c.strokeStyle = '#fff1f2';
    c.lineWidth = 2.2;
    c.lineJoin = 'miter';
    c.stroke();
  });
  tex(scene, 'laser-base', 36, 14, (c) => {
    // Emitter with red and dark hazard stripes.
    c.save();
    c.beginPath();
    roundRectPath(c, 2, 2, 32, 11, 4);
    c.clip();
    c.fillStyle = '#334155';
    c.fillRect(0, 0, 36, 14);
    c.fillStyle = '#ef4444';
    for (let x = -10; x < 40; x += 8) {
      c.beginPath();
      c.moveTo(x, 14);
      c.lineTo(x + 4, 14);
      c.lineTo(x + 12, 0);
      c.lineTo(x + 8, 0);
      c.closePath();
      c.fill();
    }
    c.restore();
    rrect(c, 2, 2, 32, 11, 4, 'rgba(0,0,0,0)', 2);
    circle(c, 18, 7, 3.5, '#fee2e2', 1.5);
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
    if (!a.exists(`${kind}-scuba-run`)) {
      a.create({ key: `${kind}-scuba-run`, frames: [{ key: `${kind}-scuba-0` }, { key: `${kind}-scuba-1` }], frameRate: 6, repeat: -1 });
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
  createWorldAnims(scene);
}
