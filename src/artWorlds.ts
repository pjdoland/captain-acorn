import Phaser from 'phaser';
import { type C, OUT, TAU, tex, finish, circle, ellipse, rrect, poly, line, rng, dirtTile, crackedTile, gradientSky, clouds } from './draw';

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
  poly(c, [4, 8, 14, 15, 4, 22], '#f97316', 2);
  ellipse(c, 24, 15, 15, 10, '#fb923c');
  rrect(c, 17, 6, 12, 18, 3, '#9ca3af', 0);
  line(c, 18, 6, 18, 24, '#64748b', 1.5);
  line(c, 28, 6, 28, 24, '#64748b', 1.5);
  ellipse(c, 24, 15, 15, 10, 'rgba(0,0,0,0)', 2.5);
  poly(c, [20, 6, 26, f ? 0 : 2, 30, 7], '#f97316', 1.5);
  circle(c, 33, 12, 3.5, '#ffffff', 1.5);
  circle(c, 34, 12, 1.8, '#ef4444', 0);
  poly(c, [38, 16, 42, 18, 38, 20], '#ffffff', 1);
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
  poly(c, [4, 18, 12, 15, 12, 23], '#57534e', 2);
  ellipse(c, 20, 20, 12, 8, '#78716c');
  if (f === 0) poly(c, [10, 18, 30, 18, 16, 2], '#d6d3d1');
  else poly(c, [10, 20, 30, 20, 18, 34], '#d6d3d1');
  line(c, 14, 16, 22, 10, '#a8a29e', 1.5);
  rrect(c, 28, 10, 6, 10, 3, '#fda4af', 2);
  circle(c, 35, 10, 6, '#fda4af');
  poly(c, [40, 8, 47, 12, 40, 14], '#facc15', 1.5);
  circle(c, 36, 8, 2.2, '#ef4444', 1);
  rrect(c, 24, 13, 10, 4, 2, '#f8fafc', 1.5);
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
  rrect(c, 65, 1, 30, 12, 6, '#f472b6', 2);
  for (const x of [70, 78, 86]) circle(c, x, 7, 2, '#fbcfe8', 0);
  dirtTile(c, 96, '#fef3c7', '#d6b36a', '#fffbeb');
  crackedTile(c, 128, '#94a3b8', '#334155');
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
  rrect(c, 65, 1, 30, 12, 3, '#d6a35c', 2);
  line(c, 72, 4, 72, 11, '#92400e', 1.5);
  line(c, 88, 4, 88, 11, '#92400e', 1.5);
  dirtTile(c, 96, '#fde68a', '#d97706', '#fffbeb');
  crackedTile(c, 128, '#e7b768', '#92400e');
}

// ---------------------------------------------------------------- backgrounds

function underwaterSky(c: C): void {
  const g = c.createLinearGradient(0, 0, 0, 540);
  g.addColorStop(0, '#38bdf8');
  g.addColorStop(0.5, '#0284c7');
  g.addColorStop(1, '#1e3a8a');
  c.fillStyle = g;
  c.fillRect(0, 0, 960, 540);
  // light rays
  c.fillStyle = 'rgba(255,255,255,0.08)';
  for (const x of [120, 340, 560, 780]) {
    c.beginPath();
    c.moveTo(x, 0);
    c.lineTo(x + 70, 0);
    c.lineTo(x + 170, 540);
    c.lineTo(x + 60, 540);
    c.closePath();
    c.fill();
  }
  // surface shimmer
  c.fillStyle = 'rgba(255,255,255,0.35)';
  for (let x = 0; x < 960; x += 48) {
    c.beginPath();
    c.ellipse(x + 24, 6, 20, 4, 0, 0, TAU);
    c.fill();
  }
}

