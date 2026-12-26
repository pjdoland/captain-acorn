import Phaser from 'phaser';
import {
  type C, OUT, TAU, tex, finish, circle, ellipse, rrect, poly, line, rng, cloud, drawTree, drawPalm, ribbonPath, groundShadow,
  dirtTile, roundRectPath, gradientSky,
} from './draw';
import { underwaterSky, underwaterFar } from './artWorlds';

/*
 * Background art: parallax layers for every theme (see backdrop.ts for how they are stacked), the
 * shipwreck tileset, and the seesaw. Layers are drawn once at startup. Near and middle layers are
 * wider than the screen (1920 or 2880 px) so they repeat less often.
 * Things meant to stand on the ground are based around y = 428; the level's ground covers y >= 416.
 */

const GROUND = 428;
const WIDE = 1920;

// ---------------------------------------------------------------- shared helpers

/** A grid of windows; lit ones glow yellow. */
function windows(c: C, x: number, y: number, w: number, h: number, colW: number, rowH: number, lit: number, r: () => number, near: boolean): void {
  for (let wy = y; wy + rowH * 0.6 < y + h; wy += rowH) {
    for (let wx = x; wx + colW * 0.6 < x + w; wx += colW) {
      const on = r() < lit;
      c.fillStyle = on ? (near ? '#fde68a' : 'rgba(254,249,195,0.85)') : near ? 'rgba(30,41,59,0.5)' : 'rgba(255,255,255,0.16)';
      c.fillRect(wx, wy, colW * 0.55, rowH * 0.6);
      if (near && on) {
        c.fillStyle = 'rgba(255,255,255,0.55)';
        c.fillRect(wx + 1, wy + 1, colW * 0.18, rowH * 0.2);
      }
    }
  }
}

/** A box with an outline (near layers only) and a shaded right side for depth. */
function block(c: C, x: number, y: number, w: number, h: number, color: string, near: boolean): void {
  c.beginPath();
  c.rect(x, y, w, h);
  finish(c, color, near ? 2.5 : 0);
  c.fillStyle = 'rgba(15,23,42,0.18)';
  c.fillRect(x + w * 0.74, y, w * 0.26, h);
}

function cloudsLayer(c: C): void {
  const r = rng(77);
  for (let i = 0; i < 9; i++) cloud(c, 80 + i * 210 + r() * 80, 50 + r() * 140, 0.6 + r() * 0.6);
}

// ---------------------------------------------------------------- city: building styles

type Style = 'deco' | 'empire' | 'glass' | 'stack' | 'classic' | 'brown' | 'dome';

/** One building of a given style, standing on `base`. `near` adds outlines and details. */
function building(c: C, style: Style, x: number, w: number, h: number, base: number, color: string, r: () => number, near: boolean): void {
  const top = base - h;
  const lit = near ? 0.35 : 0.45;
  switch (style) {
    case 'deco': {
      // Art Deco: setbacks, then a stepped crown of arches and a needle spire (think Chrysler).
      block(c, x, top + h * 0.3, w, h * 0.7 + 60, color, near);
      windows(c, x + 8, top + h * 0.3 + 10, w - 16, h * 0.7 - 16, 14, 20, lit, r, near);
      const w2 = w * 0.72;
      block(c, x + (w - w2) / 2, top + h * 0.1, w2, h * 0.2 + 2, color, near);
      windows(c, x + (w - w2) / 2 + 6, top + h * 0.1 + 8, w2 - 12, h * 0.2 - 10, 12, 18, lit, r, near);
      const cx = x + w / 2;
      const crownBase = top + h * 0.1;
      for (let i = 0; i < 4; i++) {
        const rr = w2 * 0.5 - i * (w2 * 0.1);
        c.beginPath();
        c.arc(cx, crownBase - i * 12, rr, Math.PI, TAU);
        c.closePath();
        finish(c, i % 2 ? '#e2e8f0' : '#cbd5e1', near ? 2 : 0);
        if (near) {
          c.fillStyle = 'rgba(30,41,59,0.55)';
          for (let k = 0; k < 5; k++) {
            const a = Math.PI + (k + 0.5) * (Math.PI / 5);
            c.beginPath();
            c.moveTo(cx + Math.cos(a) * rr * 0.55, crownBase - i * 12 + Math.sin(a) * rr * 0.55);
            c.lineTo(cx + Math.cos(a - 0.12) * rr * 0.9, crownBase - i * 12 + Math.sin(a - 0.12) * rr * 0.9);
            c.lineTo(cx + Math.cos(a + 0.12) * rr * 0.9, crownBase - i * 12 + Math.sin(a + 0.12) * rr * 0.9);
            c.fill();
          }
        }
      }
      line(c, cx, crownBase - 40, cx, crownBase - 95, near ? OUT : '#cbd5e1', 3);
      break;
    }
    case 'empire': {
      // Classic setback tower with a tall mast.
      const tiers = [1, 0.78, 0.56, 0.36];
      const heights = [0.55, 0.22, 0.13, 0.1];
      let y = base;
      tiers.forEach((t, i) => {
        const tw = w * t;
        const th = h * heights[i];
        block(c, x + (w - tw) / 2, y - th, tw, th + (i === 0 ? 60 : 2), color, near);
        windows(c, x + (w - tw) / 2 + 6, y - th + 8, tw - 12, th - 12, 11, 17, lit, r, near);
        y -= th;
      });
      rrect(c, x + w / 2 - 4, y - 34, 8, 36, 2, '#cbd5e1', near ? 2 : 0);
      line(c, x + w / 2, y - 34, x + w / 2, y - 80, near ? OUT : '#cbd5e1', 2.5);
      if (near) circle(c, x + w / 2, y - 82, 3, '#ef4444', 1.5);
      break;
    }
    case 'glass': {
      // Glass curtain wall with mullions, a reflection streak and a slanted top.
      const g = c.createLinearGradient(x, top, x + w, base);
      g.addColorStop(0, near ? '#7dd3fc' : 'rgba(125,211,252,0.7)');
      g.addColorStop(1, near ? '#0e7490' : 'rgba(14,116,144,0.7)');
      c.beginPath();
      c.moveTo(x, top + 24);
      c.lineTo(x + w, top);
      c.lineTo(x + w, base + 60);
      c.lineTo(x, base + 60);
      c.closePath();
      c.fillStyle = g;
      c.fill();
      if (near) {
        c.lineWidth = 2.5;
        c.strokeStyle = OUT;
        c.stroke();
      }
      c.strokeStyle = 'rgba(255,255,255,0.35)';
      c.lineWidth = 1;
      for (let mx = x + 10; mx < x + w; mx += 12) {
        c.beginPath();
        c.moveTo(mx, top + 24 - ((mx - x) / w) * 24);
        c.lineTo(mx, base);
        c.stroke();
      }
      for (let my = top + 34; my < base; my += 16) {
        c.beginPath();
        c.moveTo(x, my);
        c.lineTo(x + w, my);
        c.stroke();
      }
      c.fillStyle = 'rgba(255,255,255,0.25)';
      c.beginPath();
      c.moveTo(x + w * 0.2, base);
      c.lineTo(x + w * 0.45, base);
      c.lineTo(x + w * 0.75, top + 10);
      c.lineTo(x + w * 0.5, top + 16);
      c.closePath();
      c.fill();
      break;
    }
    case 'stack': {
      // Bundled tubes of different heights with twin antennas (think Willis).
      const cols = 3;
      const cw = w / cols;
      const hs = [0.72, 1, 0.86];
      hs.forEach((k, i) => {
        block(c, x + i * cw, base - h * k, cw + 1, h * k + 60, color, near);
        windows(c, x + i * cw + 5, base - h * k + 8, cw - 8, h * k - 14, 9, 14, lit * 0.8, r, near);
      });
      const tx = x + cw;
      line(c, tx + cw * 0.3, base - h, tx + cw * 0.3, base - h - 60, near ? OUT : '#e2e8f0', 3);
      line(c, tx + cw * 0.7, base - h, tx + cw * 0.7, base - h - 60, near ? OUT : '#e2e8f0', 3);
      break;
    }
    case 'classic': {
      // Stone office building: cornice, arched windows, columns at the entrance.
      block(c, x, top, w, h + 60, color, near);
      rrect(c, x - 4, top - 6, w + 8, 10, 2, '#e7e5e4', near ? 2 : 0);
      for (let wy = top + 16; wy < base - 40; wy += 26) {
        for (let wx = x + 10; wx < x + w - 16; wx += 20) {
          c.beginPath();
          c.moveTo(wx, wy + 16);
          c.lineTo(wx, wy + 5);
          c.arc(wx + 5, wy + 5, 5, Math.PI, TAU);
          c.lineTo(wx + 10, wy + 16);
          c.closePath();
          c.fillStyle = r() < lit ? '#fde68a' : 'rgba(30,41,59,0.45)';
          c.fill();
        }
      }
      if (near) {
        for (let k = 0; k < 4; k++) rrect(c, x + w * 0.2 + k * (w * 0.6) / 3 - 3, base - 34, 7, 34, 2, '#f5f5f4', 1.5);
        rrect(c, x + w * 0.15, base - 40, w * 0.7, 7, 2, '#e7e5e4', 2);
      }
      break;
    }
    case 'dome': {
      // A civic building with a copper dome.
      block(c, x, top + 30, w, h - 30 + 60, color, near);
      windows(c, x + 10, top + 44, w - 20, h - 60, 18, 24, lit, r, near);
      rrect(c, x + w * 0.25, top + 14, w * 0.5, 18, 3, '#e7e5e4', near ? 2 : 0);
      c.beginPath();
      c.arc(x + w / 2, top + 14, w * 0.25, Math.PI, TAU);
      c.closePath();
      finish(c, '#5eaaa8', near ? 2.5 : 0);
      c.fillStyle = 'rgba(255,255,255,0.25)';
      c.beginPath();
      c.ellipse(x + w * 0.42, top + 2, w * 0.06, w * 0.12, 0.4, 0, TAU);
      c.fill();
      line(c, x + w / 2, top + 14 - w * 0.25, x + w / 2, top - w * 0.25 - 6, near ? OUT : '#e2e8f0', 3);
      break;
    }
    case 'brown': {
      // Brownstone walk-up: brick, cornice, zig-zag fire escape, and sometimes a water tower.
      block(c, x, top, w, h + 60, color, near);
      rrect(c, x - 4, top - 8, w + 8, 10, 2, '#d6d3d1', near ? 2 : 0);
      windows(c, x + 10, top + 12, w - 20, h - 30, 22, 28, lit, r, near);
      if (near) {
        // fire escape
        const fx = x + w * 0.55;
        for (let fy = top + 22; fy < base - 20; fy += 28) {
          line(c, fx - 18, fy + 16, fx + 22, fy + 16, '#1f2937', 2.5);
          line(c, fx - 14, fy + 16, fx + 14, fy + 2 + 28, '#1f2937', 1.5);
        }
        if (r() < 0.35) {
          const tx = x + w * 0.3;
          line(c, tx - 10, top - 8, tx - 12, top - 26, OUT, 3);
          line(c, tx + 10, top - 8, tx + 12, top - 26, OUT, 3);
          rrect(c, tx - 15, top - 50, 30, 26, 4, '#a16207', 2.5);
          poly(c, [tx - 17, top - 50, tx, top - 62, tx + 17, top - 50], '#78350f', 2.5);
          line(c, tx - 15, top - 40, tx + 15, top - 40, '#713f12', 1.5);
        }
      }
      break;
    }
  }
}

