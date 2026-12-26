import Phaser from 'phaser';
import { type C, OUT, TAU, tex, circle, ellipse, rrect, poly, line, star, finish, roundRectPath, rng, goldLink } from './draw';
import { FONT } from './constants';

/* Small textures for feedback and UI: badges, arrows, icons, the crown and the secret gem. */

function crown(c: C): void {
  poly(c, [3, 28, 5, 9, 14, 19, 22, 4, 30, 19, 39, 9, 41, 28], '#facc15', 2.5);
  rrect(c, 2, 26, 40, 8, 3, '#eab308', 2.5);
  circle(c, 22, 15, 3.2, '#ef4444', 1.5);
  circle(c, 11, 22, 2.4, '#3b82f6', 1.2);
  circle(c, 33, 22, 2.4, '#22c55e', 1.2);
  c.fillStyle = 'rgba(255,255,255,0.55)';
  c.fillRect(6, 27, 14, 2);
}

function gem(c: C): void {
  // A faceted purple gem with a shine.
  poly(c, [6, 10, 12, 3, 24, 3, 30, 10, 18, 31], '#a855f7', 2.5);
  poly(c, [6, 10, 30, 10, 18, 31], '#7e22ce', 0);
  poly(c, [12, 3, 18, 10, 24, 3], '#d8b4fe', 0);
  poly(c, [6, 10, 12, 10, 18, 31], '#c084fc', 0);
  poly(c, [6, 10, 12, 3, 24, 3, 30, 10, 18, 31], 'rgba(0,0,0,0)', 2.5);
  line(c, 6, 10, 30, 10, OUT, 1.5);
  line(c, 12, 3, 18, 10, 'rgba(30,41,59,0.6)', 1);
  line(c, 24, 3, 18, 10, 'rgba(30,41,59,0.6)', 1);
  c.fillStyle = 'rgba(255,255,255,0.85)';
  c.beginPath();
  c.ellipse(13, 6, 2.5, 1.2, -0.4, 0, TAU);
  c.fill();
}

function shh(c: C): void {
  // A little speech bubble with a finger-to-lips "shh" mark: Cat is sneaking.
  rrect(c, 2, 2, 30, 20, 9, '#ffffff', 2);
  poly(c, [10, 21, 8, 28, 16, 21], '#ffffff', 0);
  line(c, 10, 21, 8, 28, OUT, 2);
  line(c, 8, 28, 16, 21, OUT, 2);
  ellipse(c, 17, 12, 7, 3, '#f9a8d4', 1.5);
  rrect(c, 15.5, 4, 3, 13, 1.5, '#f59e0b', 1.5);
}

function bonkArrow(c: C): void {
  poly(c, [12, 2, 28, 2, 28, 20, 38, 20, 20, 38, 2, 20, 12, 20], '#facc15', 3);
  c.fillStyle = 'rgba(255,255,255,0.6)';
  c.fillRect(15, 5, 4, 14);
}

function tapHand(c: C): void {
  // A pointing hand tapping, with motion rings.
  c.strokeStyle = 'rgba(255,255,255,0.9)';
  c.lineWidth = 3;
  for (const r of [8, 14]) {
    c.beginPath();
    c.arc(16, 12, r, Math.PI * 1.1, Math.PI * 1.9);
    c.stroke();
  }
  rrect(c, 12, 8, 9, 26, 4.5, '#fde68a', 2.5);
  rrect(c, 10, 26, 26, 22, 9, '#fde68a', 2.5);
  for (const x of [21, 27]) rrect(c, x, 22, 7, 12, 3.5, '#fde68a', 2);
  rrect(c, 13, 44, 20, 8, 2, '#60a5fa', 2);
}

