import Phaser from 'phaser';
import { addBackdrop, scrollBackdrop } from '../backdrop';
import { playMusic, duckMusic } from '../music';
import { GAME_W, GAME_H, textStyle } from '../constants';
import { sfx } from '../audio';
import { totalChains } from '../save';

export class EndingScene extends Phaser.Scene {
  constructor() {
    super('Ending');
  }

  create(): void {
    // The playground, scrolled to the school.
    scrollBackdrop(addBackdrop(this, 'w2'), 1500, 0);
    this.add.rectangle(0, 440, GAME_W, 100, 0x4ade80).setOrigin(0);

    this.add.particles(0, 0, 'chain', {
      x: { min: 0, max: GAME_W },
      y: -20,
      speedY: { min: 90, max: 190 },
      speedX: { min: -30, max: 30 },
      rotate: { min: 0, max: 360 },
      lifespan: 5000,
      frequency: 110,
    });

    this.add.text(GAME_W / 2, 90, 'HOORAY!', textStyle(86, '#facc15')).setOrigin(0.5);
    this.add.text(GAME_W / 2, 170, 'The golden chains are back!', textStyle(36)).setOrigin(0.5);
    this.add.text(GAME_W / 2, 220, `You found ${totalChains()} chains`, textStyle(28, '#fde68a')).setOrigin(0.5);

    const heroes = ['dog-0', 'acorn-0', 'cat-0'];
    heroes.forEach((key, i) => {
      const s = this.add.image(340 + i * 140, 400, key).setScale(i === 1 ? 2.8 : 2.2);
      this.tweens.add({ targets: s, y: 340, duration: 300, yoyo: true, repeat: -1, delay: i * 120, ease: 'Quad.easeOut' });
      this.tweens.add({ targets: s, angle: 360, duration: 900, repeat: -1, delay: i * 300, repeatDelay: 1200 });
    });

    const prompt = this.add.text(GAME_W / 2, GAME_H - 30, 'Press SPACE or tap', textStyle(24)).setOrigin(0.5);
    this.tweens.add({ targets: prompt, alpha: 0.3, duration: 600, yoyo: true, repeat: -1 });
    sfx.bigWin();
    // The boss song keeps going, quietly, until the ending tune takes over.
    duckMusic(true);
    this.time.delayedCall(1400, () => playMusic('ending'));

    this.time.delayedCall(1500, () => {
      const go = () => this.scene.start('Map');
      this.input.keyboard!.once('keydown-SPACE', go);
      this.input.once('pointerdown', go);
    });
  }
}