function cityFar(c: C): void {
  // A hazy, distant skyline: just shapes, a few windows.
  const r = rng(5);
  const styles: Style[] = ['empire', 'glass', 'deco', 'stack', 'classic', 'glass', 'empire', 'dome'];
  let x = 0;
  let i = 0;
  while (x < 930) {
    const w = 70 + Math.floor(r() * 50);
    const s = styles[i++ % styles.length];
    building(c, s, x, Math.min(w, 960 - x), 160 + r() * 140, 470, 'rgba(165,180,252,0.6)', r, false);
    x += w + 10 + Math.floor(r() * 20);
  }
}

function cityMid(c: C): void {
  // Tall downtown towers, softer colors, behind the near street.
  const r = rng(13);
  const plan: [Style, number, number][] = [
    ['deco', 110, 300], ['glass', 90, 230], ['stack', 120, 280], ['empire', 110, 300], ['glass', 100, 250],
    ['deco', 100, 260], ['stack', 110, 240], ['empire', 100, 280], ['glass', 90, 220], ['dome', 130, 180],
    ['deco', 120, 310], ['glass', 110, 260],
  ];
  const colors = ['#8b93d8', '#7c84cf', '#9aa1de'];
  let x = 20;
  for (const [s, w, h] of plan) {
    if (x > WIDE - 80) break;
    building(c, s, x, w, h, 462, colors[Math.floor(r() * colors.length)], r, false);
    x += w + 30 + Math.floor(r() * 50);
  }
}

function cityNear(c: C): void {
  // The street right behind the rooftops: lower buildings with lots of detail.
  const r = rng(9);
  const plan: [Style, number, number][] = [
    ['brown', 100, 110], ['classic', 140, 150], ['glass', 96, 190], ['brown', 92, 100], ['dome', 140, 160],
    ['brown', 104, 120], ['classic', 130, 140], ['glass', 90, 170], ['brown', 96, 115], ['classic', 150, 130],
    ['brown', 100, 105], ['dome', 130, 150],
  ];
  const colors: Record<Style, string[]> = {
    brown: ['#9a4a3a', '#8b5a3c', '#a5563f'],
    classic: ['#d6cfc4', '#cbbfae'],
    dome: ['#e7e0d3'],
    glass: ['#0e7490'],
    deco: ['#6d72c3'],
    empire: ['#7c83d6'],
    stack: ['#475569'],
  };
  let x = 10;
  for (const [s, w, h] of plan) {
    if (x > WIDE - 60) break;
    const palette = colors[s];
    building(c, s, x, w, h, 452, palette[Math.floor(r() * palette.length)], r, true);
    x += w + 26 + Math.floor(r() * 36);
  }
}

// ---------------------------------------------------------------- playground