function icon(c: C, kind: 'play' | 'map' | 'sound-on' | 'sound-off' | 'up'): void {
  switch (kind) {
    case 'play':
      poly(c, [9, 5, 29, 16, 9, 27], '#ffffff', 2.5);
      break;
    case 'map':
      poly(c, [3, 7, 12, 3, 21, 7, 30, 3, 30, 26, 21, 30, 12, 26, 3, 30], '#fef3c7', 2.5);
      line(c, 12, 3, 12, 26, OUT, 1.5);
      line(c, 21, 7, 21, 30, OUT, 1.5);
      circle(c, 17, 15, 3, '#ef4444', 1.5);
      break;
    case 'sound-on':
    case 'sound-off':
      poly(c, [3, 12, 10, 12, 18, 5, 18, 27, 10, 20, 3, 20], '#ffffff', 2.5);
      if (kind === 'sound-on') {
        c.strokeStyle = '#ffffff';
        c.lineWidth = 2.5;
        for (const r of [6, 11]) {
          c.beginPath();
          c.arc(18, 16, r, -0.8, 0.8);
          c.stroke();
        }
      } else {
        line(c, 22, 10, 31, 22, '#ef4444', 4);
        line(c, 31, 10, 22, 22, '#ef4444', 4);
      }
      break;
    case 'up':
      poly(c, [16, 3, 29, 17, 21, 17, 21, 29, 11, 29, 11, 17, 3, 17], '#ffffff', 2.5);
      break;
  }
}

export function generateUiArt(scene: Phaser.Scene): void {
  tex(scene, 'crown', 44, 36, crown);
  tex(scene, 'gem', 36, 34, gem);
  tex(scene, 'shh', 34, 30, shh);
  tex(scene, 'bonk-arrow', 40, 40, bonkArrow);
  tex(scene, 'tap-hand', 40, 54, tapHand);
  for (const k of ['play', 'map', 'sound-on', 'sound-off', 'up'] as const) tex(scene, `icon-${k}`, 32, 32, (c) => icon(c, k));
  tex(scene, 'shadow', 48, 14, (c) => {
    const g = c.createRadialGradient(24, 7, 1, 24, 7, 24);
    g.addColorStop(0, 'rgba(15,23,42,0.35)');
    g.addColorStop(1, 'rgba(15,23,42,0)');
    c.fillStyle = g;
    c.beginPath();
    c.ellipse(24, 7, 24, 7, 0, 0, TAU);
    c.fill();
  });
  tex(scene, 'wrap-bit', 14, 6, (c) => rrect(c, 1, 1, 12, 4, 2, '#f5f0e1', 1));
  tex(scene, 'plate-bit', 12, 10, (c) => rrect(c, 1, 1, 10, 8, 2, '#cbd5e1', 1.5));
  tex(scene, 'rescue-bubble', 72, 72, (c) => {
    c.beginPath();
    c.arc(36, 36, 33, 0, TAU);
    c.fillStyle = 'rgba(186,230,253,0.25)';
    c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.9)';
    c.lineWidth = 3;
    c.stroke();
    c.beginPath();
    c.arc(36, 36, 25, Math.PI * 1.15, Math.PI * 1.45);
    c.strokeStyle = 'rgba(255,255,255,0.8)';
    c.lineWidth = 4;
    c.stroke();
  });
  tex(scene, 'twinkle', 18, 18, (c) => star(c, 9, 9, 8, 2.5, '#ffffff', 0));
  generateUiKit(scene);
}

// ---------------------------------------------------------------- UI kit

/** Fill, light and dark shades for the kit's colored pieces. */
const KIT = {
  blue: ['#3b82f6', '#93c5fd', '#1d4ed8'],
  green: ['#22c55e', '#86efac', '#15803d'],
  orange: ['#f97316', '#fdba74', '#c2410c'],
  cream: ['#fef3c7', '#fffbeb', '#d6b26e'],
  gold: ['#facc15', '#fef08a', '#a16207'],
  red: ['#ef4444', '#fca5a5', '#991b1b'],
  stone: ['#94a3b8', '#cbd5e1', '#475569'],
} as const;
type KitColor = keyof typeof KIT;

