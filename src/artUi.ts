import Phaser from 'phaser';
import { type C, OUT, TAU, tex, circle, ellipse, rrect, poly, line, star } from './draw';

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
}
