import Phaser from 'phaser';
import {
  type C, OUT, TAU, tex, finish, circle, ellipse, rrect, poly, line, rng, clouds, drawTree, ribbonPath, groundShadow,
} from './draw';

/*
 * Background layers (960x540, drawn once at startup). Each world has a sky, a far layer and a near layer
 * that scroll at different speeds. The tomb (inside a pyramid) has its own set with no sky.
 * Things meant to stand on the ground are based around y = 425; the level's ground covers y >= 416.
 */

const GROUND = 428;

// ---------------------------------------------------------------- city rooftops

function building(c: C, x: number, w: number, h: number, base: number, body: string, r: () => number, near: boolean): void {
  const top = base - h;
  const lw = near ? 2.5 : 0;
  // body with a shaded right side
  c.beginPath();
  c.rect(x, top, w, h + 60);
  finish(c, body, lw);
  c.fillStyle = 'rgba(15,23,42,0.18)';
  c.fillRect(x + w * 0.72, top, w * 0.28, h + 60);
  // roof ledge
  c.beginPath();
  c.rect(x - 3, top - 6, w + 6, 8);
  finish(c, near ? '#cbd5e1' : 'rgba(224,231,255,0.8)', near ? 2 : 0);
  // windows
  for (let wy = top + 14; wy < base - 6; wy += 22) {
    for (let wx = x + 9; wx < x + w - 13; wx += 17) {
      const lit = r() < (near ? 0.35 : 0.5);
      c.fillStyle = lit ? (near ? '#fde68a' : 'rgba(254,249,195,0.9)') : near ? 'rgba(30,41,59,0.45)' : 'rgba(255,255,255,0.18)';
      c.fillRect(wx, wy, 9, 12);
      if (near && lit) {
        c.fillStyle = 'rgba(255,255,255,0.6)';
        c.fillRect(wx + 1, wy + 1, 3, 4);
      }
    }
  }
  if (!near) return;
  // rooftop details
  const pick = r();
  if (pick < 0.3 && w > 70) {
    // water tower
    const tx = x + w * 0.35;
    line(c, tx - 10, top - 6, tx - 12, top - 26, OUT, 3);
    line(c, tx + 10, top - 6, tx + 12, top - 26, OUT, 3);
    rrect(c, tx - 16, top - 52, 32, 28, 4, '#a16207', 2.5);
    poly(c, [tx - 18, top - 52, tx, top - 64, tx + 18, top - 52], '#78350f', 2.5);
    line(c, tx - 16, top - 42, tx + 16, top - 42, '#713f12', 1.5);
    line(c, tx - 16, top - 33, tx + 16, top - 33, '#713f12', 1.5);
  } else if (pick < 0.6) {
    // AC units
    rrect(c, x + 10, top - 16, 22, 12, 2, '#94a3b8', 2);
    circle(c, x + 21, top - 10, 4, '#64748b', 1.5);
    if (w > 80) rrect(c, x + 40, top - 14, 16, 10, 2, '#94a3b8', 2);
  } else {
    // antenna with a red light
    const ax = x + w * 0.6;
    line(c, ax, top - 6, ax, top - 46, OUT, 3);
    line(c, ax - 8, top - 30, ax + 8, top - 30, OUT, 2);
    circle(c, ax, top - 48, 3.5, '#ef4444', 1.5);
  }
}

function cityFar(c: C): void {
  clouds(c, 11);
  const r = rng(5);
  let x = 0;
  while (x < 930) {
    const w = 60 + Math.floor(r() * 70);
    const h = 150 + r() * 150;
    building(c, x, Math.min(w, 960 - x), h, 470, 'rgba(165,180,252,0.75)', r, false);
    x += w + 8 + Math.floor(r() * 16);
  }
}

function cityNear(c: C): void {
  const r = rng(9);
  const colors = ['#6d72c3', '#5b61b0', '#7c83d6', '#64748b', '#7a6fc0'];
  let x = 6;
  while (x < 900) {
    const w = 72 + Math.floor(r() * 60);
    const h = 90 + r() * 110;
    building(c, x, Math.min(w, 954 - x), h, 450, colors[Math.floor(r() * colors.length)], r, true);
    x += w + 14 + Math.floor(r() * 20);
  }
}

