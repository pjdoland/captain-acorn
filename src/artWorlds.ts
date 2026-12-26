import Phaser from 'phaser';
import { type C, OUT, TAU, tex, finish, circle, ellipse, rrect, poly, line, rng, dirtTile, crackedTile, gradientSky, clouds, drawPalm, featherWing, autoTiles, TILESET_W, surfaceSunburst } from './draw';

/* Placeholder art for World 3 (Underwater Reef) and World 4 (Desert Pyramids). */

// ---------------------------------------------------------------- underwater enemies

function drawCrab(c: C, f: number): void {
  const R = '#ef4444';
  const D = '#b91c1c';
  const legY = f ? 2 : 0;
  for (const [x, dir] of [[10, -1], [14, -1], [34, 1], [38, 1]] as const) {
    line(c, x, 18, x + dir * 6, 26 - legY * (dir > 0 ? 1 : -1), OUT, 4);
    line(c, x, 18, x + dir * 6, 26 - legY * (dir > 0 ? 1 : -1), D, 2);
  }
  // claws
  circle(c, 6, 9, 6, R);
  poly(c, [2, 6, 6, 3, 6, 8], '#fecaca', 1);
  circle(c, 42, 9, 6, R);
  poly(c, [46, 6, 42, 3, 42, 8], '#fecaca', 1);
  ellipse(c, 24, 17, 15, 9, R);
  rrect(c, 14, 11, 20, 5, 2, '#9ca3af', 1.5);
  line(c, 20, 10, 19, 4, OUT, 2);
  line(c, 28, 10, 29, 4, OUT, 2);
  circle(c, 19, 4, 3, '#ffffff', 1.5);
  circle(c, 29, 4, 3, '#ffffff', 1.5);
  circle(c, 19.5, 4, 1.4, '#ef4444', 0);
  circle(c, 29.5, 4, 1.4, '#ef4444', 0);
}

function drawFish(c: C, f: number): void {
  // forked tail
  poly(c, [11, 15, 2, 6 + (f ? 1 : 0), 5, 15, 2, 24 - (f ? 1 : 0)], '#f97316', 2);
  // dorsal fin
  c.beginPath();
  c.moveTo(16, 7);
  c.quadraticCurveTo(22, f ? -1 : 1, 30, 6);
  c.closePath();
  finish(c, '#f97316', 2);
  // body with clownfish stripes
  ellipse(c, 24, 15, 15, 9.5, '#fb923c');
  c.save();
  c.beginPath();
  c.ellipse(24, 15, 15, 9.5, 0, 0, TAU);
  c.clip();
  for (const x of [17, 28]) {
    c.fillStyle = '#ffffff';
    c.fillRect(x, 0, 5, 30);
    c.fillStyle = OUT;
    c.fillRect(x - 1, 0, 1.2, 30);
    c.fillRect(x + 5, 0, 1.2, 30);
  }
  c.fillStyle = 'rgba(255,255,255,0.3)';
  c.beginPath();
  c.ellipse(22, 10, 8, 2.5, 0, 0, TAU);
  c.fill();
  c.restore();
  ellipse(c, 24, 15, 15, 9.5, 'rgba(0,0,0,0)', 2.5);
  // robot jaw plate with rivets
  c.beginPath();
  c.moveTo(34, 17);
  c.lineTo(40, 15);
  c.quadraticCurveTo(39, 22, 33, 22);
  c.closePath();
  finish(c, '#94a3b8', 1.8);
  circle(c, 35.5, 19.5, 0.9, '#475569', 0);
  // pectoral fin
  ellipse(c, 22, 19, 5, 2.5, '#fdba74', 1.5, f ? 0.5 : 0.2);
  // eye
  circle(c, 33, 11, 3.8, '#ffffff', 1.5);
  circle(c, 34, 11, 1.9, '#ef4444', 0);
  circle(c, 33.3, 10.2, 0.7, '#ffffff', 0);
}

function drawJelly(c: C, f: number): void {
  for (let i = 0; i < 4; i++) {
    const x = 10 + i * 6;
    c.beginPath();
    c.moveTo(x, 18);
    c.quadraticCurveTo(x + (f ? 4 : -4), 28, x, 38);
    c.strokeStyle = '#c084fc';
    c.lineWidth = 3;
    c.stroke();
  }
  c.beginPath();
  c.arc(18, 18, 15, Math.PI, TAU);
  c.closePath();
  finish(c, 'rgba(232,121,249,0.85)', 2.5);
  rrect(c, 8, 9, 20, 4, 2, '#e2e8f0', 1.5);
  circle(c, 13, 14, 2, '#ffffff', 0);
  circle(c, 23, 14, 2, '#ffffff', 0);
  circle(c, 18, 4, 2.5, '#facc15', 1.5);
}

