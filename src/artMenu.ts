import Phaser from 'phaser';
import { HERO_KINDS, type HeroKind } from './heroes';
import { type C, OUT, tex, baseScale, circle, ellipse, rrect, poly, line, goldLink, finish } from './draw';
import { drawHero, drawTurkey, drawBigCroc, type Pose } from './art';

/*
 * Menu art: high-resolution copies of the heroes and bosses for the title, map, ending and level-complete
 * screens (where they are shown 1x to 3x bigger than in a level), and the Crocodile saying sorry at the end.
 * These are made the first time a menu needs them, not at boot.
 */

/** Heroes are drawn at 3x and bosses at 2x for the menus. */
const HERO_HI = 3;
const BOSS_HI = 2;

export type MenuPose = 'idle' | 'cheer';

/**
 * The drawHero pose for each menu pose. The idle and cheer poses (and their `${kind}-idle` and
 * `${kind}-cheer` textures) come from the heroes art pass; until those textures exist, the plain run frame
 * is drawn instead. This is the one place to change if those pose names ever differ.
 */
function heroPose(scene: Phaser.Scene, kind: HeroKind, pose: MenuPose): Pose {
  return scene.textures.exists(`${kind}-${pose}`) ? (pose as string as Pose) : 'run';
}

/** Texture key of a hero's menu sprite. */
export function heroKey(kind: HeroKind, pose: MenuPose, scuba = false): string {
  return `hi-${kind}${scuba ? '-scuba' : ''}-${pose}`;
}

/** Makes the menu textures (no-op after the first call). */
export function ensureMenuArt(scene: Phaser.Scene): void {
  for (const kind of HERO_KINDS) {
    for (const pose of ['idle', 'cheer'] as const) {
      const p = heroPose(scene, kind, pose);
      tex(scene, heroKey(kind, pose), 48, 48, (c) => drawHero(c, kind, 0, false, p), HERO_HI);
      tex(scene, heroKey(kind, pose, true), 48, 48, (c) => drawHero(c, kind, 0, true, p), HERO_HI);
    }
  }
  tex(scene, 'hi-turkey', 128, 128, (c) => drawTurkey(c, false), BOSS_HI);
  tex(scene, 'hi-bigcroc', 200, 110, (c) => drawBigCroc(c, 'normal'), BOSS_HI);
  tex(scene, 'bigcroc-sorry', 200, 110, drawCrocSorry);
  tex(scene, 'hi-bigcroc-sorry', 200, 110, drawCrocSorry, BOSS_HI);
}

/** Adds an image of a menu texture shown at `scale` times its logical size. */
export function addMenuImage(scene: Phaser.Scene, x: number, y: number, key: string, scale: number): Phaser.GameObjects.Image {
  return scene.add.image(x, y, key).setScale(scale * baseScale(scene, key));
}

/**
 * The Crocodile at the party: no crown, no sunglasses, blushing and a little sheepish, holding out
 * one of the golden chains he took. Same size and facing as 'bigcroc'.
 */
function drawCrocSorry(c: C): void {
  const G = '#16a34a';
  const D = '#166534';
  poly(c, [4, 74, 62, 52, 62, 94], G);
  rrect(c, 58, 84, 18, 22, 6, D);
  rrect(c, 112, 84, 18, 22, 6, D);
  for (let x = 50; x <= 120; x += 14) poly(c, [x, 46, x + 7, 32, x + 14, 46], D, 2);
  ellipse(c, 92, 70, 52, 30, G);
  ellipse(c, 98, 84, 38, 10, '#86efac', 0);
  // Darker underside, like the heroes' armor.
  c.save();
  c.beginPath();
  c.ellipse(92, 70, 50, 28, 0, 0, Math.PI * 2);
  c.clip();
  c.fillStyle = 'rgba(15,23,42,0.18)';
  c.fillRect(40, 86, 110, 20);
  c.restore();

  // Head, mouth shut, with a small sheepish smile.
  rrect(c, 132, 58, 60, 14, 7, G);
  rrect(c, 130, 34, 64, 26, 12, G);
  c.fillStyle = '#ffffff';
  for (let x = 146; x < 186; x += 10) {
    c.beginPath();
    c.moveTo(x, 60);
    c.lineTo(x + 3, 65);
    c.lineTo(x + 6, 60);
    c.fill();
  }
  c.beginPath();
  c.moveTo(166, 66);
  c.quadraticCurveTo(174, 71, 182, 65);
  c.strokeStyle = OUT;
  c.lineWidth = 2;
  c.stroke();
  circle(c, 186, 40, 2, OUT, 0);
  circle(c, 180, 40, 2, OUT, 0);
  // Big, sorry eyes looking up, with worried brows.
  circle(c, 148, 40, 6.5, '#ffffff', 2);
  circle(c, 163, 40, 6.5, '#ffffff', 2);
  circle(c, 149, 38, 3.2, OUT, 0);
  circle(c, 164, 38, 3.2, OUT, 0);
  circle(c, 150, 36.8, 1.2, '#ffffff', 0);
  circle(c, 165, 36.8, 1.2, '#ffffff', 0);
  line(c, 141, 31, 152, 28, OUT, 2.5);
  line(c, 159, 28, 170, 31, OUT, 2.5);
  // Blushing cheeks and a sweat drop.
  c.fillStyle = 'rgba(244,114,182,0.65)';
  for (const [x, y] of [[141, 51], [172, 50]]) {
    c.beginPath();
    c.ellipse(x, y, 6, 3.5, 0, 0, Math.PI * 2);
    c.fill();
  }
  c.beginPath();
  c.moveTo(128, 26);
  c.quadraticCurveTo(133, 33, 128, 35);
  c.quadraticCurveTo(123, 33, 128, 26);
  finish(c, '#7dd3fc', 1.5);

  // An arm reaching forward, holding out a golden chain.
  poly(c, [116, 66, 126, 60, 170, 82, 165, 92], G, 2.5);
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const x = 166 + t * 28;
    const y = 90 + Math.sin(t * Math.PI) * 13;
    goldLink(c, x, y, i % 2 ? Math.PI / 2 : 0, 1.1);
  }
  circle(c, 180, 104, 4, '#facc15', 1.5);
  circle(c, 168, 88, 7, G, 2.5);
  line(c, 163, 86, 167, 91, D, 1.5);
}
