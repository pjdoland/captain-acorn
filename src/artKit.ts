import { type C, OUT, TAU, circle, line } from './draw';

/*
 * Shared bits for enemy and boss faces and shading, so every critter follows the same rules:
 * a darker underside and a soft highlight (like the hero armour), big googly eyes, rosy cheeks,
 * and the same dizzy and ouch faces on every boss.
 */

/**
 * Shade inside a closed shape: a darker band along the bottom and a soft highlight near the top.
 * `path` must build the shape's path (beginPath included). The band starts at `from` (0 to 1 of the box height).
 */
export function shade(
  c: C,
  path: () => void,
  x: number,
  y: number,
  w: number,
  h: number,
  from = 0.6,
  highlight = true,
): void {
  c.save();
  path();
  c.clip();
  c.fillStyle = 'rgba(15,23,42,0.22)';
  c.beginPath();
  c.ellipse(x + w / 2, y + h * 1.05, w * 0.75, h * (1.05 - from), 0, 0, TAU);
  c.fill();
  if (highlight) {
    c.fillStyle = 'rgba(255,255,255,0.3)';
    c.beginPath();
    c.ellipse(x + w * 0.38, y + h * 0.22, w * 0.26, Math.max(1.5, h * 0.1), -0.15, 0, TAU);
    c.fill();
  }
  c.restore();
}

/** shade() for an ellipse. */
export function shadeEllipse(c: C, cx: number, cy: number, rx: number, ry: number, from = 0.6): void {
  shade(
    c,
    () => {
      c.beginPath();
      c.ellipse(cx, cy, rx, ry, 0, 0, TAU);
    },
    cx - rx,
    cy - ry,
    rx * 2,
    ry * 2,
    from,
  );
}

/** A big googly eye: white ball, large black pupil looking (dx, dy), and a bright highlight. */
export function googly(c: C, x: number, y: number, r: number, dx = 0.3, dy = 0.15, lw = 1.8): void {
  circle(c, x, y, r, '#ffffff', lw);
  const pr = r * 0.55;
  circle(c, x + dx * (r - pr), y + dy * (r - pr), pr, '#111827', 0);
  circle(c, x + dx * (r - pr) - pr * 0.35, y + dy * (r - pr) - pr * 0.4, Math.max(0.7, pr * 0.35), '#ffffff', 0);
}

/** A cheeky raised eyebrow arching over an eye. */
export function brow(c: C, x: number, y: number, w: number, lift = 3, lw = 2): void {
  c.beginPath();
  c.moveTo(x - w / 2, y);
  c.quadraticCurveTo(x, y - lift * 2, x + w / 2, y - lift);
  c.strokeStyle = OUT;
  c.lineWidth = lw;
  c.stroke();
}

/** A soft rosy cheek. */
export function cheek(c: C, x: number, y: number, rx: number, ry = rx * 0.6): void {
  c.fillStyle = 'rgba(244,114,182,0.55)';
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, TAU);
  c.fill();
}

/** A little tongue poking down from a mouth. */
export function tongue(c: C, x: number, y: number, w: number, h: number, lw = 1.5): void {
  c.beginPath();
  c.moveTo(x - w / 2, y);
  c.lineTo(x - w / 2, y + h - w / 2);
  c.arc(x, y + h - w / 2, w / 2, Math.PI, 0, true);
  c.lineTo(x + w / 2, y);
  c.closePath();
  c.fillStyle = '#f472b6';
  c.fill();
  c.lineWidth = lw;
  c.strokeStyle = OUT;
  c.stroke();
  line(c, x, y + 1, x, y + h * 0.55, '#db2777', 1);
}

/** A dizzy spiral eye. */
export function spiralEye(c: C, x: number, y: number, r: number, lw = 1.8): void {
  circle(c, x, y, r, '#ffffff', lw);
  c.beginPath();
  const turns = 2.2;
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const a = t * turns * TAU;
    const rr = t * (r - 1.2);
    if (i === 0) c.moveTo(x, y);
    else c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  c.strokeStyle = OUT;
  c.lineWidth = Math.max(1, r * 0.2);
  c.stroke();
}