// ---------------------------------------------------------------- playground

function schoolFar(c: C, x: number, base: number, s: number): void {
  const w = 300 * s;
  const h = 150 * s;
  rrect(c, x - w / 2, base - h, w, h, 3, '#e86a6a', 2);
  poly(c, [x - w / 2 - 8 * s, base - h + 4, x, base - h - 55 * s, x + w / 2 + 8 * s, base - h + 4], '#a33b3b', 2);
  rrect(c, x - 30 * s, base - h - 90 * s, 60 * s, 95 * s, 3, '#ef7f7f', 2);
  poly(c, [x - 38 * s, base - h - 86 * s, x, base - h - 128 * s, x + 38 * s, base - h - 86 * s], '#a33b3b', 2);
  circle(c, x, base - h - 55 * s, 16 * s, '#f8fafc', 2);
  line(c, x, base - h - 55 * s, x, base - h - 65 * s, OUT, 2);
  line(c, x, base - h - 55 * s, x + 7 * s, base - h - 52 * s, OUT, 2);
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 2; j++) rrect(c, x - w / 2 + 22 * s + i * 72 * s, base - h + 24 * s + j * 60 * s, 40 * s, 34 * s, 3, '#bfdbfe', 1.5);
  }
  rrect(c, x - 22 * s, base - 64 * s, 44 * s, 64 * s, 4, '#7c2d12', 1.5);
}

function playgroundFar(c: C): void {
  clouds(c, 21);
  // two layers of rolling hills
  c.fillStyle = '#a7f3d0';
  c.beginPath();
  c.moveTo(0, 540);
  for (let x = 0; x <= 960; x += 20) c.lineTo(x, 380 + Math.sin(x / 120) * 26 + Math.sin(x / 47) * 8);
  c.lineTo(960, 540);
  c.fill();
  c.fillStyle = '#86efac';
  c.beginPath();
  c.moveTo(0, 540);
  for (let x = 0; x <= 960; x += 20) c.lineTo(x, 410 + Math.sin(x / 90 + 2) * 18);
  c.lineTo(960, 540);
  c.fill();
  schoolFar(c, 700, 430, 0.75);
  drawTree(c, 520, 432, 0.55, 3);
  drawTree(c, 880, 432, 0.5, 7);
  drawTree(c, 120, 430, 0.6, 11);
}

function swingSet(c: C, x: number): void {
  const top = GROUND - 150;
  const w = 170;
  // A-frame legs
  for (const lx of [x, x + w]) {
    line(c, lx, top, lx - 30, GROUND, OUT, 9);
    line(c, lx, top, lx - 30, GROUND, '#2563eb', 5);
    line(c, lx, top, lx + 30, GROUND, OUT, 9);
    line(c, lx, top, lx + 30, GROUND, '#2563eb', 5);
  }
  line(c, x - 4, top, x + w + 4, top, OUT, 10);
  line(c, x - 4, top, x + w + 4, top, '#3b82f6', 6);
  // two swings, one swinging
  const swing = (sx: number, tilt: number) => {
    const sy = GROUND - 40;
    const bx = sx + tilt;
    c.strokeStyle = '#64748b';
    c.lineWidth = 2;
    c.setLineDash([4, 3]);
    for (const off of [-12, 12]) {
      c.beginPath();
      c.moveTo(sx + off, top + 4);
      c.lineTo(bx + off, sy);
      c.stroke();
    }
    c.setLineDash([]);
    rrect(c, bx - 18, sy - 3, 36, 9, 4, '#ef4444', 2);
  };
  swing(x + 50, 0);
  swing(x + 120, 26);
}

