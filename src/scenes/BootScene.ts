import Phaser from 'phaser';
import { generateArt, createAnims } from '../art';
import { LEVELS } from '../levels';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    generateArt(this);
    createAnims(this);
    const params = new URLSearchParams(window.location.search);
    // ?level=N (0-based) jumps straight to a level; anything else falls back to the title screen.
    const raw = params.get('level');
    const index = raw !== null && /^\d+$/.test(raw.trim()) ? Number(raw) : NaN;
    if (Number.isInteger(index) && index >= 0 && index < LEVELS.length) this.scene.start('Level', { index });
    else this.scene.start('Title');
  }
}