/** A wobbly (wavy) mouth line from (x1, y) to (x2, y). */
export function wobblyMouth(c: C, x1: number, x2: number, y: number, amp = 1.5, waves = 3, lw = 2): void {
  c.beginPath();
  const n = 24;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const px = x1 + (x2 - x1) * t;
    const py = y + Math.sin(t * waves * TAU) * amp;
    if (i === 0) c.moveTo(px, py);
    else c.lineTo(px, py);
  }
  c.strokeStyle = OUT;
  c.lineWidth = lw;
  c.stroke();
}

/** A wide "ouch!" eye: big white ball with a tiny pupil. */
export function ouchEye(c: C, x: number, y: number, r: number, lw = 1.8): void {
  circle(c, x, y, r, '#ffffff', lw);
  circle(c, x, y, Math.max(1, r * 0.24), '#111827', 0);
}

/** Gritted teeth: a white bar with tooth lines, outlined. */
export function grit(c: C, x: number, y: number, w: number, h: number, lw = 1.8): void {
  c.beginPath();
  c.moveTo(x + h / 2, y);
  c.arcTo(x + w, y, x + w, y + h, h / 2);
  c.arcTo(x + w, y + h, x, y + h, h / 2);
  c.arcTo(x, y + h, x, y, h / 2);
  c.arcTo(x, y, x + w, y, h / 2);
  c.closePath();
  c.fillStyle = '#ffffff';
  c.fill();
  c.lineWidth = lw;
  c.strokeStyle = OUT;
  c.stroke();
  line(c, x + 1, y + h / 2, x + w - 1, y + h / 2, OUT, 1);
  const n = Math.max(2, Math.round(w / (h * 0.9)));
  for (let i = 1; i < n; i++) line(c, x + (w * i) / n, y + 0.5, x + (w * i) / n, y + h - 0.5, OUT, 1);
}

/** A sweat drop (for ouch faces). */
export function sweat(c: C, x: number, y: number, s = 1): void {
  c.beginPath();
  c.moveTo(x, y);
  c.quadraticCurveTo(x + 4 * s, y + 6 * s, x, y + 8 * s);
  c.quadraticCurveTo(x - 4 * s, y + 6 * s, x, y);
  c.fillStyle = '#7dd3fc';
  c.fill();
  c.lineWidth = 1.5;
  c.strokeStyle = OUT;
  c.stroke();
}

/** A happy closed eye (an upside-down U), used by the freed critters. */
export function happyEye(c: C, x: number, y: number, r: number, lw = 1.8): void {
  c.beginPath();
  c.arc(x, y + r * 0.4, r, Math.PI * 1.15, Math.PI * 1.85);
  c.strokeStyle = OUT;
  c.lineWidth = lw;
  c.stroke();
}

/** A small smile. */
export function smile(c: C, x: number, y: number, r: number, lw = 1.6): void {
  c.beginPath();
  c.arc(x, y - r * 0.4, r, Math.PI * 0.2, Math.PI * 0.8);
  c.strokeStyle = OUT;
  c.lineWidth = lw;
  c.stroke();
}

/** A soft red glow filling a w x h box: the shared "danger" halo behind boss projectiles. */
export function dangerHalo(c: C, w: number, h: number, strong = false): void {
  c.save();
  c.translate(w / 2, h / 2);
  c.scale(1, h / w);
  const r = w / 2;
  const g = c.createRadialGradient(0, 0, r * 0.15, 0, 0, r);
  g.addColorStop(0, strong ? 'rgba(254,202,202,0.95)' : 'rgba(254,202,202,0.75)');
  g.addColorStop(0.45, strong ? 'rgba(239,68,68,0.75)' : 'rgba(239,68,68,0.5)');
  g.addColorStop(1, 'rgba(239,68,68,0)');
  c.fillStyle = g;
  c.beginPath();
  c.arc(0, 0, strong ? r : r * 0.82, 0, TAU);
  c.fill();
  c.restore();
}
