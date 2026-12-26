import Phaser from 'phaser';
import { type C, OUT, TAU, tex, finish, circle, ellipse, rrect, poly, line, rng, dirtTile, crackedTile, gradientSky, clouds, drawPalm, featherWing, autoTiles, TILESET_W, surfaceSunburst, roundRectPath } from './draw';
import { shade, shadeEllipse, googly, brow, cheek, tongue, spiralEye, wobblyMouth, ouchEye, grit, sweat, smile, dangerHalo } from './artKit';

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
  for (const [x, s] of [[6, -1], [42, 1]] as const) {
    circle(c, x, 9, 6, R);
    shadeEllipse(c, x, 9, 6, 6, 0.6);
    poly(c, [x + s * 4, 6, x, 3, x, 8], '#fecaca', 1);
  }
  ellipse(c, 24, 17, 15, 9, R);
  shadeEllipse(c, 24, 17, 15, 9, 0.62);
  // robot plate with bolts
  rrect(c, 14, 10.5, 20, 5, 2, '#9ca3af', 1.5);
  line(c, 16, 11.8, 22, 11.8, 'rgba(255,255,255,0.6)', 1);
  for (const x of [16.5, 31.5]) circle(c, x, 13.6, 0.9, '#475569', 0);
  // eye stalks with big googly eyes
  line(c, 20, 10, 19, 5, OUT, 2);
  line(c, 28, 10, 29, 5, OUT, 2);
  googly(c, 19, 4.3, 3.8, 0.45, 0.15, 1.4);
  googly(c, 29, 4.3, 3.8, 0.45, 0.15, 1.4);
  // cheeky grin, tongue out, rosy cheeks
  tongue(c, 26.5, 20.6, 3, 3.6, 1);
  smile(c, 24, 19.5, 4.5, 1.5);
  cheek(c, 15.5, 19, 2.6, 1.6);
  cheek(c, 32.5, 19, 2.6, 1.6);
}

function drawFish(c: C, f: number): void {
  // Warm red-orange, so it stands out against the blue water.
  const B = '#f97316';
  const F = '#dc2626';
  // forked tail
  poly(c, [11, 15, 2, 6 + (f ? 1 : 0), 5, 15, 2, 24 - (f ? 1 : 0)], F, 2);
  // dorsal fin
  c.beginPath();
  c.moveTo(16, 7);
  c.quadraticCurveTo(22, f ? -1 : 1, 30, 6);
  c.closePath();
  finish(c, F, 2);
  // body with clownfish stripes
  ellipse(c, 24, 15, 15, 9.5, B);
  c.save();
  c.beginPath();
  c.ellipse(24, 15, 15, 9.5, 0, 0, TAU);
  c.clip();
  for (const x of [17, 27]) {
    c.fillStyle = '#ffffff';
    c.fillRect(x, 0, 5, 30);
    c.fillStyle = OUT;
    c.fillRect(x - 1, 0, 1.2, 30);
    c.fillRect(x + 5, 0, 1.2, 30);
  }
  c.restore();
  shadeEllipse(c, 24, 15, 15, 9.5, 0.62);
  ellipse(c, 24, 15, 15, 9.5, 'rgba(0,0,0,0)', 2.5);
  // robot jaw plate with a rivet
  c.beginPath();
  c.moveTo(34, 17);
  c.lineTo(40, 15);
  c.quadraticCurveTo(39, 22, 33, 22);
  c.closePath();
  finish(c, '#94a3b8', 1.8);
  circle(c, 35.5, 19.5, 0.9, '#475569', 0);
  // pectoral fin
  ellipse(c, 22, 19, 5, 2.5, '#fdba74', 1.5, f ? 0.5 : 0.2);
  // cheeky face: googly eye, raised brow, grin and a rosy cheek
  googly(c, 33, 11, 4.4, 0.5, 0.1, 1.5);
  brow(c, 33.5, 5.4, 7, 0.9, 1.5);
  c.beginPath();
  c.moveTo(36.5, 14.5);
  c.quadraticCurveTo(39, 16, 41.5, 13.5);
  c.strokeStyle = OUT;
  c.lineWidth = 1.4;
  c.stroke();
  cheek(c, 29.5, 16, 2.4, 1.5);
}