function slide(c: C, x: number): void {
  const deck = GROUND - 120;
  // ladder
  line(c, x, GROUND, x + 8, deck, OUT, 8);
  line(c, x, GROUND, x + 8, deck, '#f59e0b', 4);
  line(c, x + 26, GROUND, x + 34, deck, OUT, 8);
  line(c, x + 26, GROUND, x + 34, deck, '#f59e0b', 4);
  for (let i = 1; i < 6; i++) {
    const t = i / 6;
    line(c, x + 8 * (1 - t) + 1, GROUND - (GROUND - deck) * t, x + 26 + 8 * t - 1, GROUND - (GROUND - deck) * t, '#334155', 3);
  }
  // deck, posts and roof
  rrect(c, x + 4, deck - 6, 52, 10, 3, '#16a34a', 2.5);
  line(c, x + 8, deck - 6, x + 8, deck - 50, OUT, 5);
  line(c, x + 52, deck - 6, x + 52, deck - 50, OUT, 5);
  poly(c, [x - 4, deck - 48, x + 30, deck - 78, x + 64, deck - 48], '#facc15', 2.5);
  // the slide itself
  ribbonPath(c, { x: x + 54, y: deck - 2 }, { x: x + 120, y: deck + 10 }, { x: x + 170, y: GROUND - 10 }, () => 9);
  finish(c, '#f97316', 2.5);
  ribbonPath(c, { x: x + 54, y: deck - 8 }, { x: x + 120, y: deck + 4 }, { x: x + 170, y: GROUND - 16 }, () => 2);
  finish(c, '#fdba74', 0);
  line(c, x + 168, GROUND - 10, x + 168, GROUND, OUT, 4);
}

function climbingDome(c: C, cx: number): void {
  const r = 70;
  const cy = GROUND;
  const bar = (draw: () => void, color: string) => {
    c.beginPath();
    draw();
    c.strokeStyle = OUT;
    c.lineWidth = 7;
    c.stroke();
    c.beginPath();
    draw();
    c.strokeStyle = color;
    c.lineWidth = 4;
    c.stroke();
  };
  // longitudes
  for (const k of [-0.7, -0.35, 0, 0.35, 0.7]) {
    bar(() => c.ellipse(cx, cy, Math.abs(k) * r + 1, r, 0, Math.PI, TAU), k === 0 ? '#ef4444' : '#22c55e');
  }
  // latitudes
  for (const h of [0.35, 0.7]) {
    const y = cy - r * h;
    const half = r * Math.sqrt(1 - h * h);
    bar(() => {
      c.moveTo(cx - half, y);
      c.lineTo(cx + half, y);
    }, '#3b82f6');
  }
  bar(() => c.arc(cx, cy, r, Math.PI, TAU), '#ef4444');
}

function seesaw(c: C, x: number): void {
  poly(c, [x - 14, GROUND, x, GROUND - 30, x + 14, GROUND], '#a855f7', 2.5);
  c.save();
  c.translate(x, GROUND - 30);
  c.rotate(-0.22);
  rrect(c, -80, -6, 160, 11, 5, '#facc15', 2.5);
  for (const hx of [-62, 62]) {
    line(c, hx, -6, hx, -20, OUT, 5);
    line(c, hx - 7, -20, hx + 7, -20, OUT, 5);
  }
  c.restore();
}

function springDuck(c: C, x: number): void {
  // spring coil
  for (let i = 0; i < 5; i++) ellipse(c, x, GROUND - 6 - i * 7, 10, 4, 'rgba(0,0,0,0)', 2.5);
  // duck
  ellipse(c, x, GROUND - 52, 26, 17, '#facc15');
  circle(c, x + 18, GROUND - 76, 12, '#facc15');
  poly(c, [x + 28, GROUND - 78, x + 42, GROUND - 74, x + 28, GROUND - 70], '#f97316', 2);
  circle(c, x + 21, GROUND - 79, 2.2, OUT, 0);
  ellipse(c, x - 8, GROUND - 54, 12, 7, '#fde047', 2, 0.3);
  line(c, x + 4, GROUND - 62, x + 4, GROUND - 74, OUT, 4);
  line(c, x - 4, GROUND - 72, x + 12, GROUND - 72, OUT, 4);
}