/**
 * A round button in the makeButton look: thick dark outline, a darker bottom lip, the face, and a soft
 * highlight on top. The canvas is (r + 6) * 2 wide and (r + 6) * 2 + lip tall; the face is centered at (r + 6, r + 6).
 */
function roundButton(c: C, r: number, color: KitColor, lip = 6): void {
  const [fill, light, dark] = KIT[color];
  const cx = r + 6;
  const cy = r + 6;
  circle(c, cx, cy + lip, r, dark, 4);
  circle(c, cx, cy, r, fill, 4);
  c.save();
  c.beginPath();
  c.arc(cx, cy, r - 2, 0, TAU);
  c.clip();
  c.fillStyle = 'rgba(15,23,42,0.15)';
  c.beginPath();
  c.arc(cx, cy + r * 0.55, r, 0, TAU);
  c.fill();
  c.restore();
  c.fillStyle = light;
  c.globalAlpha = 0.7;
  c.beginPath();
  c.ellipse(cx - r * 0.18, cy - r * 0.52, r * 0.55, r * 0.22, -0.2, 0, TAU);
  c.fill();
  c.globalAlpha = 1;
}

/** A beveled coin token for the map: outline, light top bevel, dark bottom lip. Canvas is (r + 6) * 2 by (r + 6) * 2 + 6. */
function token(c: C, r: number, color: 'gold' | 'red' | 'stone'): void {
  const [fill, light, dark] = KIT[color];
  const cx = r + 6;
  const cy = r + 6;
  circle(c, cx, cy + 6, r, dark, 4);
  circle(c, cx, cy, r, fill, 4);
  // Bevel: a light rim on the top half, a dark rim on the bottom half.
  c.lineWidth = 4;
  c.strokeStyle = light;
  c.beginPath();
  c.arc(cx, cy, r - 6, Math.PI * 1.05, Math.PI * 1.95);
  c.stroke();
  c.strokeStyle = dark;
  c.globalAlpha = 0.6;
  c.beginPath();
  c.arc(cx, cy, r - 6, Math.PI * 0.1, Math.PI * 0.9);
  c.stroke();
  c.globalAlpha = 1;
  if (color === 'stone') {
    // Speckles and a crack, so a locked level reads as stone.
    const rr = rng(r);
    c.fillStyle = 'rgba(71,85,105,0.5)';
    for (let i = 0; i < 7; i++) {
      const a = rr() * TAU;
      const d = rr() * (r - 10);
      c.beginPath();
      c.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 1.5 + rr() * 1.5, 0, TAU);
      c.fill();
    }
    c.strokeStyle = 'rgba(51,65,85,0.7)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(cx + r * 0.5, cy - r * 0.6);
    c.lineTo(cx + r * 0.25, cy - r * 0.2);
    c.lineTo(cx + r * 0.45, cy + r * 0.1);
    c.stroke();
  }
  c.fillStyle = 'rgba(255,255,255,0.55)';
  c.beginPath();
  c.ellipse(cx - r * 0.32, cy - r * 0.5, r * 0.28, r * 0.13, -0.5, 0, TAU);
  c.fill();
}

/** Two rounded bars on a cream round button. */
function pauseButton(c: C): void {
  roundButton(c, 24, 'cream', 5);
  rrect(c, 20, 18, 7, 24, 3.5, '#334155', 2);
  rrect(c, 33, 18, 7, 24, 3.5, '#334155', 2);
}

/** Difficulty icon: one, two or three stars. */
function diffIcon(c: C, n: number): void {
  const spots: [number, number, number][][] = [
    [[16, 17, 13]],
    [[10, 20, 9], [23, 12, 9]],
    [[8, 23, 7.5], [16, 10, 7.5], [25, 23, 7.5]],
  ];
  for (const [x, y, r] of spots[n - 1]) star(c, x, y, r, r * 0.45, '#fde047', 2);
}

