import Phaser from 'phaser';
import { HERO_KINDS, type HeroKind } from './heroes';
import { type C, OUT, TAU, tex, finish, circle, ellipse, rrect, poly, line, rng, goldLink, star, dirtTile, crackedTile, gradientSky, clouds, drawTree, featherWing, roundRectPath } from './draw';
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
  dog: { armor: '#ef4444', light: '#fca5a5', fur: '#d6a565', furLight: '#f5deb3', visor: '#fde047' },
  cat: { armor: '#a855f7', light: '#d8b4fe', fur: '#f59e0b', furLight: '#fde68a', visor: '#4ade80' },
};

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

export type Pose = 'run' | 'jump' | 'fall' | 'hurt';

function drawHero(c: C, kind: HeroKind, f: number, scuba = false, pose: Pose = 'run'): void {
  if (pose === 'hurt') {
    // Knocked back: the whole hero tips over, with a sweat drop and a little star.
    c.save();
    c.translate(24, 30);
    c.rotate(-0.35);
    c.translate(-24, -30);
    drawHero(c, kind, 1, scuba, 'run');
    c.restore();
    c.beginPath();
    c.moveTo(42, 3);
    c.quadraticCurveTo(47, 10, 42, 12);
    c.quadraticCurveTo(37, 10, 42, 3);
    finish(c, '#7dd3fc', 1.5);
    star(c, 6, 8, 5, 2, '#fde047', 1);
    return;
  }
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
  // Air tank (scuba) or jetpack
  if (scuba) {
    rrect(c, 7, 19, 9, 19, 4, '#facc15');
    rrect(c, 9, 15, 5, 5, 1.5, '#64748b', 1.5);
  } else if (kind === 'acorn') {
    rrect(c, 9, 22, 9, 15, 3, '#94a3b8');
    rrect(c, 10, 36, 7, 4, 1, '#475569', 1.5);
  }
  // Legs: running stride, tucked up when jumping, dangling apart when falling.
  const legs: [number, number, number][] =
    pose === 'jump' ? [[16, 34, 8], [28, 33, 8]] :
    pose === 'fall' ? [[12, 37, 10], [32, 37, 10]] :
    [[17 - (f ? 4 : 0), 37, 10], [27 + (f ? 4 : 0), 37, 10]];
  for (const [lx, ly, lh] of legs) rrect(c, lx, ly, 8, lh, 3, '#475569');
  if (scuba) {
    for (const [lx, ly, lh] of legs) poly(c, [lx - 2, ly + lh - 3, lx + 9, ly + lh - 3, lx + 11, ly + lh, lx - 4, ly + lh], '#f97316', 1.5);
  }
  // Body armor
  rrect(c, 14, 21, 24, 19, 8, L.armor);
  // armor shading: darker along the bottom
  c.save();
  c.beginPath();
  roundRectPath(c, 15, 22, 22, 17, 7);
  c.clip();
  c.fillStyle = 'rgba(15,23,42,0.22)';
  c.fillRect(14, 33, 26, 8);
  c.restore();
  rrect(c, 18, 25, 10, 6, 3, L.light, 0);
  circle(c, 33, 35, 1.5, '#1e3a8a', 0);
  circle(c, 19, 35, 1.5, '#1e3a8a', 0);
  // Arm (raised a little when jumping, more when falling)
  const ay = pose === 'jump' ? -3 : pose === 'fall' ? -7 : 0;
  if (kind === 'acorn') {
    rrect(c, 30, 28 + ay, 14, 7, 3, '#64748b');
    circle(c, 44, 31.5 + ay, 2, '#0f172a', 0);
  } else if (kind === 'dog') {
    rrect(c, 30, 29 + ay, 10, 7, 3, '#94a3b8');
    poly(c, [40, 29 + ay, 45, 30 + ay, 40, 32 + ay], '#e2e8f0', 1.5);
    poly(c, [40, 33 + ay, 45, 35 + ay, 40, 36 + ay], '#e2e8f0', 1.5);
  } else {
    rrect(c, 30, 29 + ay, 9, 7, 3, L.light);
    circle(c, 40, 32 + ay, 3.5, L.fur, 2);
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
  // Scuba mask and air hose
  if (scuba) {
    c.beginPath();
    c.moveTo(13, 18);
    c.quadraticCurveTo(14, 4, 30, 6);
    c.strokeStyle = OUT;
    c.lineWidth = 3;
    c.stroke();
    rrect(c, 27, 8, 17, 11, 5, 'rgba(186,230,253,0.75)', 2.5);
    rrect(c, 29, 10, 5, 3, 1.5, '#ffffff', 0);
    c.beginPath();
    c.moveTo(14, 22);
    c.quadraticCurveTo(26, 30, 38, 22);
    c.strokeStyle = '#1e293b';
    c.lineWidth = 3;
    c.stroke();
    circle(c, 39, 22, 3, '#334155', 1.5);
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

function drawTurkey(c: C, face: BossFace | boolean, feathers = TURKEY_FEATHERS): void {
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

function drawBigCroc(c: C, mode: 'normal' | 'open' | 'tired' | 'ouch'): void {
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
  crackedTile(c, 128, '#cbd5e1', '#64748b');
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
    for (const pose of ['jump', 'fall', 'hurt'] as const) {
      tex(scene, `${kind}-${pose}`, 48, 48, (c) => drawHero(c, kind, 0, false, pose));
      tex(scene, `${kind}-scuba-${pose}`, 48, 48, (c) => drawHero(c, kind, 0, true, pose));
    }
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

  tex(scene, 'tiles1', 160, 32, tilesWorld1);
  tex(scene, 'tiles2', 160, 32, tilesWorld2);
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