// ---------------------------------------------------------------- desert enemies

function drawMummy(c: C, f: number, unwrapped: boolean): void {
  const W = '#f5f0e1';
  const s = f ? 3 : 0;
  rrect(c, 16 - s, 36, 7, 11, 3, W);
  rrect(c, 25 + s, 36, 7, 11, 3, W);
  rrect(c, 13, 18, 22, 21, 7, W);
  // arms reaching forward
  rrect(c, 30, 21, 15, 6, 3, W);
  circle(c, 24, 11, 10, W);
  c.strokeStyle = '#a8a29e';
  c.lineWidth = 1.5;
  for (let y = 4; y < 40; y += 5) {
    c.beginPath();
    c.moveTo(14, y + 2);
    c.lineTo(34, y);
    c.stroke();
  }
  rrect(c, 17, 8, 16, 6, 3, '#1e293b', 0);
  circle(c, 22, 11, 2, '#22d3ee', 0);
  circle(c, 29, 11, 2, '#22d3ee', 0);
  if (unwrapped) {
    // loose bandages flapping
    c.strokeStyle = W;
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(14, 26);
    c.quadraticCurveTo(4, 30, 2, 40);
    c.moveTo(16, 34);
    c.quadraticCurveTo(8, 42, 4, 46);
    c.stroke();
    rrect(c, 19, 26, 10, 7, 2, '#94a3b8', 1.5);
  }
}

function drawScarab(c: C, f: number): void {
  for (const x of [8, 14, 20]) line(c, x, 14, x + (f ? 2 : -2), 19, OUT, 2);
  ellipse(c, 14, 10, 11, 7, '#0e7490');
  line(c, 14, 3, 14, 17, '#164e63', 1.5);
  c.globalAlpha = 0.6;
  ellipse(c, 10, 7, 4, 2, '#67e8f9', 0);
  c.globalAlpha = 1;
  circle(c, 26, 11, 4.5, '#155e75', 2);
  circle(c, 28, 10, 1.4, '#facc15', 0);
}

function drawVulture(c: C, f: number): void {
  // tail
  poly(c, [12, 18, 2, 16, 3, 22, 12, 23], '#44403c', 2);
  // body
  c.beginPath();
  c.moveTo(10, 20);
  c.quadraticCurveTo(14, 10, 28, 13);
  c.quadraticCurveTo(34, 18, 30, 25);
  c.quadraticCurveTo(20, 30, 10, 20);
  c.closePath();
  finish(c, '#57534e', 2.5);
  ellipse(c, 22, 23, 6, 3, '#78716c', 0);
  // white neck ruff with a robot collar
  ellipse(c, 29, 14, 5, 4, '#f5f5f4', 2);
  rrect(c, 27, 12, 8, 3, 1.5, '#94a3b8', 1.2);
  // bald pink head and hooked beak
  rrect(c, 31, 6, 5, 8, 2.5, '#fda4af', 1.8);
  circle(c, 36, 7, 5.5, '#fda4af', 2);
  c.beginPath();
  c.moveTo(40, 5);
  c.quadraticCurveTo(47, 6, 45, 11);
  c.lineTo(41, 9);
  c.closePath();
  finish(c, '#facc15', 1.5);
  circle(c, 37, 6, 1.8, '#ef4444', 0);
  // big dark wing with fingered feathers
  featherWing(c, 18, 16, f, '#78716c', '#a8a29e', 1.25);
}

// ---------------------------------------------------------------- bosses

/** The Robo Shark has this many teeth across its top jaw; it shoots them and they regrow. */
export const SHARK_TEETH = 6;

