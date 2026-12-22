import Phaser from 'phaser';
import { textStyle } from './constants';
import { sfx } from './audio';

/** A big, friendly rounded button. */
export function makeButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  label: string,
  onClick: () => void,
  color = 0x22c55e,
  width = 300,
): Phaser.GameObjects.Container {
  const g = scene.add.graphics();
  g.fillStyle(0x1e293b, 1).fillRoundedRect(-width / 2 - 4, -36, width + 8, 76, 22);
  g.fillStyle(color, 1).fillRoundedRect(-width / 2, -32, width, 64, 18);
  g.fillStyle(0xffffff, 0.25).fillRoundedRect(-width / 2 + 10, -26, width - 20, 18, 9);
  const t = scene.add.text(0, 0, label, textStyle(32)).setOrigin(0.5);
  const c = scene.add.container(x, y, [g, t]);
  c.setSize(width, 64);
  c.setInteractive({ useHandCursor: true });
  c.on('pointerover', () => c.setScale(1.06));
  c.on('pointerout', () => c.setScale(1));
  c.on('pointerdown', () => {
    sfx.select();
    onClick();
  });
  return c;
}