/** A warning sign: a yellow triangle with an exclamation mark. */
function warnIcon(c: C): void {
  c.beginPath();
  c.moveTo(14, 3);
  c.lineTo(26, 24);
  c.lineTo(2, 24);
  c.closePath();
  c.lineJoin = 'round';
  c.lineWidth = 5;
  c.strokeStyle = OUT;
  c.stroke();
  c.fillStyle = '#fde047';
  c.fill();
  rrect(c, 12.5, 9, 3, 8, 1.5, OUT, 0);
  circle(c, 14, 20.5, 1.8, OUT, 0);
}

/** The empty secret-gem slot: a faint gem silhouette. */
function gemSlot(c: C): void {
  c.beginPath();
  c.moveTo(6, 10);
  c.lineTo(12, 3);
  c.lineTo(24, 3);
  c.lineTo(30, 10);
  c.lineTo(18, 31);
  c.closePath();
  c.fillStyle = 'rgba(255,255,255,0.14)';
  c.fill();
  c.setLineDash([3, 3]);
  c.lineWidth = 2;
  c.strokeStyle = 'rgba(255,255,255,0.6)';
  c.stroke();
  c.setLineDash([]);
  line(c, 7, 10, 29, 10, 'rgba(255,255,255,0.35)', 1.5);
}

/** A flat stepping stone for the map path. */
function pathStone(c: C): void {
  ellipse(c, 9, 8, 7.5, 4.5, 'rgba(15,23,42,0.35)', 0);
  ellipse(c, 9, 6.5, 7.5, 4.5, '#fef3c7', 2);
  ellipse(c, 7, 5, 3, 1.2, 'rgba(255,255,255,0.8)', 0);
}

/** The level-complete card: cream, rounded, outlined, with a gold inner frame, a lip and a top highlight. */
function card(c: C, w: number, h: number): void {
  c.beginPath();
  roundRectPath(c, 4, 10, w - 8, h - 14, 30);
  finish(c, '#b45309', 5);
  c.beginPath();
  roundRectPath(c, 4, 4, w - 8, h - 14, 30);
  finish(c, '#fef3c7', 5);
  c.beginPath();
  roundRectPath(c, 16, 16, w - 32, h - 38, 20);
  c.lineWidth = 4;
  c.strokeStyle = '#facc15';
  c.stroke();
  c.lineWidth = 1.5;
  c.strokeStyle = '#d6b26e';
  c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.6)';
  c.beginPath();
  roundRectPath(c, 30, 9, w - 60, 10, 5);
  c.fill();
}

/** A red ribbon banner with folded tails, for headers. */
function ribbon(c: C, w: number, h: number): void {
  const t = h * 0.42;
  const by = h * 0.2;
  // Tails behind the band.
  for (const s of [1, -1]) {
    const x0 = s > 0 ? 2 : w - 2;
    const x1 = s > 0 ? t * 1.6 : w - t * 1.6;
    poly(c, [x0, by + 6, x1, by + 6, x1, h - 2, x0, h - 2, x0 + s * t * 0.7, (by + 6 + h - 2) / 2], '#b91c1c', 3);
    poly(c, [x1, h - 2, x1 + s * t * 0.8, h - by - 4, x1, h - by - 4], '#7f1d1d', 2);
  }
  c.beginPath();
  roundRectPath(c, t * 0.9, 2, w - t * 1.8, h - by - 4, 8);
  finish(c, '#ef4444', 3);
  c.fillStyle = 'rgba(255,255,255,0.3)';
  c.fillRect(t * 0.9 + 10, 7, w - t * 1.8 - 20, 5);
  c.fillStyle = 'rgba(127,29,29,0.25)';
  c.fillRect(t * 0.9 + 4, h - by - 13, w - t * 1.8 - 8, 6);
}