function drawJelly(c: C, f: number): void {
  // tentacles, outlined like everything else
  for (let i = 0; i < 4; i++) {
    const x = 10.5 + i * 5;
    const wiggle = () => {
      c.beginPath();
      c.moveTo(x, 20);
      c.quadraticCurveTo(x + (f ? 4 : -4) * (i % 2 ? -1 : 1), 29, x, 38);
    };
    wiggle();
    c.strokeStyle = OUT;
    c.lineWidth = 4.5;
    c.stroke();
    wiggle();
    c.strokeStyle = '#d8b4fe';
    c.lineWidth = 2.2;
    c.stroke();
  }
  // bell with a frilly rim
  const bell = () => {
    c.beginPath();
    c.arc(18, 21, 14, Math.PI, TAU);
    for (let i = 0; i < 6; i++) {
      const x0 = 32 - i * (28 / 6);
      c.arc(x0 - 28 / 12, 21, 28 / 12, 0, Math.PI);
    }
    c.closePath();
  };
  bell();
  finish(c, 'rgba(232,121,249,0.92)', 2.5);
  shade(c, bell, 4, 7, 28, 16.5, 0.7);
  // robot antenna light
  line(c, 18, 7, 18, 3.5, OUT, 2);
  circle(c, 18, 3, 2.4, '#facc15', 1.3);
  circle(c, 17.3, 2.3, 0.7, '#ffffff', 0);
  // two big eyes, a little smile and rosy cheeks
  googly(c, 13, 14, 3.6, 0.2, 0.3, 1.4);
  googly(c, 23, 14, 3.6, 0.2, 0.3, 1.4);
  smile(c, 18, 19, 2.6, 1.4);
  cheek(c, 8.5, 18, 2, 1.3);
  cheek(c, 27.5, 18, 2, 1.3);
}

// ---------------------------------------------------------------- desert enemies

function drawMummy(c: C, f: number, unwrapped: boolean): void {
  // Cool grey-white wraps with darker lines, so it reads against the sand.
  const W = '#e9eef3';
  const LINES = '#7b8794';
  const s = f ? 3 : 0;
  rrect(c, 16 - s, 36, 7, 11, 3, W);
  rrect(c, 25 + s, 36, 7, 11, 3, W);
  rrect(c, 13, 18, 22, 21, 7, W);
  // arms reaching forward
  rrect(c, 30, 21, 15, 6, 3, W);
  circle(c, 24, 12, 10, W);
  c.strokeStyle = LINES;
  c.lineWidth = 1.5;
  for (let y = 5; y < 40; y += 5) {
    c.beginPath();
    c.moveTo(14, y + 2);
    c.lineTo(34, y);
    c.stroke();
  }
  shade(c, () => {
    c.beginPath();
    roundRectPath(c, 13, 18, 22, 21, 7);
  }, 13, 18, 22, 21, 0.6);
  shadeEllipse(c, 24, 12, 10, 10, 0.75);
  // one big sleepy eye peeking through a gap in the bandages
  ellipse(c, 27, 12, 6, 5, '#475569', 0);
  googly(c, 27, 12, 4.4, 0.1, 0.35, 1.5);
  c.beginPath();
  c.moveTo(22.4, 12.6);
  c.arc(27, 12, 4.4, Math.PI * 1.05, Math.PI * 1.95);
  c.quadraticCurveTo(27, 14, 22.4, 12.6);
  c.closePath();
  finish(c, W, 1.5);
  // a small "o" mouth
  circle(c, 25, 18.2, 1.5, '#475569', 1.2);
  // bandage bow on top
  ellipse(c, 19.5, 3.2, 4, 2.4, W, 1.4, -0.4);
  ellipse(c, 27, 3, 4, 2.4, W, 1.4, 0.4);
  circle(c, 23.3, 3.4, 1.8, W, 1.4);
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
    circle(c, 21.5, 29.5, 0.9, '#475569', 0);
    circle(c, 26.5, 29.5, 0.9, '#475569', 0);
  }
}