function drawShark(c: C, mode: 'normal' | 'open' | 'tired', teeth = SHARK_TEETH): void {
  const G = '#64748b';
  const L = '#cbd5e1';
  // tail
  poly(c, [4, 20, 34, 46, 4, 80, 18, 50], G);
  // dorsal and pectoral fins
  poly(c, [84, 26, 104, 2, 116, 28], G);
  poly(c, [96, 64, 112, 92, 124, 64], G, 2.5);
  // body
  c.beginPath();
  c.moveTo(24, 50);
  c.quadraticCurveTo(70, 14, 150, 24);
  c.quadraticCurveTo(196, 34, 198, 52);
  c.quadraticCurveTo(190, 72, 150, 76);
  c.quadraticCurveTo(70, 84, 24, 50);
  c.closePath();
  finish(c, G, 2.5);
  // belly
  c.beginPath();
  c.moveTo(60, 62);
  c.quadraticCurveTo(120, 80, 180, 62);
  c.quadraticCurveTo(120, 70, 60, 62);
  finish(c, L, 0);
  // robot panels and rivets
  rrect(c, 64, 36, 40, 18, 5, '#94a3b8', 2);
  for (const x of [70, 82, 94]) circle(c, x, 45, 2, '#475569', 0);
  for (const x of [124, 130, 136]) line(c, x, 40, x - 3, 54, '#334155', 2);
  // mouth
  if (mode === 'open') {
    poly(c, [150, 54, 198, 46, 198, 74, 156, 70], '#7f1d1d', 2.5);
    c.fillStyle = '#ffffff';
    // Top teeth (the ones it shoots); missing ones are gone from the front of the jaw.
    for (let i = 0; i < teeth; i++) {
      const x = 156 + i * 7;
      c.beginPath();
      c.moveTo(x, 52);
      c.lineTo(x + 3.5, 60);
      c.lineTo(x + 7, 51);
      c.fill();
    }
    for (let x = 158; x < 196; x += 8) {
      c.beginPath();
      c.moveTo(x, 71);
      c.lineTo(x + 4, 63);
      c.lineTo(x + 8, 71);
      c.fill();
    }
  } else {
    line(c, 158, 62, 194, 58, OUT, 2.5);
    c.fillStyle = '#ffffff';
    for (let i = 0; i < teeth; i++) {
      const x = 160 + i * 5.5;
      c.beginPath();
      c.moveTo(x, 61);
      c.lineTo(x + 2.5, 66);
      c.lineTo(x + 5, 60);
      c.fill();
    }
  }
  // eye
  circle(c, 170, 38, 7, '#ffffff');
  if (mode === 'tired') {
    line(c, 166, 34, 174, 42, OUT, 2.5);
    line(c, 174, 34, 166, 42, OUT, 2.5);
  } else {
    circle(c, 172, 38, 4, '#ef4444', 0);
    line(c, 160, 28, 180, 32, OUT, 4);
  }
}

function drawSphinx(c: C, mode: 'normal' | 'glow' | 'tired'): void {
  const S = '#e7b768';
  const D = '#b7853e';
  // tail
  c.beginPath();
  c.moveTo(20, 110);
  c.quadraticCurveTo(0, 100, 8, 80);
  c.strokeStyle = OUT;
  c.lineWidth = 7;
  c.stroke();
  c.strokeStyle = S;
  c.lineWidth = 4;
  c.stroke();
  // back legs and body (lying lion)
  rrect(c, 14, 80, 120, 46, 20, S);
  ellipse(c, 34, 112, 20, 16, D);
  // front paws
  rrect(c, 110, 116, 70, 16, 8, S);
  rrect(c, 104, 104, 70, 16, 8, S);
  for (const x of [160, 166, 172]) line(c, x, 106, x, 116, D, 1.5);
  // chest
  rrect(c, 102, 56, 46, 62, 14, S);
  // nemes headdress (striped)
  poly(c, [100, 26, 168, 26, 176, 92, 92, 92], '#2563eb');
  c.strokeStyle = '#facc15';
  c.lineWidth = 5;
  for (let i = 0; i < 5; i++) {
    const t = 34 + i * 12;
    c.beginPath();
    c.moveTo(98 - (t - 26) * 0.1, t);
    c.lineTo(170 + (t - 26) * 0.1, t);
    c.stroke();
  }
  poly(c, [100, 26, 168, 26, 176, 92, 92, 92], 'rgba(0,0,0,0)', 2.5);
  // face
  rrect(c, 112, 20, 44, 50, 14, S);
  rrect(c, 120, 10, 28, 14, 5, '#facc15');
  circle(c, 134, 10, 4, '#ef4444', 1.5);
  // beard
  rrect(c, 129, 66, 10, 22, 3, '#1e3a8a');
  // eyes
  if (mode === 'tired') {
    for (const x of [124, 144]) {
      line(c, x - 4, 34, x + 4, 42, OUT, 2.5);
      line(c, x + 4, 34, x - 4, 42, OUT, 2.5);
    }
  } else {
    const eye = mode === 'glow' ? '#ef4444' : '#22d3ee';
    for (const x of [124, 144]) {
      if (mode === 'glow') circle(c, x, 38, 8, 'rgba(248,113,113,0.5)', 0);
      ellipse(c, x, 38, 6, 4, eye, 2);
    }
    line(c, 116, 30, 130, 32, OUT, 3);
    line(c, 152, 30, 138, 32, OUT, 3);
  }
  line(c, 126, 56, 142, 56, OUT, 2.5);
  // robot bolts
  for (const [x, y] of [[30, 90], [60, 90], [90, 90], [116, 62], [152, 62]]) circle(c, x, y, 2.5, '#78716c', 0);
}