function playgroundNear(c: C): void {
  // fence along the back
  c.fillStyle = '#f8fafc';
  c.strokeStyle = 'rgba(30,41,59,0.35)';
  c.lineWidth = 1.5;
  for (let x = 0; x < 960; x += 24) {
    c.beginPath();
    c.moveTo(x, GROUND - 2);
    c.lineTo(x, GROUND - 34);
    c.lineTo(x + 5, GROUND - 40);
    c.lineTo(x + 10, GROUND - 34);
    c.lineTo(x + 10, GROUND - 2);
    c.closePath();
    c.fill();
    c.stroke();
  }
  c.fillRect(0, GROUND - 28, 960, 5);
  c.fillRect(0, GROUND - 14, 960, 5);
  drawTree(c, 300, GROUND + 2, 0.85, 5);
  drawTree(c, 900, GROUND + 2, 0.75, 9);
  for (const [x, rx] of [[110, 90], [400, 110], [610, 80], [770, 70]]) groundShadow(c, x, GROUND, rx, 7);
  swingSet(c, 40);
  slide(c, 330);
  climbingDome(c, 610);
  seesaw(c, 770);
  springDuck(c, 880);
}

// ---------------------------------------------------------------- underwater

function kelp(c: C, x: number, h: number, seed: number): void {
  const r = rng(seed);
  const segs = 6;
  let px = x;
  let py = GROUND;
  for (let i = 0; i < segs; i++) {
    const ny = py - h / segs;
    const nx = x + Math.sin(i * 1.3 + seed) * 10;
    ribbonPath(c, { x: px, y: py }, { x: (px + nx) / 2 + (i % 2 ? 8 : -8), y: (py + ny) / 2 }, { x: nx, y: ny }, (t) => 4.5 - (i + t) * 0.4);
    finish(c, '#15803d', 2);
    // leaf blade
    const side = i % 2 ? 1 : -1;
    const a = side > 0 ? -0.5 : Math.PI + 0.5;
    ellipse(c, nx + Math.cos(a) * 14, ny + Math.sin(a) * 10 + 6, 16, 5.5, r() < 0.5 ? '#22c55e' : '#16a34a', 2, a);
    px = nx;
    py = ny;
  }
}

function branchCoral(c: C, x: number, color: string, s: number): void {
  const branch = (bx: number, by: number, ang: number, len: number, depth: number) => {
    const ex = bx + Math.cos(ang) * len;
    const ey = by + Math.sin(ang) * len;
    c.beginPath();
    c.moveTo(bx, by);
    c.lineTo(ex, ey);
    c.strokeStyle = OUT;
    c.lineWidth = (depth + 2) * 3 * s + 3;
    c.stroke();
    c.strokeStyle = color;
    c.lineWidth = (depth + 2) * 3 * s;
    c.stroke();
    if (depth > 0) {
      branch(ex, ey, ang - 0.45, len * 0.72, depth - 1);
      branch(ex, ey, ang + 0.4, len * 0.68, depth - 1);
    } else {
      circle(c, ex, ey, 3.5 * s + 1, color, 2);
    }
  };
  branch(x, GROUND, -Math.PI / 2, 34 * s, 2);
}

function brainCoral(c: C, x: number, s: number): void {
  c.beginPath();
  c.arc(x, GROUND, 28 * s, Math.PI, TAU);
  c.closePath();
  finish(c, '#fb7185', 2.5);
  c.strokeStyle = '#e11d48';
  c.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    c.beginPath();
    for (let a = 0; a <= Math.PI; a += 0.25) {
      const rr = (8 + i * 5) * s + Math.sin(a * 6) * 2;
      const px = x + Math.cos(Math.PI + a) * rr;
      const py = GROUND + Math.sin(Math.PI + a) * rr;
      if (a === 0) c.moveTo(px, py);
      else c.lineTo(px, py);
    }
    c.stroke();
  }
}

function rock(c: C, x: number, w: number, h: number): void {
  c.beginPath();
  c.ellipse(x, GROUND, w, h, 0, Math.PI, TAU);
  c.closePath();
  finish(c, '#64748b', 2.5);
  c.fillStyle = 'rgba(255,255,255,0.18)';
  c.beginPath();
  c.ellipse(x - w * 0.3, GROUND - h * 0.6, w * 0.35, h * 0.2, -0.2, 0, TAU);
  c.fill();
}

