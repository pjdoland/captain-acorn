import Phaser from 'phaser';
import { duckMusic } from '../music';
import { GAME_W, GAME_H, textStyle } from '../constants';
import { makeButton } from '../ui';
import { isMuted, toggleMute } from '../audio';
import { irisClose } from './WipeScene';

export class PauseScene extends Phaser.Scene {
  constructor() {
    super('Pause');
  }

  private leaving = false;

  create(): void {
    this.leaving = false;
    duckMusic(true);
    this.add.rectangle(0, 0, GAME_W, GAME_H, 0x0f172a, 0.6).setOrigin(0).setInteractive();
    this.add.text(GAME_W / 2, 120, 'Paused', textStyle(64, '#fde047')).setOrigin(0.5);
    makeButton(this, GAME_W / 2, 240, 'Keep Playing', () => this.resume(), 0x22c55e, 320, 1, 'icon-play');
    makeButton(this, GAME_W / 2, 330, 'World Map', () => this.toMap(), 0x3b82f6, 320, 1, 'icon-map');
    const sound = makeButton(this, GAME_W / 2, 420, this.soundLabel(), () => {
      toggleMute();
      (sound.list[1] as Phaser.GameObjects.Text).setText(this.soundLabel());
      (sound.list[2] as Phaser.GameObjects.Image).setTexture(isMuted() ? 'icon-sound-off' : 'icon-sound-on');
    }, 0xa855f7, 320, 1, isMuted() ? 'icon-sound-off' : 'icon-sound-on');

    const kb = this.input.keyboard!;
    kb.once('keydown-ESC', () => this.resume());
    kb.once('keydown-P', () => this.resume());
    kb.once('keydown-SPACE', () => this.resume());
  }

  private soundLabel(): string {
    return isMuted() ? 'Sound: Off' : 'Sound: On';
  }

  private resume(): void {
    if (this.leaving) return;
    duckMusic(false);
    this.scene.resume('Level');
    this.scene.stop();
  }

  private toMap(): void {
    if (this.leaving) return;
    // The iris closes over the paused level, then the map opens.
    const closed = irisClose(this, { x: GAME_W / 2, y: 330 }, () => {
      duckMusic(false);
      this.scene.stop('Level');
      this.scene.start('Map');
    });
    if (closed) {
      this.leaving = true;
      this.input.enabled = false;
    }
  }
}
