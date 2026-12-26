import Phaser from 'phaser';
import { type C, OUT, TAU, tex, finish, circle, ellipse, rrect, poly, line, featherWing } from './draw';
import { shadeEllipse, cheek, happyEye, smile } from './artKit';

/*
 * The happy, unarmored animals that pop out when a robot enemy is beaten ("freed-<type>").
 * They all face right, like the enemies, and are drawn without any robot parts.
 */

function freedPigeon(c: C): void {
  poly(c, [12, 17, 2, 14, 1, 20, 3, 25, 12, 22], '#64748b', 2);
  line(c, 18, 25, 17, 30, '#f97316', 2);
  line(c, 23, 25, 24, 30, '#f97316', 2);
  c.beginPath();
  c.moveTo(10, 19);
  c.quadraticCurveTo(14, 9, 27, 11);
  c.quadraticCurveTo(35, 15, 31, 23);
  c.quadraticCurveTo(21, 30, 10, 19);
  c.closePath();
  finish(c, '#94a3b8', 2.5);
  ellipse(c, 23, 22, 7, 3.5, '#cbd5e1', 0);
  ellipse(c, 28, 15, 4.5, 5.5, '#14b8a6', 0);
  ellipse(c, 29, 18.5, 3.5, 3, '#a855f7', 0);
  circle(c, 32, 10, 7, '#94a3b8');
  happyEye(c, 34.5, 9, 2.4, 1.6);
  poly(c, [38.5, 10.5, 44, 12.5, 38.5, 14.5], '#f97316', 1.5);
  cheek(c, 33, 13.5, 2.2, 1.4);
  featherWing(c, 18, 14, 0, '#e2e8f0', '#94a3b8');
}

function freedCroc(c: C): void {
  const G = '#bcc23a';
  const D = '#7c8420';
  c.beginPath();
  c.moveTo(14, 13);
  c.quadraticCurveTo(4, 12, 1, 6);
  c.quadraticCurveTo(5, 18, 14, 22);
  c.closePath();
  finish(c, G, 2);
  for (const lx of [13, 27]) rrect(c, lx, 17, 7, 8, 3, D, 2);
  ellipse(c, 21, 15, 12, 8, G);
  shadeEllipse(c, 21, 15, 12, 8, 0.7);
  for (const x of [13, 18, 23]) poly(c, [x - 2.5, 8.5, x, 4.5, x + 2.5, 8.5], D, 1.2);
  rrect(c, 23, 7, 7, 13, 3, '#f97316', 1.6);
  rrect(c, 28, 8, 16, 10, 5, G);
  ellipse(c, 41, 9.5, 3, 2.2, G, 1.5);
  circle(c, 42, 9, 0.9, OUT, 0);
  smile(c, 37, 14, 5, 1.5);
  cheek(c, 34, 14, 2.4, 1.5);
  circle(c, 31, 7, 4, '#ffffff', 1.6);
  happyEye(c, 31, 7.5, 2.2, 1.5);
}

function freedCrab(c: C): void {
  const R = '#f87171';
  for (const [x, dir] of [[10, -1], [14, -1], [30, 1], [34, 1]] as const) {
    line(c, x, 17, x + dir * 5, 24, OUT, 4);
    line(c, x, 17, x + dir * 5, 24, '#dc2626', 2);
  }
  // claws waving up in the air
  for (const [x, s] of [[5, -1], [35, 1]] as const) {
    line(c, x + s * -3, 14, x, 8, OUT, 3);
    circle(c, x, 6, 4.5, R, 2);
    poly(c, [x + s * 3, 3, x, 1.5, x, 5], '#fecaca', 1);
  }
  ellipse(c, 20, 16, 13, 8, R);
  shadeEllipse(c, 20, 16, 13, 8, 0.62);
  line(c, 16, 9, 15, 5, OUT, 2);
  line(c, 24, 9, 25, 5, OUT, 2);
  circle(c, 15, 4.5, 3, '#ffffff', 1.3);
  circle(c, 25, 4.5, 3, '#ffffff', 1.3);
  happyEye(c, 15, 4.8, 1.6, 1.2);
  happyEye(c, 25, 4.8, 1.6, 1.2);
  smile(c, 20, 17, 4, 1.5);
  cheek(c, 12.5, 17, 2.4, 1.5);
  cheek(c, 27.5, 17, 2.4, 1.5);
}

function freedFish(c: C): void {
  poly(c, [11, 14, 2, 5, 5, 14, 2, 23], '#ea580c', 2);
  c.beginPath();
  c.moveTo(16, 6);
  c.quadraticCurveTo(22, 0, 30, 5);
  c.closePath();
  finish(c, '#ea580c', 2);
  ellipse(c, 24, 14, 14, 9, '#fb923c');
  c.save();
  c.beginPath();
  c.ellipse(24, 14, 14, 9, 0, 0, TAU);
  c.clip();
  for (const x of [17, 27]) {
    c.fillStyle = '#ffffff';
    c.fillRect(x, 0, 4.5, 30);
  }
  c.restore();
  shadeEllipse(c, 24, 14, 14, 9, 0.62);
  ellipse(c, 24, 14, 14, 9, 'rgba(0,0,0,0)', 2.5);
  ellipse(c, 22, 18, 4.5, 2.3, '#fdba74', 1.5, 0.3);
  circle(c, 32, 10.5, 3.6, '#ffffff', 1.4);
  happyEye(c, 32, 11, 2, 1.4);
  smile(c, 35, 15, 3, 1.4);
  cheek(c, 29.5, 15, 2.2, 1.4);
}

