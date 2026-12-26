import Phaser from 'phaser';
import { addBackdrop, scrollBackdrop } from '../backdrop';
import { playMusic, duckMusic } from '../music';
import { GAME_W, GAME_H, textStyle } from '../constants';
import { sfx } from '../audio';
import { loadSave, totalChains } from '../save';
import { LEVELS, chainCount } from '../levels';
import { baseScale } from '../draw';
import { ensureGroundStrip } from '../artUi';
import { ensureMenuArt, heroKey, addMenuImage } from '../artMenu';
import type { HeroKind } from '../heroes';
import { irisClose, irisOpen } from './WipeScene';

const GROUND_Y = 440;

export class EndingScene extends Phaser.Scene {
  constructor() {
    super('Ending');
  }

  create(): void {
    ensureMenuArt(this);
    // The playground, scrolled to the school, with real grass to dance on.
    scrollBackdrop(addBackdrop(this, 'w2'), 1500, 0);
    this.add.tileSprite(0, GROUND_Y, GAME_W, 100, ensureGroundStrip(this, 'tiles2')).setOrigin(0);

    this.add.particles(0, 0, 'chain', {
      x: { min: 0, max: GAME_W },
      y: -20,
      speedY: { min: 90, max: 190 },
      speedX: { min: -30, max: 30 },
      rotate: { min: 0, max: 360 },
      lifespan: 5000,
      frequency: 110,
    });

    this.add.text(GAME_W / 2, 62, 'HOORAY!', textStyle(80, '#facc15')).setOrigin(0.5);
    this.add.text(GAME_W / 2, 128, 'The golden chains are back!', textStyle(32)).setOrigin(0.5);

    this.certificate();
    this.reformedVillains();

    const heroes: [HeroKind, number][] = [['dog', 2.2], ['acorn', 2.8], ['cat', 2.2]];
    heroes.forEach(([kind, scale], i) => {
      const x = 340 + i * 140;
      const y = GROUND_Y - 22 * scale;
      const shadow = this.add.image(x, GROUND_Y + 2, 'shadow').setScale(scale, scale * 0.8);
      const s = addMenuImage(this, x, y, heroKey(kind, 'cheer'), scale);
      this.tweens.add({ targets: s, y: y - 44, duration: 300, yoyo: true, repeat: -1, delay: i * 120, ease: 'Quad.easeOut' });
      this.tweens.add({ targets: shadow, scaleX: scale * 0.55, alpha: 0.5, duration: 300, yoyo: true, repeat: -1, delay: i * 120, ease: 'Quad.easeOut' });
      this.tweens.add({ targets: s, angle: 360, duration: 900, repeat: -1, delay: i * 300, repeatDelay: 1200 });
    });

    const hand = this.add.image(GAME_W / 2, GAME_H - 44, 'tap-hand');
    this.tweens.add({ targets: hand, y: GAME_H - 52, scale: 0.9, duration: 450, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    sfx.bigWin();
    // The boss song keeps going, quietly, until the ending tune takes over.
    duckMusic(true);
    this.time.delayedCall(1400, () => playMusic('ending'));
    irisOpen(this, { x: 480, y: 360 });

    this.time.delayedCall(1500, () => {
      let leaving = false;
      const go = () => {
        if (leaving) return;
        if (irisClose(this, { x: 480, y: 360 }, () => this.scene.start('Map'))) leaving = true;
      };
      this.input.keyboard!.on('keydown-SPACE', go);
      this.input.on('pointerdown', go);
    });
  }

  /** A framed certificate behind the dancing heroes: 'Hero Evan', with chain, crown and gem totals and a rosette. */
  private certificate(): void {
    const s = loadSave();
    const crowns = LEVELS.filter((l) => (s.best[l.id] ?? -1) >= chainCount(l)).length;
    const gems = Object.keys(s.secrets).length;
    const cx = GAME_W / 2;
    const cy = 282;
    const sheet = this.add.container(cx, cy);
    sheet.add(this.add.image(0, 0, 'certificate').setScale(baseScale(this, 'certificate')));
    sheet.add(this.add.text(0, -90, 'Hero Evan', textStyle(48, '#facc15')).setOrigin(0.5));
    const totals: [string, number, number][] = [['chain', totalChains(), 1.5], ['crown', crowns, 0.9], ['gem', gems, 1]];
    totals.forEach(([key, n, scale], i) => {
      const x = -150 + i * 130;
      sheet.add(this.add.image(x, -38, key).setScale(scale));
      sheet.add(this.add.text(x + 26, -38, `${n}`, textStyle(30)).setOrigin(0, 0.5));
    });
    const rosette = this.add.image(238, -84, 'rosette').setScale(baseScale(this, 'rosette') * 1.1);
    sheet.add(rosette);
    this.tweens.add({ targets: rosette, angle: { from: -6, to: 6 }, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    sheet.setScale(0.6).setAlpha(0);
    this.tweens.add({ targets: sheet, scale: 1, alpha: 1, duration: 450, delay: 200, ease: 'Back.easeOut' });
  }

  /** The villains, reformed: a sorry Crocodile handing back a chain, the Robot Turkey, and freed critters. */
  private reformedVillains(): void {
    const pick = (key: string, fallback: string) => (this.textures.exists(key) ? key : fallback);

    this.add.image(122, GROUND_Y + 2, 'shadow').setScale(2.2, 1.3);
    const turkey = addMenuImage(this, 122, GROUND_Y - 56, 'hi-turkey', 0.85);
    this.tweens.add({ targets: turkey, angle: { from: -4, to: 4 }, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    this.add.image(842, GROUND_Y + 2, 'shadow').setScale(3, 1.3);
    const croc = addMenuImage(this, 842, GROUND_Y - 45, 'hi-bigcroc-sorry', 0.85).setFlipX(true);
    this.tweens.add({ targets: croc, y: croc.y - 4, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    // Freed baby crocs hop on the grass; freed pigeons flutter above.
    const babyKey = pick('freed-croc', 'crocb-0');
    [[232, 0], [742, 260]].forEach(([x, delay]) => {
      const y = GROUND_Y - 18;
      const b = this.add.image(x, y, babyKey).setScale(1.3).setFlipX(x > GAME_W / 2);
      this.tweens.add({ targets: b, y: y - 34, duration: 280, yoyo: true, repeat: -1, delay, ease: 'Quad.easeOut' });
    });
    const pigeonKey = pick('freed-pigeon', 'pigeon-0');
    [[170, 190, 0], [800, 170, 400]].forEach(([x, y, delay]) => {
      const p = this.add.sprite(x, y, pigeonKey).setScale(1.3).setFlipX(x > GAME_W / 2);
      if (pigeonKey === 'pigeon-0' && this.anims.exists('pigeon-fly')) p.play('pigeon-fly');
      this.flutter(p, delay);
    });
  }

  private flutter(o: Phaser.GameObjects.Sprite, delay: number): void {
    this.tweens.add({ targets: o, y: o.y - 18, duration: 500, yoyo: true, repeat: -1, delay, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: o, x: o.x + (o.flipX ? -24 : 24), duration: 1300, yoyo: true, repeat: -1, delay, ease: 'Sine.easeInOut' });
  }
}