// ---------------------------------------------------------------- tiles

function tilesWorld3(c: C): void {
  const rock = (ox: number) => {
    c.fillStyle = '#475569';
    c.fillRect(ox, 0, 32, 32);
    const r = rng(ox + 31);
    for (let i = 0; i < 5; i++) {
      c.fillStyle = i % 2 ? '#334155' : '#64748b';
      c.beginPath();
      c.ellipse(ox + 4 + r() * 24, 4 + r() * 24, 3, 2, 0, 0, TAU);
      c.fill();
    }
  };
  rock(0);
  c.fillStyle = '#fde68a';
  c.fillRect(0, 0, 32, 10);
  c.fillStyle = '#fcd34d';
  for (let x = 0; x < 32; x += 8) {
    c.beginPath();
    c.arc(x + 4, 10, 4, 0, Math.PI);
    c.fill();
  }
  rock(32);
  // One-way platform: a shelf of orange coral, flat on top with bumpy lobes underneath.
  c.beginPath();
  c.moveTo(66, 2);
  c.lineTo(94, 2);
  c.quadraticCurveTo(96, 6, 93, 9);
  c.quadraticCurveTo(91, 14, 86, 11);
  c.quadraticCurveTo(82, 15, 77, 11);
  c.quadraticCurveTo(72, 15, 68, 11);
  c.quadraticCurveTo(63, 9, 66, 2);
  c.closePath();
  finish(c, '#fb923c', 2);
  c.fillStyle = '#fdba74';
  c.fillRect(68, 3.5, 24, 2.5);
  for (const [x, y] of [[71, 8], [77, 7.5], [83, 8.5], [89, 7.5]]) circle(c, x, y, 1.3, '#c2410c', 0);
  dirtTile(c, 96, '#fef3c7', '#d6b36a', '#fffbeb');
  crackedTile(c, 128, '#94a3b8', '#334155');
  autoTiles(c, { cap: '#fde68a', capDark: '#fcd34d', lip: 14, specks: ['#334155', '#64748b', '#1e293b'], fill: rock });
}

function tilesWorld4(c: C): void {
  const bricks = (ox: number) => {
    c.fillStyle = '#e7b768';
    c.fillRect(ox, 0, 32, 32);
    c.fillStyle = '#b7853e';
    for (let y = 0; y < 32; y += 16) {
      c.fillRect(ox, y + 15, 32, 1.5);
      const off = (y / 16) % 2 ? 0 : 16;
      c.fillRect(ox + off, y, 1.5, 15);
    }
  };
  bricks(0);
  c.fillStyle = '#fcd34d';
  c.fillRect(0, 0, 32, 8);
  c.fillStyle = '#fbbf24';
  c.fillRect(0, 6, 32, 3);
  bricks(32);
  // One-way platform: a chipped stone slab.
  poly(c, [66, 3, 69, 1, 93, 1, 95, 4, 94, 12, 91, 13, 68, 13, 65, 11], '#c9b48f', 2);
  c.fillStyle = 'rgba(255,255,255,0.4)';
  c.fillRect(69, 3, 22, 2);
  c.fillStyle = 'rgba(120,80,40,0.3)';
  c.fillRect(67, 10, 26, 2);
  c.strokeStyle = '#8a7350';
  c.lineWidth = 1.2;
  c.beginPath();
  c.moveTo(82, 2);
  c.lineTo(80, 7);
  c.lineTo(83, 12);
  c.stroke();
  circle(c, 72, 8, 1, '#8a7350', 0);
  circle(c, 89, 7, 1.2, '#8a7350', 0);
  dirtTile(c, 96, '#fde68a', '#d97706', '#fffbeb');
  crackedTile(c, 128, '#e7b768', '#92400e');
  autoTiles(c, { cap: '#fcd34d', capDark: '#fbbf24', lip: 9, specks: ['#b7853e', '#92400e', '#fef3c7'] });
}

// ---------------------------------------------------------------- backgrounds

