import Phaser from 'phaser';
import { addBackdrop, scrollBackdrop, type LiveLayer } from '../backdrop';
import { playMusic } from '../music';
import { GAME_W, textStyle } from '../constants';
import { sfx, unlockAudio, audioOut, isMuted } from '../audio';
import { baseScale } from '../draw';
import { ensureLogo, ensureGroundStrip } from '../artUi';
import { ensureMenuArt, heroKey, addMenuImage } from '../artMenu';
import { irisClose, irisOpen } from './WipeScene';
import type { HeroKind } from '../heroes';

const GROUND_Y = 440;

export class TitleScene extends Phaser.Scene {
  private layers: LiveLayer[] = [];
  private pan = 0;
  private leaving = false;
  /** True while the browser blocked sound when the title opened and no tap has started it yet. */
  private soundLocked = false;
  /** When the audio context last started running (performance.now ms), or -1 if not yet. */
  private audibleSince = -1;

  constructor() {
    super('Title');
  }

  create(): void {
    this.leaving = false;
    ensureMenuArt(this);
    ensureLogo(this);
    this.layers = addBackdrop(this, 'w1');
    // A rooftop ledge from the city tiles.
    this.add.tileSprite(0, GROUND_Y, GAME_W, 100, ensureGroundStrip(this, 'tiles1')).setOrigin(0);

    const logoBase = baseScale(this, 'logo');
    const logo = this.add.image(GAME_W / 2, 118, 'logo').setScale(logoBase);
    this.tweens.add({ targets: logo, scale: logoBase * 1.04, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.add.text(GAME_W / 2, 226, 'by Evan M.', textStyle(30, '#fde68a')).setOrigin(0.5);

    const heroes: [HeroKind, number, number][] = [
      ['dog', 220, 2],
      ['acorn', 320, 2.6],
      ['cat', 420, 2],
    ];
    heroes.forEach(([kind, x, scale], i) => {
      const y = GROUND_Y - 22 * scale;
      const shadow = this.add.image(x, GROUND_Y + 2, 'shadow').setScale(scale * 0.9, scale * 0.8);
      const s = addMenuImage(this, x, y, heroKey(kind, 'idle'), scale);
      this.tweens.add({ targets: s, y: y - 30, duration: 380, yoyo: true, repeat: -1, delay: i * 140, ease: 'Quad.easeOut' });
      this.tweens.add({ targets: shadow, scaleX: scale * 0.6, alpha: 0.6, duration: 380, yoyo: true, repeat: -1, delay: i * 140, ease: 'Quad.easeOut' });
    });
    this.add.image(660, GROUND_Y + 2, 'shadow').setScale(2.4, 1.4);
    addMenuImage(this, 660, 380, 'hi-turkey', 0.9).setFlipX(true);
    this.add.image(820, GROUND_Y + 2, 'shadow').setScale(3.2, 1.4);
    const croc = addMenuImage(this, 820, 400, 'hi-bigcroc', 0.8).setFlipX(true);
    this.tweens.add({ targets: croc, angle: 3, duration: 600, yoyo: true, repeat: -1 });

    // A tapping hand says "tap to play" without words; the key name is a small extra label.
    const hand = this.add.image(GAME_W / 2, 280, 'tap-hand').setScale(1.3);
    this.tweens.add({ targets: hand, y: 268, scale: 1.15, duration: 450, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.add.text(GAME_W / 2 + 44, 294, 'SPACE', textStyle(18, '#e2e8f0')).setOrigin(0, 0.5);

    const ctx = audioOut()?.ctx;
    this.soundLocked = !!ctx && ctx.state !== 'running' && !isMuted();
    this.audibleSince = ctx?.state === 'running' ? 0 : -1;
    // Sound can also start without go() running (a tap during the opening iris, or in the letterbox),
    // so note when the context actually starts instead of trusting a flag frozen at create.
    const onState = () => {
      if (ctx?.state === 'running' && this.audibleSince < 0) this.audibleSince = performance.now();
    };
    ctx?.addEventListener('statechange', onState);
    this.events.once('shutdown', () => ctx?.removeEventListener('statechange', onState));
    const go = () => {
      if (this.leaving) return;
      unlockAudio();
      // Sound counts as already on only if it has been running for a moment. The tap that unlocks it
      // resumes the context asynchronously (and keys reach Phaser a frame later), so a just-started
      // context still belongs to this same first tap.
      const heard = this.audibleSince >= 0 && performance.now() - this.audibleSince > 200;
      if (this.soundLocked && !heard) {
        // Browsers keep sound off until the first tap or key press. Spend that first tap on starting
        // the title music (with a happy bounce), so the song is heard before the game begins.
        this.soundLocked = false;
        playMusic('title');
        sfx.chitter();
        this.tweens.add({ targets: logo, angle: { from: -3, to: 0 }, duration: 400, ease: 'Back.easeOut' });
        return;
      }
      this.soundLocked = false;
      // The iris closes on Captain Acorn.
      if (!irisClose(this, { x: 320, y: GROUND_Y - 57 }, () => this.scene.start('Map'))) return;
      this.leaving = true;
      sfx.chitter();
    };
    this.input.keyboard!.on('keydown-SPACE', go);
    this.input.keyboard!.on('keydown-ENTER', go);
    this.input.on('pointerdown', go);
    irisOpen(this, { x: 320, y: GROUND_Y - 57 });
    playMusic('title');
  }

  update(time: number, delta: number): void {
    // Slowly pan across the city skyline.
    this.pan += delta * 0.08;
    scrollBackdrop(this.layers, this.pan, time);
  }
}