function freedJelly(c: C): void {
  for (let i = 0; i < 4; i++) {
    const x = 8 + i * 4.7;
    const w = () => {
      c.beginPath();
      c.moveTo(x, 17);
      c.quadraticCurveTo(x + (i % 2 ? 3 : -3), 25, x, 32);
    };
    w();
    c.strokeStyle = OUT;
    c.lineWidth = 4;
    c.stroke();
    w();
    c.strokeStyle = '#d8b4fe';
    c.lineWidth = 2;
    c.stroke();
  }
  c.beginPath();
  c.arc(15, 17, 12, Math.PI, TAU);
  for (let i = 0; i < 5; i++) c.arc(27 - i * 4.8 - 2.4, 17, 2.4, 0, Math.PI);
  c.closePath();
  finish(c, 'rgba(249,168,212,0.95)', 2.2);
  happyEye(c, 11, 12, 2.2, 1.4);
  happyEye(c, 19, 12, 2.2, 1.4);
  smile(c, 15, 15.5, 2.2, 1.3);
  cheek(c, 7.5, 14.5, 1.8, 1.2);
  cheek(c, 22.5, 14.5, 1.8, 1.2);
}

function freedScarab(c: C): void {
  // a happy beetle with its wings open, buzzing off
  ellipse(c, 9, 6, 7, 3.5, 'rgba(224,242,254,0.85)', 1.3, -0.5);
  ellipse(c, 15, 5, 7, 3.5, 'rgba(224,242,254,0.85)', 1.3, -0.9);
  for (const x of [7, 12, 17]) line(c, x, 15, x - 2, 20, OUT, 2);
  ellipse(c, 12, 12, 9.5, 6, '#14b8a6');
  shadeEllipse(c, 12, 12, 9.5, 6, 0.6);
  line(c, 12, 6.5, 12, 17.5, '#0f766e', 1.3);
  circle(c, 22, 13, 4.5, '#0f766e', 2);
  happyEye(c, 23, 12.5, 1.8, 1.3);
  cheek(c, 23.5, 15.5, 1.5, 1);
}

function freedVulture(c: C): void {
  poly(c, [12, 18, 2, 16, 3, 22, 12, 23], '#57534e', 2);
  c.beginPath();
  c.moveTo(10, 20);
  c.quadraticCurveTo(14, 10, 28, 13);
  c.quadraticCurveTo(34, 18, 30, 25);
  c.quadraticCurveTo(20, 30, 10, 20);
  c.closePath();
  finish(c, '#78716c', 2.5);
  ellipse(c, 29, 14, 5, 4, '#f5f5f4', 2);
  circle(c, 36, 8, 5.5, '#fda4af', 2);
  c.beginPath();
  c.moveTo(40, 6);
  c.quadraticCurveTo(46, 7, 44.5, 11.5);
  c.lineTo(41, 10);
  c.closePath();
  finish(c, '#facc15', 1.5);
  happyEye(c, 36.5, 7, 1.8, 1.3);
  cheek(c, 35, 10.5, 1.8, 1.1);
  featherWing(c, 18, 15, 0, '#a8a29e', '#d6d3d1', 1.15);
}

export function generateFreedArt(scene: Phaser.Scene): void {
  tex(scene, 'freed-pigeon', 46, 34, freedPigeon);
  tex(scene, 'freed-croc', 46, 26, freedCroc);
  tex(scene, 'freed-crab', 40, 26, freedCrab);
  tex(scene, 'freed-fish', 40, 28, freedFish);
  tex(scene, 'freed-jelly', 30, 34, freedJelly);
  tex(scene, 'freed-scarab', 28, 22, freedScarab);
  tex(scene, 'freed-vulture', 48, 34, freedVulture);
  // Bits that fly off a beaten boss (with the shared 'plate-bit').
  tex(scene, 'bolt-bit', 12, 12, (c) => {
    poly(c, [6, 1, 10.5, 3.5, 10.5, 8.5, 6, 11, 1.5, 8.5, 1.5, 3.5], '#94a3b8', 1.5);
    circle(c, 6, 6, 2, '#475569', 0);
  });
  tex(scene, 'feather-bit', 20, 10, (c) => {
    // White so particles can tint it in the turkey's tail colors.
    ellipse(c, 10, 5, 8, 3.2, '#ffffff', 1.5);
    line(c, 2.5, 5, 17, 5, '#cbd5e1', 1.2);
  });
  tex(scene, 'tooth-bit', 10, 12, (c) => poly(c, [1.5, 1.5, 8.5, 1.5, 5, 10.5], '#ffffff', 1.5));
}
