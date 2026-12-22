import Phaser from 'phaser';
import { generateArt, createAnims } from '../art';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    generateArt(this);
    createAnims(this);
    const params = new URLSearchParams(window.location.search);
    const level = params.get('level');
    if (level !== null) this.scene.start('Level', { index: Number(level) });
    else this.scene.start('Title');
  }
}
