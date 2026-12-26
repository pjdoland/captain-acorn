import Phaser from 'phaser';
import { unlockAudio, audioOut } from './audio';
import { currentMusicId } from './music';
import { GAME_W, GAME_H } from './constants';
import { touch } from './controls';
import { BootScene } from './scenes/BootScene';
import { TitleScene } from './scenes/TitleScene';
import { MapScene } from './scenes/MapScene';
import { LevelScene } from './scenes/LevelScene';
import { HudScene } from './scenes/HudScene';
import { PauseScene } from './scenes/PauseScene';
import { EndingScene } from './scenes/EndingScene';
import { WipeScene } from './scenes/WipeScene';

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME_W,
  height: GAME_H,
  backgroundColor: '#7dd3fc',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  physics: { default: 'arcade', arcade: { gravity: { x: 0, y: 1300 }, debug: false } },
  input: { activePointers: 4 },
  scene: [BootScene, TitleScene, MapScene, LevelScene, HudScene, PauseScene, EndingScene, WipeScene],
};

let started = false;
const start = () => {
  if (started) return;
  started = true;
  const game = new Phaser.Game(config);
  // Handy for debugging from the browser console.
  Object.assign(window as object, { game, touch, audioOut, currentMusicId });
};

// Browsers only allow sound after a tap or key press. On touch screens a tap only counts when the
// finger lifts (pointerup/touchend/click), not on pointerdown, so listen for all of them.
const unlock = () => unlockAudio();
for (const type of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) {
  window.addEventListener(type, unlock, { passive: true });
}

// Wait briefly for the web font so text renders in Fredoka, but never block on it.
const fontReady = document.fonts ? document.fonts.load('700 32px Fredoka') : Promise.resolve();
Promise.race([fontReady, new Promise((r) => setTimeout(r, 1500))]).then(start, start);