function starfish(c: C, x: number, y: number, s: number, color: string): void {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const rr = (i % 2 ? 4 : 10) * s;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = x + Math.cos(a) * rr;
    const py = y + Math.sin(a) * rr;
    if (i === 0) c.moveTo(px, py);
    else c.lineTo(px, py);
  }
  c.closePath();
  finish(c, color, 2);
}

function anchor(c: C, x: number): void {
  const top = GROUND - 120;
  // rope
  c.beginPath();
  c.moveTo(x, top - 12);
  c.quadraticCurveTo(x - 40, top - 80, x - 10, top - 200);
  c.strokeStyle = '#a16207';
  c.lineWidth = 3;
  c.setLineDash([5, 3]);
  c.stroke();
  c.setLineDash([]);
  c.beginPath();
  c.arc(x, top - 8, 8, 0, TAU);
  c.strokeStyle = OUT;
  c.lineWidth = 7;
  c.stroke();
  c.strokeStyle = '#475569';
  c.lineWidth = 4;
  c.stroke();
  rrect(c, x - 5, top, 10, 110, 3, '#475569', 2.5);
  rrect(c, x - 26, top + 22, 52, 9, 4, '#475569', 2.5);
  c.beginPath();
  c.arc(x, GROUND - 40, 38, 0.15 * Math.PI, 0.85 * Math.PI);
  c.strokeStyle = OUT;
  c.lineWidth = 12;
  c.stroke();
  c.strokeStyle = '#475569';
  c.lineWidth = 8;
  c.stroke();
  poly(c, [x - 44, GROUND - 32, x - 30, GROUND - 22, x - 40, GROUND - 14], '#475569', 2);
  poly(c, [x + 44, GROUND - 32, x + 30, GROUND - 22, x + 40, GROUND - 14], '#475569', 2);
}

function underwaterNear(c: C): void {
  kelp(c, 40, 240, 1);
  kelp(c, 70, 170, 2);
  kelp(c, 330, 280, 3);
  kelp(c, 560, 200, 4);
  kelp(c, 860, 260, 5);
  kelp(c, 890, 180, 6);
  rock(c, 150, 70, 40);
  rock(c, 470, 50, 28);
  rock(c, 760, 80, 46);
  anchor(c, 660);
  branchCoral(c, 200, '#fb7185', 1);
  branchCoral(c, 420, '#f97316', 0.9);
  branchCoral(c, 800, '#c084fc', 1.1);
  brainCoral(c, 255, 1);
  brainCoral(c, 930, 0.8);
  starfish(c, 130, GROUND - 34, 1.3, '#f97316');
  starfish(c, 770, GROUND - 40, 1.1, '#facc15');
}

// ---------------------------------------------------------------- desert

function desertFar(c: C): void {
  clouds(c, 61);
  // distant pyramids with a lit and a shaded face
  const pyramid = (x: number, base: number, h: number) => {
    poly(c, [x - h * 0.9, base, x, base - h, x + h * 0.9, base], '#f59e0b', 0);
    poly(c, [x, base - h, x + h * 0.9, base, x + h * 0.2, base], 'rgba(120,53,15,0.25)', 0);
  };
  pyramid(640, 420, 170);
  pyramid(800, 420, 120);
  // dunes, each with a shaded back slope
  const dune = (x: number, base: number, w: number, h: number) => {
    c.fillStyle = '#fcd34d';
    c.beginPath();
    c.moveTo(x - w, base);
    c.quadraticCurveTo(x - w * 0.2, base - h * 2, x + w, base);
    c.fill();
    c.fillStyle = 'rgba(217,119,6,0.22)';
    c.beginPath();
    c.moveTo(x - w * 0.05, base - h * 0.98);
    c.quadraticCurveTo(x + w * 0.5, base - h * 0.7, x + w, base);
    c.lineTo(x + w * 0.3, base);
    c.closePath();
    c.fill();
  };
  dune(160, 470, 320, 70);
  dune(620, 480, 380, 60);
  dune(960, 470, 260, 70);
}

// ---------------------------------------------------------------- tomb (inside a pyramid)