function drawScarab(c: C, f: number): void {
  // far-side legs (behind the shell)
  for (const x of [9, 15, 21]) line(c, x, 13, x + (f ? -2 : 2), 19, '#164e63', 2);
  // shell with gold wing-case markings
  ellipse(c, 14, 10.5, 11, 7.5, '#0e7490');
  c.save();
  c.beginPath();
  c.ellipse(14, 10.5, 11, 7.5, 0, 0, TAU);
  c.clip();
  c.strokeStyle = '#facc15';
  c.lineWidth = 1.5;
  c.beginPath();
  c.moveTo(14, 3);
  c.lineTo(14, 18);
  c.moveTo(6, 6);
  c.quadraticCurveTo(10, 10, 7, 15);
  c.moveTo(22, 6);
  c.quadraticCurveTo(18, 10, 21, 15);
  c.stroke();
  for (const [x, y] of [[9.5, 8.5], [18.5, 8.5]]) circle(c, x, y, 1.3, '#facc15', 0);
  c.restore();
  shadeEllipse(c, 14, 10.5, 11, 7.5, 0.62);
  ellipse(c, 14, 10.5, 11, 7.5, 'rgba(0,0,0,0)', 2.5);
  // near-side legs
  for (const x of [7, 13, 19]) line(c, x, 15, x + (f ? 2 : -2), 21, OUT, 2.2);
  // head with a little gold horn and one big eye
  poly(c, [26, 8, 30.5, 1.5, 29.5, 9], '#facc15', 1.3);
  circle(c, 25.5, 12, 5, '#155e75', 2);
  googly(c, 26.5, 11.5, 3.3, 0.5, 0.1, 1.2);
  cheek(c, 27, 15.4, 1.6, 1);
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

function drawShark(c: C, mode: 'normal' | 'open' | 'tired' | 'ouch', teeth = SHARK_TEETH): void {
  const G = '#64748b';
  const L = '#cbd5e1';
  // tail
  poly(c, [4, 20, 34, 46, 4, 80, 18, 50], G);
  // dorsal and pectoral fins
  poly(c, [84, 26, 104, 2, 116, 28], G);
  poly(c, [96, 64, 112, 92, 124, 64], G, 2.5);
  // body
  const body = () => {
    c.beginPath();
    c.moveTo(24, 50);
    c.quadraticCurveTo(70, 14, 150, 24);
    c.quadraticCurveTo(196, 34, 198, 52);
    c.quadraticCurveTo(190, 72, 150, 76);
    c.quadraticCurveTo(70, 84, 24, 50);
    c.closePath();
  };
  body();
  finish(c, G, 2.5);
  // belly
  c.beginPath();
  c.moveTo(60, 62);
  c.quadraticCurveTo(120, 80, 180, 62);
  c.quadraticCurveTo(120, 70, 60, 62);
  finish(c, L, 0);
  shade(c, body, 24, 20, 174, 60, 0.66);
  // robot panels and rivets
  rrect(c, 64, 36, 40, 18, 5, '#94a3b8', 2);
  line(c, 68, 39, 84, 39, 'rgba(255,255,255,0.55)', 1.5);
  for (const x of [70, 82, 94]) circle(c, x, 45, 2, '#475569', 0);
  for (const x of [124, 130, 136]) line(c, x, 40, x - 3, 54, '#334155', 2);
  const fang = (x0: number, y0: number, x1: number, y1: number, x2: number, y2: number) => {
    c.beginPath();
    c.moveTo(x0, y0);
    c.lineTo(x1, y1);
    c.lineTo(x2, y2);
    c.fillStyle = '#ffffff';
    c.fill();
    c.strokeStyle = OUT;
    c.lineWidth = 1.3;
    c.stroke();
  };
  // mouth
  if (mode === 'open') {
    poly(c, [150, 54, 198, 46, 198, 74, 156, 70], '#7f1d1d', 2.5);
    // Top teeth (the ones it shoots); missing ones are gone from the front of the jaw.
    for (let i = 0; i < teeth; i++) {
      const x = 156 + i * 7;
      fang(x, 52, x + 3.5, 60, x + 7, 51);
    }
    for (let x = 158; x < 196; x += 8) fang(x, 71, x + 4, 63, x + 8, 71);
  } else if (mode === 'ouch') {
    grit(c, 156, 54, 38, 11, 2);
  } else {
    if (mode === 'tired') {
      wobblyMouth(c, 156, 194, 60, 1.6, 3, 2.5);
      tongue(c, 184, 61, 8, 14, 2);
    } else {
      // a cheeky grin
      c.beginPath();
      c.moveTo(156, 59);
      c.quadraticCurveTo(178, 68, 196, 53);
      c.strokeStyle = OUT;
      c.lineWidth = 2.5;
      c.stroke();
    }
    for (let i = 0; i < teeth; i++) {
      const x = 160 + i * 5.5;
      const y = mode === 'tired' ? 61 : 61.5 - i * 0.6;
      fang(x, y, x + 2.5, y + 5, x + 5, y - 0.5);
    }
  }
  // eye
  if (mode === 'tired') {
    spiralEye(c, 170, 38, 8, 2.2);
  } else if (mode === 'ouch') {
    ouchEye(c, 170, 37, 9, 2.2);
    sweat(c, 152, 20, 1.4);
  } else {
    googly(c, 170, 38, 8, 0.5, 0.1, 2.2);
    brow(c, 170, 27, 18, mode === 'open' ? 1.5 : 3, 3.5);
    cheek(c, 162, 52, 5, 3);
  }
}

function drawSphinx(c: C, mode: 'normal' | 'glow' | 'fire' | 'tired' | 'ouch'): void {
  const S = '#e7b768';
  const D = '#b7853e';
  const glow = mode === 'glow' || mode === 'fire';
  const rpath = (x: number, y: number, w: number, h: number, r: number) => () => {
    c.beginPath();
    roundRectPath(c, x, y, w, h, r);
  };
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
  shade(c, rpath(14, 80, 120, 46, 20), 14, 80, 120, 46, 0.6);
  ellipse(c, 34, 112, 20, 16, D);
  // front paws with claws
  const claws = (x: number, y: number) => {
    for (let i = 0; i < 3; i++) poly(c, [x, y + i * 4.5, x + 6, y + 1.5 + i * 4.5, x, y + 3 + i * 4.5], '#f8fafc', 1.2);
  };
  rrect(c, 110, 116, 70, 16, 8, S);
  shade(c, rpath(110, 116, 70, 16, 8), 110, 116, 70, 16, 0.55, false);
  claws(179, 117.5);
  rrect(c, 104, 104, 70, 16, 8, S);
  shade(c, rpath(104, 104, 70, 16, 8), 104, 104, 70, 16, 0.55, false);
  claws(173, 105.5);
  for (const x of [160, 166]) line(c, x, 106, x, 116, D, 1.5);
  // chest
  rrect(c, 102, 56, 46, 62, 14, S);
  shade(c, rpath(102, 56, 46, 62, 14), 102, 56, 46, 62, 0.7);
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
  shade(c, rpath(112, 20, 44, 50, 14), 112, 20, 44, 50, 0.78);
  rrect(c, 120, 10, 28, 14, 5, '#facc15');
  line(c, 124, 13, 132, 13, 'rgba(255,255,255,0.7)', 1.5);
  circle(c, 134, 10, 4, '#ef4444', 1.5);
  // nemes flaps hanging down either side, framing the face
  const flap = (pts: number[]) => {
    poly(c, pts, '#2563eb', 2.5);
    c.save();
    c.beginPath();
    c.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    c.closePath();
    c.clip();
    c.strokeStyle = '#facc15';
    c.lineWidth = 3.5;
    for (let y = 46; y < 100; y += 9) line(c, pts[0] - 8, y, pts[2] + 8, y + 1, '#facc15', 3.5);
    c.restore();
    poly(c, pts, 'rgba(0,0,0,0)', 2.5);
  };
  flap([104, 40, 116, 44, 118, 96, 102, 98]);
  flap([152, 44, 164, 40, 166, 98, 150, 96]);
  // beard
  rrect(c, 129, 66, 10, 22, 3, '#1e3a8a');
  line(c, 130, 72, 138, 72, '#facc15', 1.5);
  line(c, 130, 79, 138, 79, '#facc15', 1.5);
  // eyes and brows
  if (mode === 'tired') {
    for (const x of [124, 144]) spiralEye(c, x, 38, 7, 2);
  } else if (mode === 'ouch') {
    for (const x of [124, 144]) ouchEye(c, x, 37, 7.5, 2);
    sweat(c, 112, 16, 1.3);
  } else {
    const eye = glow ? '#ef4444' : '#22d3ee';
    for (const x of [124, 144]) {
      if (glow) circle(c, x, 38, 9, 'rgba(248,113,113,0.5)', 0);
      ellipse(c, x, 38, 6, 4.5, eye, 2);
      circle(c, x - 1.5, 36.8, 1.3, '#ffffff', 0);
    }
    if (glow) {
      // angry brows tilting down toward the nose
      line(c, 115, 27, 130, 33, OUT, 3.5);
      line(c, 153, 27, 138, 33, OUT, 3.5);
    } else {
      line(c, 116, 30, 130, 30, OUT, 3);
      line(c, 152, 30, 138, 30, OUT, 3);
    }
  }
  // a sculpted nose
  poly(c, [134, 40, 129.5, 51, 138.5, 51], D, 1.6);
  line(c, 134, 41, 131.5, 49, 'rgba(255,255,255,0.45)', 1.2);
  circle(c, 131.8, 50.2, 1, OUT, 0);
  circle(c, 136.2, 50.2, 1, OUT, 0);
  // mouth
  if (mode === 'fire') {
    ellipse(c, 134, 59, 7.5, 5, '#7f1d1d', 2);
    ellipse(c, 134, 61.5, 4, 2, '#f87171', 0);
  } else if (mode === 'tired') {
    wobblyMouth(c, 125, 143, 57, 1.3, 2.5, 2.2);
    tongue(c, 138, 57.5, 5, 9, 1.5);
  } else if (mode === 'ouch') {
    grit(c, 124, 53, 20, 8, 1.8);
  } else if (glow) {
    c.beginPath();
    c.moveTo(126, 59);
    c.quadraticCurveTo(134, 54, 142, 59);
    c.strokeStyle = OUT;
    c.lineWidth = 2.5;
    c.stroke();
  } else {
    line(c, 126, 57, 142, 57, OUT, 2.5);
  }
  // robot bolts
  for (const [x, y] of [[30, 90], [60, 90], [90, 90]]) circle(c, x, y, 2.5, '#78716c', 0);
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
  tex(scene, 'shark-ouch', 200, 100, (c) => drawShark(c, 'ouch'));
  // Boss shots share one danger look: a red halo (pulsing between the two textures), a thick outline
  // and a hot red-orange or magenta core.
  const tooth = (c: C, strong: boolean) => {
    // Points right; the projectile is rotated to its direction of travel.
    dangerHalo(c, 26, 22, strong);
    poly(c, [5, 5, 22, 11, 5, 17], '#fff1f2', 3);
    poly(c, [7, 8.5, 16, 11, 7, 13.5], '#ff3d1f', 0);
    line(c, 7, 7.5, 12, 9, '#ffffff', 1.2);
  };
  tex(scene, 'tooth', 26, 22, (c) => tooth(c, false));
  tex(scene, 'tooth-pulse', 26, 22, (c) => tooth(c, true));
  tex(scene, 'sphinx', 190, 140, (c) => drawSphinx(c, 'normal'));
  tex(scene, 'sphinx-glow', 190, 140, (c) => drawSphinx(c, 'glow'));
  tex(scene, 'sphinx-fire', 190, 140, (c) => drawSphinx(c, 'fire'));
  tex(scene, 'sphinx-tired', 190, 140, (c) => drawSphinx(c, 'tired'));
  tex(scene, 'sphinx-ouch', 190, 140, (c) => drawSphinx(c, 'ouch'));

  tex(scene, 'tiles3', TILESET_W, 32, tilesWorld3);
  tex(scene, 'tiles4', TILESET_W, 32, tilesWorld4);

  const orb = (c: C, strong: boolean) => {
    dangerHalo(c, 28, 28, strong);
    circle(c, 14, 14, 6.5, '#e11d48', 3);
    circle(c, 14, 14, 3.5, '#f0abfc', 0);
    circle(c, 12.2, 12, 1.4, '#ffffff', 0);
  };
  tex(scene, 'orb', 28, 28, (c) => orb(c, false));
  tex(scene, 'orb-pulse', 28, 28, (c) => orb(c, true));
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