/** A detailed red-brick schoolhouse with a portico, clock, bell tower, flag and sign. */
function school(c: C, cx: number, base: number, s: number): void {
  const w = 430 * s;
  const h = 170 * s;
  const left = cx - w / 2;
  const top = base - h;
  // flagpole
  line(c, left + w + 40 * s, base, left + w + 40 * s, top - 90 * s, OUT, 4);
  line(c, left + w + 40 * s, base, left + w + 40 * s, top - 90 * s, '#e5e7eb', 2);
  c.beginPath();
  c.moveTo(left + w + 41 * s, top - 88 * s);
  c.quadraticCurveTo(left + w + 60 * s, top - 92 * s, left + w + 80 * s, top - 84 * s);
  c.lineTo(left + w + 80 * s, top - 62 * s);
  c.quadraticCurveTo(left + w + 60 * s, top - 70 * s, left + w + 41 * s, top - 64 * s);
  c.closePath();
  finish(c, '#2563eb', 2);
  // main brick building
  c.beginPath();
  c.rect(left, top, w, h);
  finish(c, '#c2410c', 2.5);
  c.save();
  c.beginPath();
  c.rect(left, top, w, h);
  c.clip();
  c.strokeStyle = 'rgba(124,45,18,0.35)';
  c.lineWidth = 1;
  for (let y = top; y < base; y += 7 * s) {
    c.beginPath();
    c.moveTo(left, y);
    c.lineTo(left + w, y);
    c.stroke();
    const off = (Math.round((y - top) / (7 * s)) % 2) * 9 * s;
    for (let x = left + off; x < left + w; x += 18 * s) {
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x, y + 7 * s);
      c.stroke();
    }
  }
  c.fillStyle = 'rgba(15,23,42,0.12)';
  c.fillRect(left + w * 0.8, top, w * 0.2, h);
  c.restore();
  // white trim: cornice and base
  rrect(c, left - 8 * s, top - 10 * s, w + 16 * s, 14 * s, 3, '#f8fafc', 2);
  rrect(c, left - 4 * s, base - 12 * s, w + 8 * s, 12 * s, 2, '#e7e5e4', 2);
  // windows with frames, panes, sills and green shutters (skip the middle for the entrance)
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 6; col++) {
      if (col === 2 || col === 3) continue;
      const wx = left + 24 * s + col * 66 * s;
      const wy = top + 22 * s + row * 66 * s;
      rrect(c, wx - 9 * s, wy, 8 * s, 42 * s, 1, '#15803d', 1.5);
      rrect(c, wx + 36 * s, wy, 8 * s, 42 * s, 1, '#15803d', 1.5);
      rrect(c, wx, wy, 34 * s, 42 * s, 2, '#f8fafc', 2);
      rrect(c, wx + 3 * s, wy + 3 * s, 28 * s, 36 * s, 1, '#bfdbfe', 0);
      line(c, wx + 17 * s, wy + 3 * s, wx + 17 * s, wy + 39 * s, '#f8fafc', 2);
      line(c, wx + 3 * s, wy + 21 * s, wx + 31 * s, wy + 21 * s, '#f8fafc', 2);
      c.fillStyle = 'rgba(255,255,255,0.5)';
      c.beginPath();
      c.moveTo(wx + 5 * s, wy + 18 * s);
      c.lineTo(wx + 14 * s, wy + 5 * s);
      c.lineTo(wx + 17 * s, wy + 5 * s);
      c.lineTo(wx + 8 * s, wy + 18 * s);
      c.fill();
      rrect(c, wx - 3 * s, wy + 42 * s, 40 * s, 5 * s, 1, '#e7e5e4', 1.5);
    }
  }
  // bell tower (cupola) with a bell and a peaked roof
  const bw = 54 * s;
  const btop = top - 46 * s - 70 * s;
  // The tower rises from the roof behind the pediment, so its base is hidden by the triangle.
  c.beginPath();
  c.rect(cx - bw / 2 - 6 * s, top - 30 * s, bw + 12 * s, 30 * s);
  finish(c, '#c2410c', 2.5);
  rrect(c, cx - bw / 2, btop, bw, top - 30 * s - btop + 2, 3, '#f8fafc', 2.5);
  rrect(c, cx - bw / 2 - 4 * s, btop + 58 * s, bw + 8 * s, 8 * s, 2, '#e7e5e4', 2);
  c.beginPath();
  c.moveTo(cx - 14 * s, btop + 54 * s);
  c.lineTo(cx - 14 * s, btop + 22 * s);
  c.arc(cx, btop + 22 * s, 14 * s, Math.PI, TAU);
  c.lineTo(cx + 14 * s, btop + 54 * s);
  c.closePath();
  finish(c, '#334155', 2);
  c.beginPath();
  c.moveTo(cx - 9 * s, btop + 44 * s);
  c.quadraticCurveTo(cx - 9 * s, btop + 24 * s, cx, btop + 22 * s);
  c.quadraticCurveTo(cx + 9 * s, btop + 24 * s, cx + 9 * s, btop + 44 * s);
  c.closePath();
  finish(c, '#facc15', 1.5);
  poly(c, [cx - bw / 2 - 8 * s, btop + 2, cx, btop - 40 * s, cx + bw / 2 + 8 * s, btop + 2], '#991b1b', 2.5);
  line(c, cx, btop - 40 * s, cx, btop - 58 * s, OUT, 2.5);
  poly(c, [cx, btop - 58 * s, cx + 12 * s, btop - 53 * s, cx, btop - 49 * s], '#facc15', 1.5);
  // portico: steps, columns, doors, pediment with a clock and the sign
  const pw = 120 * s;
  const pl = cx - pw / 2;
  for (let k = 0; k < 3; k++) rrect(c, pl - 10 * s + k * 6 * s, base - (k + 1) * 6 * s, pw + 20 * s - k * 12 * s, 6 * s, 1, '#d6d3d1', 1.5);
  rrect(c, cx - 26 * s, base - 76 * s, 52 * s, 58 * s, 3, '#7c2d12', 2);
  line(c, cx, base - 76 * s, cx, base - 18 * s, OUT, 2);
  rrect(c, cx - 20 * s, base - 70 * s, 14 * s, 18 * s, 2, '#bfdbfe', 1);
  rrect(c, cx + 6 * s, base - 70 * s, 14 * s, 18 * s, 2, '#bfdbfe', 1);
  for (let k = 0; k < 4; k++) {
    const colX = pl + 6 * s + k * ((pw - 22 * s) / 3);
    rrect(c, colX, top + 24 * s, 10 * s, h - 42 * s, 2, '#f8fafc', 2);
  }
  rrect(c, pl - 6 * s, top + 8 * s, pw + 12 * s, 18 * s, 2, '#f8fafc', 2);
  poly(c, [pl - 10 * s, top + 10 * s, cx, top - 46 * s, pl + pw + 10 * s, top + 10 * s], '#f8fafc', 2.5);
  circle(c, cx, top - 14 * s, 14 * s, '#ffffff', 2);
  line(c, cx, top - 14 * s, cx, top - 24 * s, OUT, 2);
  line(c, cx, top - 14 * s, cx + 7 * s, top - 11 * s, OUT, 2);
  c.fillStyle = '#1e3a8a';
  c.font = `bold ${Math.round(14 * s)}px "Fredoka", "Trebuchet MS", sans-serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('SCHOOL', cx, top + 17 * s);
  // bushes along the front
  for (const bx of [left + 30 * s, left + 110 * s, left + w - 110 * s, left + w - 30 * s]) {
    ellipse(c, bx, base - 6 * s, 30 * s, 16 * s, '#16a34a', 2);
    ellipse(c, bx - 8 * s, base - 12 * s, 12 * s, 7 * s, 'rgba(134,239,172,0.6)', 0);
  }
}

function schoolBus(c: C, x: number, base: number): void {
  rrect(c, x, base - 70, 200, 56, 12, '#facc15', 2.5);
  rrect(c, x + 160, base - 50, 50, 36, 8, '#facc15', 2.5);
  line(c, x + 4, base - 34, x + 206, base - 34, OUT, 2.5);
  line(c, x + 4, base - 28, x + 206, base - 28, OUT, 2.5);
  for (let i = 0; i < 6; i++) rrect(c, x + 12 + i * 24, base - 62, 18, 18, 3, '#bfdbfe', 1.5);
  rrect(c, x + 166, base - 62, 22, 18, 3, '#bfdbfe', 1.5);
  c.fillStyle = OUT;
  c.font = 'bold 12px "Trebuchet MS", sans-serif';
  c.textAlign = 'center';
  c.fillText('SCHOOL BUS', x + 80, base - 22);
  for (const wx of [x + 40, x + 160]) {
    circle(c, wx, base - 12, 13, '#1f2937', 2);
    circle(c, wx, base - 12, 5, '#9ca3af', 0);
  }
  // stop sign arm
  poly(c, [x - 2, base - 56, x - 14, base - 56, x - 20, base - 48, x - 14, base - 40, x - 2, base - 40], '#ef4444', 2);
}

function playgroundFar(c: C): void {
  // two layers of rolling hills with little houses and trees
  const hill = (y0: number, amp: number, color: string, phase: number) => {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(0, 540);
    for (let x = 0; x <= 960; x += 16) c.lineTo(x, y0 + Math.sin(x / 140 + phase) * amp + Math.sin(x / 53 + phase) * amp * 0.3);
    c.lineTo(960, 540);
    c.fill();
  };
  hill(360, 30, '#bbf7d0', 0);
  const house = (x: number, y: number, color: string) => {
    c.fillStyle = color;
    c.fillRect(x, y, 34, 24);
    c.fillStyle = '#b91c1c';
    c.beginPath();
    c.moveTo(x - 4, y);
    c.lineTo(x + 17, y - 16);
    c.lineTo(x + 38, y);
    c.fill();
    c.fillStyle = '#bfdbfe';
    c.fillRect(x + 6, y + 8, 8, 8);
  };
  house(150, 352, '#fef3c7');
  house(620, 348, '#e0f2fe');
  house(820, 356, '#fce7f3');
  hill(395, 20, '#86efac', 2);
}

function playgroundMid(c: C): void {
  drawTree(c, 120, 440, 0.7, 31);
  school(c, 560, 440, 1);
  drawTree(c, 940, 440, 0.8, 33);
  drawTree(c, 1080, 440, 0.6, 35);
  schoolBus(c, 1250, 444);
  drawTree(c, 1600, 440, 0.75, 37);
  drawTree(c, 1760, 440, 0.65, 39);
}

function swingSet(c: C, x: number): void {
  const top = GROUND - 150;
  const w = 170;
  for (const lx of [x, x + w]) {
    line(c, lx, top, lx - 30, GROUND, OUT, 9);
    line(c, lx, top, lx - 30, GROUND, '#2563eb', 5);
    line(c, lx, top, lx + 30, GROUND, OUT, 9);
    line(c, lx, top, lx + 30, GROUND, '#2563eb', 5);
  }
  line(c, x - 4, top, x + w + 4, top, OUT, 10);
  line(c, x - 4, top, x + w + 4, top, '#3b82f6', 6);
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
  line(c, x, GROUND, x + 8, deck, OUT, 8);
  line(c, x, GROUND, x + 8, deck, '#f59e0b', 4);
  line(c, x + 26, GROUND, x + 34, deck, OUT, 8);
  line(c, x + 26, GROUND, x + 34, deck, '#f59e0b', 4);
  for (let i = 1; i < 6; i++) {
    const t = i / 6;
    line(c, x + 8 * (1 - t) + 1, GROUND - (GROUND - deck) * t, x + 26 + 8 * t - 1, GROUND - (GROUND - deck) * t, '#334155', 3);
  }
  rrect(c, x + 4, deck - 6, 52, 10, 3, '#16a34a', 2.5);
  line(c, x + 8, deck - 6, x + 8, deck - 50, OUT, 5);
  line(c, x + 52, deck - 6, x + 52, deck - 50, OUT, 5);
  poly(c, [x - 4, deck - 48, x + 30, deck - 78, x + 64, deck - 48], '#facc15', 2.5);
  ribbonPath(c, { x: x + 54, y: deck - 2 }, { x: x + 120, y: deck + 10 }, { x: x + 170, y: GROUND - 10 }, () => 9);
  finish(c, '#f97316', 2.5);
  ribbonPath(c, { x: x + 54, y: deck - 8 }, { x: x + 120, y: deck + 4 }, { x: x + 170, y: GROUND - 16 }, () => 2);
  finish(c, '#fdba74', 0);
  line(c, x + 168, GROUND - 10, x + 168, GROUND, OUT, 4);
}

function bar(c: C, draw: () => void, color: string, w = 4): void {
  c.beginPath();
  draw();
  c.strokeStyle = OUT;
  c.lineWidth = w + 3;
  c.stroke();
  c.beginPath();
  draw();
  c.strokeStyle = color;
  c.lineWidth = w;
  c.stroke();
}

function climbingDome(c: C, cx: number): void {
  const r = 70;
  for (const k of [-0.7, -0.35, 0, 0.35, 0.7]) {
    bar(c, () => c.ellipse(cx, GROUND, Math.abs(k) * r + 1, r, 0, Math.PI, TAU), k === 0 ? '#ef4444' : '#22c55e');
  }
  for (const h of [0.35, 0.7]) {
    const y = GROUND - r * h;
    const half = r * Math.sqrt(1 - h * h);
    bar(c, () => {
      c.moveTo(cx - half, y);
      c.lineTo(cx + half, y);
    }, '#3b82f6');
  }
  bar(c, () => c.arc(cx, GROUND, r, Math.PI, TAU), '#ef4444');
}

function merryGoRound(c: C, cx: number): void {
  rrect(c, cx - 8, GROUND - 26, 16, 26, 3, '#64748b', 2);
  ellipse(c, cx, GROUND - 26, 70, 14, '#ef4444');
  c.save();
  c.beginPath();
  c.ellipse(cx, GROUND - 26, 70, 14, 0, 0, TAU);
  c.clip();
  c.fillStyle = '#facc15';
  for (let i = 0; i < 6; i += 2) {
    c.beginPath();
    c.moveTo(cx, GROUND - 26);
    c.arc(cx, GROUND - 26, 80, (i * Math.PI) / 3, ((i + 1) * Math.PI) / 3);
    c.closePath();
    c.fill();
  }
  c.restore();
  ellipse(c, cx, GROUND - 26, 70, 14, 'rgba(0,0,0,0)', 2.5);
  rrect(c, cx - 70, GROUND - 26, 140, 8, 4, '#b91c1c', 2);
  for (const k of [-0.75, -0.25, 0.25, 0.75]) {
    const hx = cx + k * 60;
    bar(c, () => {
      c.moveTo(hx, GROUND - 30);
      c.lineTo(hx, GROUND - 70);
      c.quadraticCurveTo(cx + k * 30, GROUND - 92, cx, GROUND - 92);
    }, '#3b82f6', 3);
  }
}

function monkeyBars(c: C, x: number): void {
  const w = 180;
  const top = GROUND - 120;
  for (const lx of [x, x + w]) {
    bar(c, () => {
      c.moveTo(lx - 12, GROUND);
      c.lineTo(lx - 12, top);
      c.moveTo(lx + 12, GROUND);
      c.lineTo(lx + 12, top);
    }, '#22c55e', 4);
    for (let y = top + 22; y < GROUND; y += 22) bar(c, () => { c.moveTo(lx - 12, y); c.lineTo(lx + 12, y); }, '#facc15', 3);
  }
  bar(c, () => { c.moveTo(x - 12, top); c.lineTo(x + w + 12, top); }, '#22c55e', 4);
  bar(c, () => { c.moveTo(x - 12, top + 14); c.lineTo(x + w + 12, top + 14); }, '#22c55e', 4);
  for (let bx = x + 26; bx < x + w - 10; bx += 22) bar(c, () => { c.moveTo(bx, top); c.lineTo(bx, top + 14); }, '#ef4444', 3);
}

function springDuck(c: C, x: number): void {
  for (let i = 0; i < 5; i++) ellipse(c, x, GROUND - 6 - i * 7, 10, 4, 'rgba(0,0,0,0)', 2.5);
  ellipse(c, x, GROUND - 52, 26, 17, '#facc15');
  circle(c, x + 18, GROUND - 76, 12, '#facc15');
  poly(c, [x + 28, GROUND - 78, x + 42, GROUND - 74, x + 28, GROUND - 70], '#f97316', 2);
  circle(c, x + 21, GROUND - 79, 2.2, OUT, 0);
  ellipse(c, x - 8, GROUND - 54, 12, 7, '#fde047', 2, 0.3);
  line(c, x + 4, GROUND - 62, x + 4, GROUND - 74, OUT, 4);
  line(c, x - 4, GROUND - 72, x + 12, GROUND - 72, OUT, 4);
}

function bench(c: C, x: number): void {
  for (const lx of [x + 10, x + 70]) rrect(c, lx, GROUND - 22, 6, 22, 2, '#334155', 1.5);
  rrect(c, x, GROUND - 26, 86, 8, 2, '#b45309', 2);
  rrect(c, x, GROUND - 46, 86, 7, 2, '#b45309', 2);
  rrect(c, x, GROUND - 36, 86, 7, 2, '#b45309', 2);
}

function sandbox(c: C, x: number): void {
  rrect(c, x, GROUND - 18, 140, 18, 3, '#b45309', 2.5);
  ellipse(c, x + 70, GROUND - 18, 64, 7, '#fde68a', 0);
  poly(c, [x + 92, GROUND - 22, x + 112, GROUND - 22, x + 108, GROUND - 40, x + 96, GROUND - 40], '#3b82f6', 2);
  line(c, x + 96, GROUND - 40, x + 108, GROUND - 40, OUT, 2);
  line(c, x + 40, GROUND - 20, x + 52, GROUND - 46, OUT, 3);
  ellipse(c, x + 54, GROUND - 48, 6, 4, '#ef4444', 1.5, -1);
}

function picketFence(c: C, x0: number, x1: number): void {
  c.fillStyle = '#f8fafc';
  c.strokeStyle = 'rgba(30,41,59,0.35)';
  c.lineWidth = 1.5;
  for (let x = x0; x < x1; x += 24) {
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
  c.fillRect(x0, GROUND - 28, x1 - x0, 5);
  c.fillRect(x0, GROUND - 14, x1 - x0, 5);
}

function playgroundNear(c: C): void {
  // Three screens wide, so equipment is spread out and rarely repeats.
  picketFence(c, 0, 2880);
  drawTree(c, 560, GROUND + 2, 0.85, 5);
  drawTree(c, 1620, GROUND + 2, 0.8, 9);
  drawTree(c, 2080, GROUND + 2, 0.7, 13);
  drawTree(c, 2840, GROUND + 2, 0.75, 17);
  for (const [x, rx] of [[285, 110], [880, 110], [1360, 80], [1800, 80], [2340, 110]]) groundShadow(c, x, GROUND, rx, 7);
  swingSet(c, 200);
  bench(c, 470);
  slide(c, 790);
  sandbox(c, 1060);
  climbingDome(c, 1360);
  merryGoRound(c, 1800);
  monkeyBars(c, 2250);
  springDuck(c, 2640);
}

// ---------------------------------------------------------------- underwater reef

function kelp(c: C, x: number, h: number, seed: number, color = '#15803d', leaf = '#22c55e', lw = 2): void {
  const r = rng(seed);
  const segs = 6;
  let px = x;
  let py = GROUND;
  for (let i = 0; i < segs; i++) {
    const ny = py - h / segs;
    const nx = x + Math.sin(i * 1.3 + seed) * 10;
    ribbonPath(c, { x: px, y: py }, { x: (px + nx) / 2 + (i % 2 ? 8 : -8), y: (py + ny) / 2 }, { x: nx, y: ny }, (t) => 4.5 - (i + t) * 0.4);
    finish(c, color, lw);
    const side = i % 2 ? 1 : -1;
    const a = side > 0 ? -0.5 : Math.PI + 0.5;
    ellipse(c, nx + Math.cos(a) * 14, ny + Math.sin(a) * 10 + 6, 16, 5.5, r() < 0.5 ? leaf : color, lw, a);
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

function rock(c: C, x: number, w: number, h: number, color = '#64748b', lw = 2.5): void {
  c.beginPath();
  c.ellipse(x, GROUND, w, h, 0, Math.PI, TAU);
  c.closePath();
  finish(c, color, lw);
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

function clam(c: C, x: number): void {
  c.beginPath();
  c.arc(x, GROUND - 4, 18, Math.PI, TAU);
  c.closePath();
  finish(c, '#f9a8d4', 2);
  c.beginPath();
  c.arc(x, GROUND - 4, 18, Math.PI + 0.25, TAU - 0.25);
  c.strokeStyle = '#db2777';
  c.lineWidth = 1.2;
  for (let a = Math.PI + 0.4; a < TAU - 0.3; a += 0.4) {
    c.moveTo(x, GROUND - 4);
    c.lineTo(x + Math.cos(a) * 17, GROUND - 4 + Math.sin(a) * 17);
  }
  c.stroke();
  circle(c, x, GROUND - 8, 4.5, '#f8fafc', 1.5);
}

function anchor(c: C, x: number): void {
  const top = GROUND - 120;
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

function reefMid(c: C): void {
  // A dim kelp forest and rock arches in between the far haze and the near reef.
  for (let i = 0; i < 14; i++) kelp(c, 60 + i * 135 + (i % 3) * 20, 200 + (i % 4) * 50, 100 + i, 'rgba(6,78,59,0.75)', 'rgba(21,128,61,0.75)', 0);
  c.fillStyle = 'rgba(30,58,138,0.55)';
  for (const [x, w, h] of [[360, 160, 150], [1180, 200, 180], [1680, 140, 120]] as const) {
    c.beginPath();
    c.ellipse(x, GROUND + 10, w, h, 0, Math.PI, TAU);
    c.ellipse(x, GROUND + 10, w * 0.45, h * 0.6, 0, TAU, Math.PI, true);
    c.fill();
  }
}

function reefNear(c: C): void {
  kelp(c, 40, 240, 1);
  kelp(c, 70, 170, 2);
  rock(c, 150, 70, 40);
  starfish(c, 130, GROUND - 34, 1.3, '#f97316');
  branchCoral(c, 220, '#fb7185', 1);
  brainCoral(c, 290, 1);
  kelp(c, 470, 280, 3);
  clam(c, 560);
  branchCoral(c, 700, '#f97316', 0.9);
  anchor(c, 880);
  rock(c, 1000, 80, 46);
  starfish(c, 1010, GROUND - 40, 1.1, '#facc15');
  kelp(c, 1130, 210, 4);
  branchCoral(c, 1240, '#c084fc', 1.1);
  brainCoral(c, 1330, 0.8);
  kelp(c, 1480, 260, 5);
  kelp(c, 1510, 180, 6);
  clam(c, 1620);
  rock(c, 1740, 60, 34);
  branchCoral(c, 1830, '#fb7185', 0.8);
}

// ---------------------------------------------------------------- desert

function desertFar(c: C): void {
  const pyramid = (x: number, base: number, h: number) => {
    poly(c, [x - h * 0.9, base, x, base - h, x + h * 0.9, base], '#f6b45a', 0);
    poly(c, [x, base - h, x + h * 0.9, base, x + h * 0.2, base], 'rgba(120,53,15,0.2)', 0);
  };
  pyramid(300, 430, 90);
  pyramid(720, 432, 70);
  const dune = (x: number, base: number, w: number, h: number, color: string) => {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(x - w, base);
    c.quadraticCurveTo(x - w * 0.2, base - h * 2, x + w, base);
    c.fill();
    c.fillStyle = 'rgba(217,119,6,0.2)';
    c.beginPath();
    c.moveTo(x - w * 0.05, base - h * 0.98);
    c.quadraticCurveTo(x + w * 0.5, base - h * 0.7, x + w, base);
    c.lineTo(x + w * 0.3, base);
    c.closePath();
    c.fill();
  };
  dune(160, 470, 320, 60, '#fde68a');
  dune(620, 480, 380, 52, '#fde68a');
  dune(960, 470, 260, 60, '#fde68a');
}

function bigPyramid(c: C, x: number, base: number, h: number): void {
  poly(c, [x - h * 0.85, base, x, base - h, x + h * 0.85, base], '#d97706', 3);
  c.strokeStyle = 'rgba(120,53,15,0.4)';
  c.lineWidth = 2;
  for (let y = base - h + 30; y < base; y += 22) {
    const half = ((y - (base - h)) / h) * h * 0.85;
    c.beginPath();
    c.moveTo(x - half, y);
    c.lineTo(x + half, y);
    c.stroke();
  }
  poly(c, [x, base - h, x + h * 0.85, base, x + h * 0.4, base], 'rgba(0,0,0,0.15)', 0);
  poly(c, [x - 14, base - h + 18, x, base - h, x + 14, base - h + 18], '#facc15', 2);
}

function obelisk(c: C, x: number, base: number, h: number): void {
  poly(c, [x - 13, base, x - 8, base - h, x + 8, base - h, x + 13, base], '#e7b768', 2.5);
  poly(c, [x - 8, base - h, x, base - h - 18, x + 8, base - h], '#facc15', 2);
  c.strokeStyle = 'rgba(92,51,23,0.5)';
  c.lineWidth = 1.5;
  for (let y = base - h + 18; y < base - 10; y += 20) {
    c.beginPath();
    c.arc(x, y, 3, 0, TAU);
    c.stroke();
  }
}

function desertMid(c: C): void {
  bigPyramid(c, 330, 440, 250);
  obelisk(c, 700, 440, 200);
  bigPyramid(c, 1180, 440, 190);
  bigPyramid(c, 1420, 440, 130);
  obelisk(c, 1760, 440, 170);
}

function brokenColumn(c: C, x: number, h: number): void {
  rrect(c, x - 16, GROUND - h, 32, h, 3, '#e7b768', 2.5);
  poly(c, [x - 16, GROUND - h, x - 6, GROUND - h - 10, x + 4, GROUND - h - 2, x + 16, GROUND - h - 8, x + 16, GROUND - h], '#e7b768', 2.5);
  for (let y = GROUND - h + 16; y < GROUND; y += 22) line(c, x - 14, y, x + 14, y, 'rgba(92,51,23,0.4)', 1.5);
  rrect(c, x - 22, GROUND - 10, 44, 10, 2, '#d6a35c', 2);
}

function camel(c: C, x: number): void {
  const B = '#c08a4a';
  for (const lx of [x - 26, x - 14, x + 14, x + 26]) line(c, lx, GROUND - 40, lx + (lx > x ? 2 : -2), GROUND, OUT, 5);
  for (const lx of [x - 26, x - 14, x + 14, x + 26]) line(c, lx, GROUND - 40, lx + (lx > x ? 2 : -2), GROUND, B, 3);
  ellipse(c, x, GROUND - 48, 38, 16, B);
  ellipse(c, x - 6, GROUND - 64, 14, 12, B, 2.5);
  c.beginPath();
  c.moveTo(x + 30, GROUND - 52);
  c.quadraticCurveTo(x + 50, GROUND - 62, x + 46, GROUND - 82);
  c.strokeStyle = OUT;
  c.lineWidth = 11;
  c.stroke();
  c.strokeStyle = B;
  c.lineWidth = 8;
  c.stroke();
  ellipse(c, x + 52, GROUND - 84, 11, 6, B, 2);
  circle(c, x + 52, GROUND - 87, 1.6, OUT, 0);
  rrect(c, x - 18, GROUND - 64, 22, 10, 3, '#b91c1c', 2);
}

function desertNear(c: C): void {
  drawPalm(c, 100, GROUND + 15, 1, 1);
  brokenColumn(c, 360, 90);
  brokenColumn(c, 410, 50);
  camel(c, 700);
  drawPalm(c, 980, GROUND + 15, 0.9, -1);
  drawPalm(c, 1040, GROUND + 15, 0.7, 1);
  brokenColumn(c, 1350, 70);
  drawPalm(c, 1660, GROUND + 15, 1, -1);
}

// ---------------------------------------------------------------- tomb (inside a pyramid)

function tombSky(c: C): void {
  const g = c.createLinearGradient(0, 0, 0, 540);
  g.addColorStop(0, '#2a1d10');
  g.addColorStop(1, '#4a3520');
  c.fillStyle = g;
  c.fillRect(0, 0, 960, 540);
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

function glyph(c: C, kind: number, x: number, y: number): void {
  c.strokeStyle = 'rgba(30,18,8,0.75)';
  c.fillStyle = 'rgba(30,18,8,0.75)';
  c.lineWidth = 2.5;
  c.beginPath();
  switch (kind % 6) {
    case 0:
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
    case 1:
      c.ellipse(x, y - 7, 5, 6, 0, 0, TAU);
      c.moveTo(x, y - 1);
      c.lineTo(x, y + 14);
      c.moveTo(x - 8, y + 2);
      c.lineTo(x + 8, y + 2);
      c.stroke();
      break;
    case 2:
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
    case 3:
      for (let k = 0; k < 3; k++) {
        c.moveTo(x - 10, y - 6 + k * 6);
        for (let i = 0; i <= 4; i++) c.lineTo(x - 10 + i * 5, y - 6 + k * 6 + (i % 2 ? -3 : 0));
      }
      c.stroke();
      break;
    case 4:
      c.ellipse(x, y + 2, 6, 8, 0, 0, TAU);
      c.fill();
      c.beginPath();
      c.moveTo(x - 6, y - 2);
      c.lineTo(x - 13, y - 8);
      c.moveTo(x + 6, y - 2);
      c.lineTo(x + 13, y - 8);
      c.stroke();
      break;
    default:
      c.moveTo(x, y + 14);
      c.quadraticCurveTo(x - 7, y, x, y - 14);
      c.quadraticCurveTo(x + 7, y, x, y + 14);
      c.fill();
  }
}

function tombFar(c: C): void {
  for (let px = 30; px < 960; px += 240) {
    rrect(c, px, 70, 180, 300, 6, 'rgba(166,124,70,0.55)', 0);
    c.strokeStyle = 'rgba(30,18,8,0.5)';
    c.lineWidth = 3;
    c.strokeRect(px + 6, 76, 168, 288);
    for (let col = 0; col < 4; col++) {
      for (let row = 0; row < 7; row++) glyph(c, col * 3 + row + px, px + 30 + col * 40, 104 + row * 38);
    }
  }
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

function goldPile(c: C, x: number): void {
  const r = rng(x);
  for (let i = 0; i < 26; i++) {
    const px = x + (r() * 2 - 1) * 40 * (1 - i / 40);
    const py = GROUND - 4 - r() * 22 * (1 - Math.abs(px - x) / 50);
    ellipse(c, px, py, 5, 2.5, i % 3 ? '#facc15' : '#eab308', 1);
  }
}

function tombMid(c: C): void {
  for (let x = 120; x < WIDE; x += 420) pillar(c, x);
}

function tombNear(c: C): void {
  torch(c, 260, 220);
  sarcophagus(c, 470);
  jar(c, 640, '#3b82f6');
  jar(c, 672, '#22c55e');
  jar(c, 704, '#b91c1c');
  torch(c, 900, 220);
  goldPile(c, 1150);
  torch(c, 1450, 220);
  sarcophagus(c, 1640);
  jar(c, 1800, '#facc15');
}

// ---------------------------------------------------------------- sunken ship

function shipSky(c: C): void {
  const g = c.createLinearGradient(0, 0, 0, 540);
  g.addColorStop(0, '#0e7490');
  g.addColorStop(0.55, '#0c4a6e');
  g.addColorStop(1, '#082f49');
  c.fillStyle = g;
  c.fillRect(0, 0, 960, 540);
  c.fillStyle = 'rgba(255,255,255,0.06)';
  for (const x of [80, 300, 520, 760]) {
    c.beginPath();
    c.moveTo(x, 0);
    c.lineTo(x + 60, 0);
    c.lineTo(x + 180, 540);
    c.lineTo(x + 70, 540);
    c.closePath();
    c.fill();
  }
  const r = rng(51);
  for (let i = 0; i < 26; i++) {
    c.beginPath();
    c.arc(r() * 960, r() * 420, 2 + r() * 4, 0, TAU);
    c.strokeStyle = 'rgba(255,255,255,0.35)';
    c.lineWidth = 1.2;
    c.stroke();
  }
}

/** A hull outline (bow on the right): flat deck line, curved bottom. */
function hullPath(c: C, x: number, deckY: number, w: number, h: number): void {
  c.beginPath();
  c.moveTo(x, deckY);
  c.lineTo(x + w * 0.88, deckY);
  c.quadraticCurveTo(x + w, deckY - 10, x + w * 1.04, deckY - 26);
  c.quadraticCurveTo(x + w * 0.96, deckY + h * 0.7, x + w * 0.7, deckY + h);
  c.lineTo(x + w * 0.12, deckY + h);
  c.quadraticCurveTo(x - w * 0.02, deckY + h * 0.6, x, deckY);
  c.closePath();
}

function shipFar(c: C): void {
  c.fillStyle = 'rgba(8,47,73,0.7)';
  c.save();
  c.translate(240, 400);
  c.rotate(-0.12);
  hullPath(c, -180, -60, 360, 90);
  c.fill();
  c.fillRect(-40, -220, 8, 170);
  c.fillRect(60, -180, 6, 130);
  c.restore();
  c.save();
  c.translate(760, 410);
  c.rotate(0.18);
  hullPath(c, -140, -40, 260, 70);
  c.fill();
  c.fillRect(-20, -170, 7, 140);
  c.restore();
  c.fillStyle = 'rgba(15,23,42,0.4)';
  c.beginPath();
  c.ellipse(500, 470, 220, 60, 0, Math.PI, TAU);
  c.fill();
}

/** The big wrecked galleon: planked hull with a hole, portholes, stern castle, broken mast and torn sail. */
function galleon(c: C, x: number, deckY: number): void {
  const w = 820;
  const h = 200;
  c.save();
  c.translate(x + w / 2, deckY + h / 2);
  c.rotate(-0.05);
  c.translate(-(x + w / 2), -(deckY + h / 2));
  // stern castle
  rrect(c, x + 10, deckY - 90, 190, 96, 6, '#7c4a24', 2.5);
  for (let i = 0; i < 3; i++) {
    rrect(c, x + 30 + i * 56, deckY - 70, 34, 30, 8, '#1c1917', 2);
    c.fillStyle = 'rgba(253,230,138,0.35)';
    c.fillRect(x + 34 + i * 56, deckY - 66, 26, 22);
  }
  rrect(c, x + 4, deckY - 100, 202, 12, 3, '#92400e', 2.5);
  // hull with planks
  hullPath(c, x, deckY, w, h);
  finish(c, '#7c4a24', 3);
  c.save();
  hullPath(c, x, deckY, w, h);
  c.clip();
  c.strokeStyle = 'rgba(41,22,8,0.55)';
  c.lineWidth = 2;
  for (let y = deckY + 18; y < deckY + h; y += 18) {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + w * 1.1, y);
    c.stroke();
  }
  c.fillStyle = 'rgba(0,0,0,0.18)';
  c.fillRect(x, deckY + h * 0.55, w * 1.1, h);
  // gold trim stripe
  c.fillStyle = '#ca8a04';
  c.fillRect(x, deckY + 8, w * 1.1, 6);
  // the big jagged hole, dark inside
  c.beginPath();
  c.moveTo(x + 430, deckY + 40);
  c.lineTo(x + 470, deckY + 60);
  c.lineTo(x + 500, deckY + 44);
  c.lineTo(x + 540, deckY + 80);
  c.lineTo(x + 520, deckY + 130);
  c.lineTo(x + 470, deckY + 150);
  c.lineTo(x + 440, deckY + 120);
  c.lineTo(x + 410, deckY + 100);
  c.closePath();
  c.fillStyle = '#0b1220';
  c.fill();
  c.strokeStyle = OUT;
  c.lineWidth = 2.5;
  c.stroke();
  c.restore();
  // portholes with a warm glow
  for (let i = 0; i < 6; i++) {
    const px = x + 240 + i * 52;
    if (px > x + 400 && px < x + 560) continue;
    circle(c, px, deckY + 40, 12, '#a16207', 2.5);
    circle(c, px, deckY + 40, 8, 'rgba(253,230,138,0.7)', 1.5);
  }
  // barnacles and seaweed on the hull
  const r = rng(91);
  for (let i = 0; i < 30; i++) circle(c, x + 60 + r() * (w - 140), deckY + 120 + r() * 70, 2 + r() * 2.5, '#cbd5e1', 1);
  for (let i = 0; i < 6; i++) kelp(c, x + 100 + i * 130, 60 + r() * 50, 200 + i, '#15803d', '#22c55e', 1.5);
  // broken mast leaning, with a torn sail and ropes
  c.save();
  c.translate(x + 330, deckY);
  c.rotate(0.38);
  rrect(c, -8, -300, 16, 300, 4, '#92400e', 2.5);
  rrect(c, -70, -250, 140, 10, 3, '#92400e', 2.5);
  c.beginPath();
  c.moveTo(-66, -240);
  c.lineTo(66, -240);
  c.quadraticCurveTo(80, -170, 50, -120);
  c.lineTo(30, -140);
  c.lineTo(10, -118);
  c.lineTo(-20, -150);
  c.lineTo(-50, -126);
  c.quadraticCurveTo(-76, -180, -66, -240);
  c.closePath();
  finish(c, '#e7e5e4', 2.5);
  c.fillStyle = 'rgba(185,28,28,0.75)';
  c.fillRect(-60, -215, 125, 18);
  c.restore();
  c.beginPath();
  c.moveTo(x + 210, deckY - 92);
  c.quadraticCurveTo(x + 300, deckY - 150, x + 420, deckY - 230);
  c.moveTo(x + 560, deckY);
  c.quadraticCurveTo(x + 520, deckY - 120, x + 440, deckY - 240);
  c.strokeStyle = '#a16207';
  c.lineWidth = 2;
  c.stroke();
  // stump of the front mast
  rrect(c, x + 640, deckY - 70, 14, 72, 3, '#92400e', 2.5);
  poly(c, [x + 640, deckY - 70, x + 647, deckY - 86, x + 654, deckY - 70], '#92400e', 2);
  c.restore();
}

function shipMid(c: C): void {
  galleon(c, 60, 260);
  // a second wreck piece: a broken bow sticking out of the sand
  c.save();
  c.translate(1500, 430);
  c.rotate(-0.5);
  hullPath(c, -60, -80, 300, 120);
  finish(c, '#6b3f1d', 3);
  c.restore();
  rock(c, 1260, 120, 50, '#334155', 2.5);
  rock(c, 1800, 100, 60, '#334155', 2.5);
}

function treasureChest(c: C, x: number): void {
  const glow = c.createRadialGradient(x, GROUND - 40, 4, x, GROUND - 40, 80);
  glow.addColorStop(0, 'rgba(253,224,71,0.5)');
  glow.addColorStop(1, 'rgba(253,224,71,0)');
  c.fillStyle = glow;
  c.fillRect(x - 80, GROUND - 120, 160, 130);
  rrect(c, x - 34, GROUND - 40, 68, 40, 4, '#92400e', 2.5);
  for (const bx of [x - 34, x + 26]) rrect(c, bx, GROUND - 40, 8, 40, 1, '#ca8a04', 1.5);
  // open lid
  c.save();
  c.translate(x - 34, GROUND - 40);
  c.rotate(-0.5);
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(68, 0);
  c.quadraticCurveTo(68, -26, 34, -28);
  c.quadraticCurveTo(0, -26, 0, 0);
  c.closePath();
  finish(c, '#a16207', 2.5);
  c.restore();
  goldPile(c, x);
  for (const [dx, dy] of [[-14, 46], [0, 50], [14, 46]]) ellipse(c, x + dx, GROUND - dy, 7, 3, '#facc15', 1.5);
  circle(c, x + 6, GROUND - 52, 4, '#ef4444', 1.5);
  circle(c, x - 10, GROUND - 50, 3.5, '#22c55e', 1.5);
}

function barrel(c: C, x: number, y: number): void {
  c.beginPath();
  c.moveTo(x - 18, y);
  c.quadraticCurveTo(x - 24, y - 24, x - 18, y - 48);
  c.lineTo(x + 18, y - 48);
  c.quadraticCurveTo(x + 24, y - 24, x + 18, y);
  c.closePath();
  finish(c, '#a0522d', 2.5);
  for (const by of [y - 10, y - 38]) line(c, x - 20, by, x + 20, by, '#475569', 3);
  line(c, x - 4, y - 46, x - 4, y - 2, 'rgba(41,22,8,0.4)', 1.5);
  line(c, x + 8, y - 46, x + 8, y - 2, 'rgba(41,22,8,0.4)', 1.5);
}

function cannon(c: C, x: number): void {
  rrect(c, x - 30, GROUND - 20, 60, 16, 4, '#78350f', 2.5);
  for (const wx of [x - 20, x + 20]) circle(c, wx, GROUND - 6, 8, '#57534e', 2);
  c.save();
  c.translate(x, GROUND - 28);
  c.rotate(-0.25);
  rrect(c, -30, -10, 76, 20, 9, '#334155', 2.5);
  rrect(c, 40, -12, 8, 24, 3, '#1f2937', 2);
  c.restore();
  for (const [dx, dy] of [[52, 6], [64, 6], [58, 16]]) circle(c, x + dx, GROUND - dy, 6, '#1f2937', 1.5);
}

function shipWheel(c: C, x: number): void {
  const y = GROUND - 44;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    line(c, x, y, x + Math.cos(a) * 42, y + Math.sin(a) * 42, OUT, 6);
    line(c, x, y, x + Math.cos(a) * 42, y + Math.sin(a) * 42, '#a16207', 3.5);
  }
  c.beginPath();
  c.arc(x, y, 30, 0, TAU);
  c.strokeStyle = OUT;
  c.lineWidth = 10;
  c.stroke();
  c.strokeStyle = '#92400e';
  c.lineWidth = 7;
  c.stroke();
  circle(c, x, y, 8, '#ca8a04', 2);
}

function shipNear(c: C): void {
  barrel(c, 90, GROUND);
  barrel(c, 132, GROUND);
  barrel(c, 111, GROUND - 46);
  kelp(c, 220, 150, 61);
  treasureChest(c, 390);
  cannon(c, 640);
  shipWheel(c, 880);
  kelp(c, 980, 200, 63);
  barrel(c, 1120, GROUND);
  clam(c, 1220);
  treasureChest(c, 1420);
  kelp(c, 1560, 170, 65);
  cannon(c, 1720);
  starfish(c, 1860, GROUND - 6, 1.2, '#f97316');
}

/** Wooden shipwreck tiles: deck top, hull planks, a broken beam, sand, and a cracked crate. */
function tilesShip(c: C): void {
  const planks = (ox: number, base: string, dark: string) => {
    c.fillStyle = base;
    c.fillRect(ox, 0, 32, 32);
    c.fillStyle = dark;
    for (let y = 7; y < 32; y += 8) c.fillRect(ox, y, 32, 1.5);
    const r = rng(ox + 5);
    for (let i = 0; i < 4; i++) c.fillRect(ox + 4 + r() * 24, Math.floor(r() * 4) * 8 + 1, 1.5, 6);
  };
  planks(0, '#9a6232', '#5c3317');
  c.fillStyle = '#c08a4a';
  c.fillRect(0, 0, 32, 4);
  c.fillStyle = '#3f2410';
  for (const x of [5, 27]) c.fillRect(x, 1, 2, 2);
  planks(32, '#6b3f1d', '#3f2410');
  const r = rng(3);
  for (let i = 0; i < 3; i++) {
    c.beginPath();
    c.arc(32 + 5 + r() * 22, 6 + r() * 22, 1.6, 0, TAU);
    c.fillStyle = '#cbd5e1';
    c.fill();
  }
  // broken beam (one-way platform)
  rrect(c, 65, 1, 30, 11, 3, '#a0522d', 2);
  line(c, 70, 6, 90, 6, '#5c3317', 1.2);
  dirtTile(c, 96, '#fef3c7', '#d6b36a', '#fffbeb');
  // cracked crate
  c.fillStyle = '#b07038';
  c.fillRect(128, 0, 32, 32);
  c.strokeStyle = '#5c3317';
  c.lineWidth = 2.5;
  c.strokeRect(129.5, 1.5, 29, 29);
  c.beginPath();
  c.moveTo(130, 2);
  c.lineTo(158, 30);
  c.stroke();
  c.strokeStyle = OUT;
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(144, 2);
  c.lineTo(140, 12);
  c.lineTo(147, 17);
  c.lineTo(141, 30);
  c.stroke();
}

// ---------------------------------------------------------------- seesaw

function seesawPlank(c: C): void {
  // Plank across the bottom, handles near each end. Rotates around (82, 22).
  for (const hx of [20, 144]) {
    line(c, hx, 18, hx, 5, OUT, 5);
    line(c, hx - 7, 5, hx + 7, 5, OUT, 5);
    line(c, hx, 18, hx, 5, '#3b82f6', 2.5);
    line(c, hx - 7, 5, hx + 7, 5, '#3b82f6', 2.5);
  }
  c.beginPath();
  roundRectPath(c, 2, 16, 160, 12, 6);
  finish(c, '#facc15', 2.5);
  c.fillStyle = 'rgba(255,255,255,0.4)';
  c.fillRect(8, 18, 148, 3);
  for (const sx of [10, 154]) circle(c, sx, 22, 2, '#a16207', 0);
}

function seesawBase(c: C): void {
  poly(c, [4, 34, 22, 4, 40, 34], '#a855f7', 2.5);
  circle(c, 22, 8, 5, '#e9d5ff', 2);
  rrect(c, 0, 30, 44, 6, 2, '#6b21a8', 2);
}

// ---------------------------------------------------------------- entry point

/** Registers the shipwreck tiles and the seesaw. (Backgrounds are drawn on demand: see BACKDROP_ART.) */
export function generateSceneArt(scene: Phaser.Scene): void {
  tex(scene, 'tilesship', 160, 32, tilesShip);
  tex(scene, 'seesaw-plank', 164, 30, seesawPlank);
  tex(scene, 'seesaw-base', 44, 36, seesawBase);
}

/**
 * Every background texture: [width, height, draw]. They are big (a near layer is up to 2880x540), so
 * backdrop.ts draws only the ones the current world needs and frees the rest.
 */
export const BACKDROP_ART: Record<string, [number, number, (c: C) => void]> = {
  clouds: [WIDE, 260, cloudsLayer],
  sky1: [960, 540, (c) => gradientSky(c, '#38bdf8', '#e0f2fe')],
  far1: [960, 540, cityFar],
  mid1: [WIDE, 540, cityMid],
  near1: [WIDE, 540, cityNear],
  sky2: [960, 540, (c) => gradientSky(c, '#7dd3fc', '#fef9c3')],
  far2: [960, 540, playgroundFar],
  mid2: [WIDE, 540, playgroundMid],
  near2: [2880, 540, playgroundNear],
  sky3: [960, 540, underwaterSky],
  far3: [960, 540, underwaterFar],
  mid3: [WIDE, 540, reefMid],
  near3: [WIDE, 540, reefNear],
  sky4: [960, 540, (c) => gradientSky(c, '#fb923c', '#fef3c7')],
  far4: [960, 540, desertFar],
  mid4: [WIDE, 540, desertMid],
  near4: [WIDE, 540, desertNear],
  skytomb: [960, 540, tombSky],
  fartomb: [960, 540, tombFar],
  midtomb: [WIDE, 540, tombMid],
  neartomb: [WIDE, 540, tombNear],
  skyship: [960, 540, shipSky],
  farship: [960, 540, shipFar],
  midship: [WIDE, 540, shipMid],
  nearship: [WIDE, 540, shipNear],
};