function tombSky(c: C): void {
  const g = c.createLinearGradient(0, 0, 0, 540);
  g.addColorStop(0, '#2a1d10');
  g.addColorStop(1, '#4a3520');
  c.fillStyle = g;
  c.fillRect(0, 0, 960, 540);
  // big sandstone blocks
  c.strokeStyle = 'rgba(0,0,0,0.35)';
  c.lineWidth = 2;
  for (let y = 0; y < 540; y += 44) {
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(960, y);
    c.stroke();
    const off = (y / 44) % 2 ? 0 : 60;
    for (let x = off; x < 960; x += 120) {
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x, y + 44);
      c.stroke();
    }
  }
}

/** A carved hieroglyph, drawn in a darker tone of the wall. */
function glyph(c: C, kind: number, x: number, y: number): void {
  c.strokeStyle = 'rgba(30,18,8,0.75)';
  c.fillStyle = 'rgba(30,18,8,0.75)';
  c.lineWidth = 2.5;
  c.beginPath();
  switch (kind % 6) {
    case 0: // eye
      c.ellipse(x, y, 11, 6, 0, 0, TAU);
      c.stroke();
      c.beginPath();
      c.arc(x, y, 3, 0, TAU);
      c.fill();
      c.beginPath();
      c.moveTo(x - 2, y + 6);
      c.quadraticCurveTo(x - 4, y + 14, x + 4, y + 14);
      c.stroke();
      break;
    case 1: // ankh
      c.ellipse(x, y - 7, 5, 6, 0, 0, TAU);
      c.moveTo(x, y - 1);
      c.lineTo(x, y + 14);
      c.moveTo(x - 8, y + 2);
      c.lineTo(x + 8, y + 2);
      c.stroke();
      break;
    case 2: // bird
      c.ellipse(x, y + 2, 9, 5, 0, 0, TAU);
      c.fill();
      c.beginPath();
      c.arc(x + 8, y - 4, 3.5, 0, TAU);
      c.fill();
      c.beginPath();
      c.moveTo(x - 4, y + 7);
      c.lineTo(x - 4, y + 14);
      c.moveTo(x + 2, y + 7);
      c.lineTo(x + 2, y + 14);
      c.stroke();
      break;
    case 3: // water
      for (let k = 0; k < 3; k++) {
        c.moveTo(x - 10, y - 6 + k * 6);
        for (let i = 0; i <= 4; i++) c.lineTo(x - 10 + i * 5, y - 6 + k * 6 + (i % 2 ? -3 : 0));
      }
      c.stroke();
      break;
    case 4: // scarab
      c.ellipse(x, y + 2, 6, 8, 0, 0, TAU);
      c.fill();
      c.beginPath();
      c.moveTo(x - 6, y - 2);
      c.lineTo(x - 13, y - 8);
      c.moveTo(x + 6, y - 2);
      c.lineTo(x + 13, y - 8);
      c.stroke();
      break;
    default: // feather
      c.moveTo(x, y + 14);
      c.quadraticCurveTo(x - 7, y, x, y - 14);
      c.quadraticCurveTo(x + 7, y, x, y + 14);
      c.fill();
  }
}

function tombFar(c: C): void {
  // carved panels with columns of hieroglyphs
  for (let px = 30; px < 960; px += 240) {
    rrect(c, px, 70, 180, 300, 6, 'rgba(166,124,70,0.55)', 0);
    c.strokeStyle = 'rgba(30,18,8,0.5)';
    c.lineWidth = 3;
    c.strokeRect(px + 6, 76, 168, 288);
    for (let col = 0; col < 4; col++) {
      for (let row = 0; row < 7; row++) glyph(c, col * 3 + row + px, px + 30 + col * 40, 104 + row * 38);
    }
  }
  // a painted frieze along the top
  for (let x = 0; x < 960; x += 24) {
    c.fillStyle = ['#2563eb', '#b91c1c', '#ca8a04'][(x / 24) % 3];
    c.fillRect(x, 30, 20, 14);
  }
}

