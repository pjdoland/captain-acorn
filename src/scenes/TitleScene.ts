import Phaser from 'phaser';
import { playMusic } from '../music';
import { GAME_W, GAME_H, textStyle } from '../constants';
import { sfx, unlockAudio } from '../audio';

export class TitleScene extends Phaser.Scene {
  private far!: Phaser.GameObjects.TileSprite;
  private near!: Phaser.GameObjects.TileSprite;
  private leaving = false;

  constructor() {
    super('Title');
  }

  create(): void {
    this.leaving = false;
    this.add.image(0, 0, 'sky1').setOrigin(0);
    this.far = this.add.tileSprite(0, 0, GAME_W, GAME_H, 'far1').setOrigin(0);
    this.near = this.add.tileSprite(0, 0, GAME_W, GAME_H, 'near1').setOrigin(0);
    this.add.rectangle(0, 440, GAME_W, 100, 0x334155).setOrigin(0);
    this.add.rectangle(0, 440, GAME_W, 8, 0xe2e8f0).setOrigin(0);

    const title = this.add.text(GAME_W / 2, 110, 'CAPTAIN ACORN', textStyle(84, '#facc15')).setOrigin(0.5);
    this.tweens.add({ targets: title, scale: 1.05, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.add.text(GAME_W / 2, 185, 'and the Robot Animal Squad', textStyle(32)).setOrigin(0.5);

    const heroes: [string, number][] = [
      ['dog-0', 220],
      ['acorn-0', 320],
      ['cat-0', 420],
    ];
    heroes.forEach(([key, x], i) => {
      const s = this.add.image(x, 400, key).setScale(i === 1 ? 2.6 : 2);
      this.tweens.add({ targets: s, y: 370, duration: 380, yoyo: true, repeat: -1, delay: i * 140, ease: 'Quad.easeOut' });
    });
    this.add.image(660, 380, 'turkey').setFlipX(true).setScale(0.9);
    const croc = this.add.image(820, 400, 'bigcroc').setFlipX(true).setScale(0.8);
    this.tweens.add({ targets: croc, angle: 3, duration: 600, yoyo: true, repeat: -1 });

    const prompt = this.add.text(GAME_W / 2, 270, 'Press SPACE or Tap to Play!', textStyle(34, '#ffffff')).setOrigin(0.5);
    this.tweens.add({ targets: prompt, alpha: 0.3, duration: 650, yoyo: true, repeat: -1 });

    const go = () => {
      if (this.leaving) return;
      this.leaving = true;
      unlockAudio();
      sfx.chitter();
      this.cameras.main.fadeOut(300);
      this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Map'));
    };
    this.input.keyboard!.on('keydown-SPACE', go);
    this.input.keyboard!.on('keydown-ENTER', go);
    this.input.on('pointerdown', go);
    this.cameras.main.fadeIn(300);
    playMusic('title');
  }

  update(_t: number, delta: number): void {
    this.far.tilePositionX += delta * 0.01;
    this.near.tilePositionX += delta * 0.04;
  }
}