function underwaterFar(c: C): void {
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

function underwaterNear(c: C): void {
  const r = rng(43);
  // kelp
  for (let x = 30; x < 960; x += 110 + Math.floor(r() * 50)) {
    const h = 160 + r() * 160;
    c.beginPath();
    c.moveTo(x, 470);
    for (let y = 0; y < h; y += 20) c.quadraticCurveTo(x + (y % 40 ? 14 : -14), 470 - y - 10, x, 470 - y - 20);
    c.strokeStyle = '#15803d';
    c.lineWidth = 9;
    c.stroke();
    c.strokeStyle = '#22c55e';
    c.lineWidth = 5;
    c.stroke();
  }
  // coral clusters
  const coral = (x: number, color: string) => {
    for (let i = 0; i < 4; i++) {
      rrect(c, x + i * 12 - 18, 410 - (i % 2) * 30, 10, 70 + (i % 2) * 30, 5, color, 2);
      circle(c, x + i * 12 - 13, 410 - (i % 2) * 30, 7, color, 2);
    }
  };
  coral(200, '#fb7185');
  coral(520, '#f97316');
  coral(820, '#a855f7');
  // anchor
  line(c, 660, 340, 660, 440, '#334155', 6);
  c.beginPath();
  c.arc(660, 420, 26, 0.1 * Math.PI, 0.9 * Math.PI);
  c.strokeStyle = '#334155';
  c.lineWidth = 6;
  c.stroke();
  line(c, 640, 360, 680, 360, '#334155', 6);
}

function desertFar(c: C): void {
  clouds(c, 61);
  ellipse(c, 160, 500, 300, 110, '#fcd34d', 0);
  ellipse(c, 640, 510, 380, 120, '#fcd34d', 0);
  // distant pyramids
  poly(c, [520, 420, 640, 250, 760, 420], '#f59e0b', 0);
  poly(c, [640, 250, 760, 420, 700, 420], 'rgba(0,0,0,0.12)', 0);
  poly(c, [700, 420, 790, 300, 880, 420], '#f59e0b', 0);
}

function desertNear(c: C): void {
  // big pyramid
  poly(c, [160, 440, 360, 170, 560, 440], '#d97706', 3);
  c.strokeStyle = 'rgba(120,53,15,0.4)';
  c.lineWidth = 2;
  for (let y = 200; y < 440; y += 24) {
    const half = ((y - 170) / 270) * 200;
    c.beginPath();
    c.moveTo(360 - half, y);
    c.lineTo(360 + half, y);
    c.stroke();
  }
  poly(c, [360, 170, 560, 440, 470, 440], 'rgba(0,0,0,0.15)', 0);
  // obelisk
  poly(c, [700, 440, 708, 230, 728, 230, 736, 440], '#e7b768', 3);
  poly(c, [708, 230, 718, 212, 728, 230], '#facc15', 2);
  // palm trees
  const palm = (x: number) => {
    c.beginPath();
    c.moveTo(x, 440);
    c.quadraticCurveTo(x + 14, 380, x + 4, 320);
    c.strokeStyle = OUT;
    c.lineWidth = 12;
    c.stroke();
    c.strokeStyle = '#92400e';
    c.lineWidth = 8;
    c.stroke();
    for (const a of [-2.6, -2.0, -1.2, -0.5, 0.1]) {
      ellipse(c, x + 4 + Math.cos(a) * 30, 320 + Math.sin(a) * 18, 32, 9, '#16a34a', 2, a);
    }
  };
  palm(80);
  palm(860);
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

  tex(scene, 'tiles3', 160, 32, tilesWorld3);
  tex(scene, 'tiles4', 160, 32, tilesWorld4);
  tex(scene, 'sky3', 960, 540, underwaterSky);
  tex(scene, 'far3', 960, 540, underwaterFar);
  tex(scene, 'near3', 960, 540, underwaterNear);
  tex(scene, 'sky4', 960, 540, (c) => gradientSky(c, '#fb923c', '#fef3c7'));
  tex(scene, 'far4', 960, 540, desertFar);
  tex(scene, 'near4', 960, 540, desertNear);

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