function torch(c: C, x: number, y: number): void {
  const glow = c.createRadialGradient(x, y - 18, 4, x, y - 18, 90);
  glow.addColorStop(0, 'rgba(253,186,116,0.55)');
  glow.addColorStop(1, 'rgba(253,186,116,0)');
  c.fillStyle = glow;
  c.fillRect(x - 90, y - 108, 180, 180);
  poly(c, [x - 10, y - 6, x + 10, y - 6, x + 5, y + 26, x - 5, y + 26], '#78350f', 2);
  rrect(c, x - 13, y - 12, 26, 8, 3, '#a16207', 2);
  c.beginPath();
  c.moveTo(x - 11, y - 12);
  c.quadraticCurveTo(x - 14, y - 34, x, y - 52);
  c.quadraticCurveTo(x + 14, y - 34, x + 11, y - 12);
  c.closePath();
  finish(c, '#f97316', 2);
  c.beginPath();
  c.moveTo(x - 6, y - 12);
  c.quadraticCurveTo(x - 7, y - 26, x, y - 38);
  c.quadraticCurveTo(x + 7, y - 26, x + 6, y - 12);
  c.closePath();
  finish(c, '#fde047', 0);
}

function pillar(c: C, x: number): void {
  const w = 54;
  rrect(c, x - w / 2, 70, w, GROUND - 60, 4, '#c9a26b', 2.5);
  c.fillStyle = 'rgba(0,0,0,0.18)';
  c.fillRect(x + w * 0.18, 72, w * 0.32 - 2, GROUND - 64);
  for (let y = 110; y < GROUND; y += 60) line(c, x - w / 2 + 3, y, x + w / 2 - 3, y, 'rgba(60,40,20,0.45)', 2);
  // lotus capital
  poly(c, [x - 40, 70, x - 26, 30, x - 10, 58, x, 24, x + 10, 58, x + 26, 30, x + 40, 70], '#16a34a', 2.5);
  rrect(c, x - 42, 64, 84, 12, 3, '#2563eb', 2.5);
  rrect(c, x - 34, GROUND - 14, 68, 14, 3, '#a8814f', 2.5);
}

function sarcophagus(c: C, x: number): void {
  rrect(c, x - 26, GROUND - 120, 52, 120, 24, '#eab308', 2.5);
  circle(c, x, GROUND - 94, 16, '#fde68a', 2);
  rrect(c, x - 13, GROUND - 102, 26, 6, 3, '#1e3a8a', 0);
  circle(c, x - 5, GROUND - 96, 2, OUT, 0);
  circle(c, x + 5, GROUND - 96, 2, OUT, 0);
  for (let i = 0; i < 4; i++) line(c, x - 20, GROUND - 70 + i * 14, x + 20, GROUND - 70 + i * 14, i % 2 ? '#2563eb' : '#b91c1c', 4);
}

function jar(c: C, x: number, head: string): void {
  c.beginPath();
  c.moveTo(x - 10, GROUND);
  c.quadraticCurveTo(x - 18, GROUND - 26, x - 9, GROUND - 40);
  c.lineTo(x + 9, GROUND - 40);
  c.quadraticCurveTo(x + 18, GROUND - 26, x + 10, GROUND);
  c.closePath();
  finish(c, '#e7d3a8', 2);
  circle(c, x, GROUND - 47, 9, head, 2);
  line(c, x - 9, GROUND - 22, x + 9, GROUND - 22, '#78350f', 2);
}

function tombNear(c: C): void {
  pillar(c, 90);
  pillar(c, 520);
  torch(c, 260, 220);
  torch(c, 760, 220);
  sarcophagus(c, 380);
  jar(c, 640, '#3b82f6');
  jar(c, 672, '#22c55e');
  jar(c, 704, '#b91c1c');
  pillar(c, 880);
}

// ---------------------------------------------------------------- entry point

/** Registers the background textures. Runs before the older art so these keys win. */
export function generateSceneArt(scene: Phaser.Scene): void {
  tex(scene, 'far1', 960, 540, cityFar);
  tex(scene, 'near1', 960, 540, cityNear);
  tex(scene, 'far2', 960, 540, playgroundFar);
  tex(scene, 'near2', 960, 540, playgroundNear);
  tex(scene, 'near3', 960, 540, underwaterNear);
  tex(scene, 'far4', 960, 540, desertFar);
  tex(scene, 'skytomb', 960, 540, tombSky);
  tex(scene, 'fartomb', 960, 540, tombFar);
  tex(scene, 'neartomb', 960, 540, tombNear);
}