/** A round medal slot: a dark inset circle with a gold rim. */
function medalSlot(c: C): void {
  circle(c, 48, 50, 42, '#d6b26e', 4);
  circle(c, 48, 48, 42, '#facc15', 4);
  circle(c, 48, 48, 33, '#334155', 3);
  c.save();
  c.beginPath();
  c.arc(48, 48, 32, 0, TAU);
  c.clip();
  c.fillStyle = 'rgba(0,0,0,0.3)';
  c.beginPath();
  c.arc(48, 40, 32, 0, TAU);
  c.fill();
  c.restore();
  c.fillStyle = 'rgba(255,255,255,0.5)';
  c.beginPath();
  c.ellipse(36, 22, 9, 4, -0.5, 0, TAU);
  c.fill();
}

/** A ribbon rosette: a scalloped gold medal with a star and two red tails. */
function rosette(c: C): void {
  poly(c, [24, 44, 14, 88, 23, 80, 30, 90, 34, 48], '#dc2626', 2.5);
  poly(c, [42, 44, 52, 88, 43, 80, 36, 90, 32, 48], '#ef4444', 2.5);
  c.beginPath();
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    const r = i % 2 ? 26 : 30;
    const x = 33 + Math.cos(a) * r;
    const y = 33 + Math.sin(a) * r;
    if (i === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.closePath();
  finish(c, '#3b82f6', 2.5);
  circle(c, 33, 33, 20, '#facc15', 2.5);
  circle(c, 33, 33, 15, '#fde047', 0);
  star(c, 33, 33, 11, 5, '#ffffff', 2);
}

/** The ending's hero certificate: a parchment sheet in a gold frame with chain corners. */
function certificate(c: C, w: number, h: number): void {
  c.beginPath();
  roundRectPath(c, 4, 8, w - 8, h - 12, 18);
  finish(c, '#a16207', 5);
  c.beginPath();
  roundRectPath(c, 4, 4, w - 8, h - 12, 18);
  finish(c, '#facc15', 5);
  c.beginPath();
  roundRectPath(c, 16, 16, w - 32, h - 36, 10);
  finish(c, '#fffbeb', 3);
  // Parchment shading toward the edges.
  c.save();
  c.beginPath();
  roundRectPath(c, 17, 17, w - 34, h - 38, 9);
  c.clip();
  const g = c.createRadialGradient(w / 2, h / 2, h * 0.2, w / 2, h / 2, w * 0.6);
  g.addColorStop(0, 'rgba(254,243,199,0)');
  g.addColorStop(1, 'rgba(217,178,110,0.55)');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  c.restore();
  c.setLineDash([6, 5]);
  c.beginPath();
  roundRectPath(c, 26, 26, w - 52, h - 56, 6);
  c.lineWidth = 2;
  c.strokeStyle = '#d6b26e';
  c.stroke();
  c.setLineDash([]);
  // Little chain swags along the top edge.
  for (const x0 of [40, w - 140]) {
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      goldLink(c, x0 + t * 100, 10 + Math.sin(t * Math.PI) * 9, i % 2 ? Math.PI / 2 : 0, 1.1);
    }
  }
  for (const [x, y] of [[30, 30], [w - 30, 30], [30, h - 34], [w - 30, h - 34]]) star(c, x, y, 9, 4, '#facc15', 2);
}