export function underwaterSky(c: C): void {
  const g = c.createLinearGradient(0, 0, 0, 540);
  g.addColorStop(0, '#38bdf8');
  g.addColorStop(0.5, '#0284c7');
  g.addColorStop(1, '#1e3a8a');
  c.fillStyle = g;
  c.fillRect(0, 0, 960, 540);
  // light rays fanning out from a sunburst at the surface
  surfaceSunburst(c, 330, 'rgba(255,255,255,0.08)');
  // surface shimmer
  c.fillStyle = 'rgba(255,255,255,0.35)';
  for (let x = 0; x < 960; x += 48) {
    c.beginPath();
    c.ellipse(x + 24, 6, 20, 4, 0, 0, TAU);
    c.fill();
  }
}

export function underwaterFar(c: C): void {
  const r = rng(41);
  c.fillStyle = 'rgba(30,64,175,0.55)';
  for (let x = 0; x < 960; x += 120) {
    c.beginPath();
    c.ellipse(x + 60, 470, 90, 110 + r() * 60, 0, 0, TAU);
    c.fill();
  }
  for (let i = 0; i < 30; i++) {
    c.beginPath();
    c.arc(r() * 960, r() * 420, 2 + r() * 5, 0, TAU);
    c.strokeStyle = 'rgba(255,255,255,0.45)';
    c.lineWidth = 1.5;
    c.stroke();
  }
}

// ---------------------------------------------------------------- entry points

export function generateWorldArt(scene: Phaser.Scene): void {
  for (const f of [0, 1]) {
    tex(scene, `crab-${f}`, 48, 28, (c) => drawCrab(c, f));
    tex(scene, `fish-${f}`, 46, 30, (c) => drawFish(c, f));
    tex(scene, `jelly-${f}`, 36, 40, (c) => drawJelly(c, f));
    tex(scene, `mummy-${f}`, 48, 48, (c) => drawMummy(c, f, false));
    tex(scene, `mummyb-${f}`, 48, 48, (c) => drawMummy(c, f, true));
    tex(scene, `scarab-${f}`, 32, 22, (c) => drawScarab(c, f));
    tex(scene, `vulture-${f}`, 48, 36, (c) => drawVulture(c, f));
  }
  tex(scene, 'shark', 200, 100, (c) => drawShark(c, 'normal'));
  for (let n = 0; n <= SHARK_TEETH; n++) {
    for (const mode of ['normal', 'open', 'tired'] as const) {
      tex(scene, `shark-${mode}-${n}`, 200, 100, (c) => drawShark(c, mode, n));
    }
  }
  tex(scene, 'tooth', 16, 12, (c) => {
    // Points right; the projectile is rotated to its direction of travel.
    poly(c, [1, 1, 15, 6, 1, 11], '#ffffff', 2);
    line(c, 3, 4, 9, 6, '#cbd5e1', 1.5);
  });
  tex(scene, 'sphinx', 190, 140, (c) => drawSphinx(c, 'normal'));
  tex(scene, 'sphinx-glow', 190, 140, (c) => drawSphinx(c, 'glow'));
  tex(scene, 'sphinx-tired', 190, 140, (c) => drawSphinx(c, 'tired'));

  tex(scene, 'tiles3', TILESET_W, 32, tilesWorld3);
  tex(scene, 'tiles4', TILESET_W, 32, tilesWorld4);

  tex(scene, 'orb', 20, 20, (c) => {
    const g = c.createRadialGradient(10, 10, 1, 10, 10, 10);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.4, '#f87171');
    g.addColorStop(1, 'rgba(239,68,68,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 20, 20);
  });
  tex(scene, 'bubble', 12, 12, (c) => {
    c.beginPath();
    c.arc(6, 6, 4.5, 0, TAU);
    c.strokeStyle = 'rgba(255,255,255,0.9)';
    c.lineWidth = 1.5;
    c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.8)';
    c.fillRect(4, 3, 2, 2);
  });
  tex(scene, 'rock-bit', 10, 10, (c) => rrect(c, 1, 1, 8, 8, 2, '#94a3b8', 1.5));
}

export function createWorldAnims(scene: Phaser.Scene): void {
  const a = scene.anims;
  const pairs: [string, string, number][] = [
    ['crab-walk', 'crab', 6],
    ['fish-fly', 'fish', 6],
    ['jelly-swim', 'jelly', 3],
    ['mummy-walk', 'mummy', 4],
    ['mummyb-walk', 'mummyb', 6],
    ['scarab-walk', 'scarab', 10],
    ['vulture-fly', 'vulture', 6],
  ];
  for (const [key, base, rate] of pairs) {
    if (!a.exists(key)) a.create({ key, frames: [{ key: `${base}-0` }, { key: `${base}-1` }], frameRate: rate, repeat: -1 });
  }
}