/** An acorn, for the 'O' in the logo. Fits a box s wide, centered on (x, y). */
function logoAcorn(c: C, x: number, y: number, s: number): void {
  // Nut
  c.beginPath();
  c.moveTo(x - s * 0.4, y - s * 0.08);
  c.quadraticCurveTo(x - s * 0.44, y + s * 0.42, x, y + s * 0.56);
  c.quadraticCurveTo(x + s * 0.44, y + s * 0.42, x + s * 0.4, y - s * 0.08);
  c.closePath();
  finish(c, '#c2410c', 6);
  c.fillStyle = 'rgba(253,186,116,0.7)';
  c.beginPath();
  c.ellipse(x - s * 0.17, y + s * 0.12, s * 0.07, s * 0.2, 0.2, 0, TAU);
  c.fill();
  c.fillStyle = 'rgba(69,26,3,0.3)';
  c.beginPath();
  c.ellipse(x + s * 0.18, y + s * 0.22, s * 0.1, s * 0.22, -0.3, 0, TAU);
  c.fill();
  // Scaly cap
  c.beginPath();
  c.moveTo(x - s * 0.5, y - s * 0.02);
  c.quadraticCurveTo(x - s * 0.5, y - s * 0.5, x, y - s * 0.5);
  c.quadraticCurveTo(x + s * 0.5, y - s * 0.5, x + s * 0.5, y - s * 0.02);
  c.quadraticCurveTo(x, y + s * 0.1, x - s * 0.5, y - s * 0.02);
  c.closePath();
  finish(c, '#92400e', 6);
  c.save();
  c.clip();
  c.strokeStyle = 'rgba(253,230,138,0.45)';
  c.lineWidth = 3;
  for (let i = -4; i <= 4; i++) {
    c.beginPath();
    c.moveTo(x + i * s * 0.14 - s * 0.3, y - s * 0.55);
    c.lineTo(x + i * s * 0.14 + s * 0.3, y + s * 0.1);
    c.moveTo(x + i * s * 0.14 + s * 0.3, y - s * 0.55);
    c.lineTo(x + i * s * 0.14 - s * 0.3, y + s * 0.1);
    c.stroke();
  }
  c.restore();
  // Stem
  c.beginPath();
  c.moveTo(x - s * 0.04, y - s * 0.48);
  c.quadraticCurveTo(x, y - s * 0.72, x + s * 0.14, y - s * 0.74);
  c.lineWidth = 12;
  c.strokeStyle = OUT;
  c.stroke();
  c.lineWidth = 6;
  c.strokeStyle = '#78350f';
  c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.55)';
  c.beginPath();
  c.ellipse(x - s * 0.22, y - s * 0.3, s * 0.1, s * 0.05, -0.5, 0, TAU);
  c.fill();
}

const LOGO_W = 860;
const LOGO_H = 250;

/** The title logo: chunky brown-to-gold letters with an extruded underside, an acorn for the 'O', and a ribbon. */
function logo(c: C): void {
  const size = 104;
  const base = 128;
  const depth = 10;
  c.font = `700 ${size}px ${FONT}`;
  c.textBaseline = 'alphabetic';
  c.lineJoin = 'round';
  const parts = 'CAPTAIN AC*RN'.split('');
  const gap = 2;
  const widths = parts.map((ch) => (ch === '*' ? size * 0.78 : ch === ' ' ? size * 0.3 : c.measureText(ch).width));
  const total = widths.reduce((a, b) => a + b + gap, -gap);
  let x = (LOGO_W - total) / 2;
  const glyphs: { ch: string; x: number; w: number; tilt: number; dy: number }[] = [];
  parts.forEach((ch, i) => {
    glyphs.push({ ch, x, w: widths[i], tilt: (i % 2 ? 1 : -1) * 0.04, dy: i % 2 ? 3 : -3 });
    x += widths[i] + gap;
  });
  const each = (fn: (g: (typeof glyphs)[number]) => void) => {
    for (const g of glyphs) {
      if (g.ch === ' ') continue;
      c.save();
      c.translate(g.x + g.w / 2, base + g.dy);
      c.rotate(g.tilt);
      fn(g);
      c.restore();
    }
  };
  const text = (g: (typeof glyphs)[number], dy: number, mode: 'fill' | 'stroke') => {
    if (g.ch === '*') return;
    if (mode === 'fill') c.fillText(g.ch, -g.w / 2, dy);
    else c.strokeText(g.ch, -g.w / 2, dy);
  };
  // 1. Outline around the extruded bottom, 2. the extrusion, 3. the outline of the face, 4. the face.
  c.lineWidth = 14;
  c.strokeStyle = OUT;
  each((g) => text(g, depth, 'stroke'));
  c.fillStyle = '#5b2a0a';
  for (let d = depth; d > 0; d--) each((g) => text(g, d, 'fill'));
  each((g) => text(g, 0, 'stroke'));
  // Letters are drawn translated to the baseline, so the gradient runs in that local space.
  const grad = c.createLinearGradient(0, -size * 0.74, 0, 4);
  grad.addColorStop(0, '#fef08a');
  grad.addColorStop(0.3, '#facc15');
  grad.addColorStop(0.65, '#e08a0b');
  grad.addColorStop(1, '#92400e');
  c.fillStyle = grad;
  each((g) => text(g, 0, 'fill'));
  // A shine along the top of each letter.
  c.save();
  c.beginPath();
  c.rect(0, 0, LOGO_W, base - size * 0.5);
  c.clip();
  c.fillStyle = 'rgba(255,255,255,0.35)';
  each((g) => text(g, 0, 'fill'));
  c.restore();
  each((g) => {
    if (g.ch === '*') logoAcorn(c, 0, -size * 0.34, size * 0.66);
  });

  // Ribbon with the subtitle.
  const rw = 600;
  const rh = 66;
  c.save();
  c.translate((LOGO_W - rw) / 2, base + 34);
  ribbon(c, rw, rh);
  c.font = `700 30px ${FONT}`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineWidth = 7;
  c.strokeStyle = '#7f1d1d';
  c.strokeText('and the Robot Animal Squad', rw / 2, rh * 0.38);
  c.fillStyle = '#ffffff';
  c.fillText('and the Robot Animal Squad', rw / 2, rh * 0.38);
  c.restore();
}

/** UI kit textures used by the HUD, the map, the pause button, the complete card and the ending. */
export function generateUiKit(scene: Phaser.Scene): void {
  const btn = (key: string, r: number, color: KitColor) => tex(scene, key, (r + 6) * 2, (r + 6) * 2 + 6, (c) => roundButton(c, r, color));
  btn('tbtn-move', 50, 'blue');
  btn('tbtn-jump', 56, 'green');
  btn('tbtn-power', 44, 'orange');
  tex(scene, 'ui-pause', 60, 66, pauseButton);
  for (const [n, d] of [[1, 'easy'], [2, 'medium'], [3, 'hard']] as const) tex(scene, `icon-diff-${d}`, 32, 32, (c) => diffIcon(c, n));
  tex(scene, 'ui-warn', 28, 28, warnIcon);
  tex(scene, 'gem-slot', 36, 34, gemSlot);
  tex(scene, 'path-stone', 18, 14, pathStone);
  for (const r of [28, 36]) {
    for (const color of ['gold', 'red', 'stone'] as const) tex(scene, `token-${color}-${r}`, (r + 6) * 2, (r + 6) * 2 + 6, (c) => token(c, r, color));
  }
  tex(scene, 'ui-slot', 96, 96, medalSlot);
  tex(scene, 'ui-card', 600, 330, (c) => card(c, 600, 330), 2);
  tex(scene, 'ui-ribbon', 380, 84, (c) => ribbon(c, 380, 84), 2);
  tex(scene, 'rosette', 66, 92, rosette, 2);
  tex(scene, 'certificate', 560, 250, (c) => certificate(c, 560, 250), 2);
}

/** The title logo. Made on first use, so the web font has had time to load. */
export function ensureLogo(scene: Phaser.Scene): void {
  tex(scene, 'logo', LOGO_W, LOGO_H, logo, 2);
}

/**
 * A 32-wide strip for ground under the menu heroes: a world's top tile over its fill tile, copied from
 * the world tileset (cells 0 and 1), for use in a tileSprite.
 */
export function ensureGroundStrip(scene: Phaser.Scene, tiles: string): string {
  const key = `strip-${tiles}`;
  tex(scene, key, 32, 128, (c) => {
    const src = scene.textures.get(tiles).getSourceImage() as CanvasImageSource;
    c.drawImage(src, 0, 0, 32, 32, 0, 0, 32, 32);
    for (let y = 32; y < 128; y += 32) c.drawImage(src, 32, 0, 32, 32, 0, y, 32, 32);
  });
  return key;
}
