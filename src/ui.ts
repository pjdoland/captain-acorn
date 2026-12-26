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
  scale = 1,
  /** Optional icon texture shown to the left of the label, so the button reads without words. */
  icon?: string,
): Phaser.GameObjects.Container {
  const g = scene.add.graphics();
  // Dark outline, a darker lip along the bottom, the face, and a soft highlight on top (the UI kit look).
  const lip = Phaser.Display.Color.IntegerToColor(color).darken(22).color;
  g.fillStyle(0x1e293b, 1).fillRoundedRect(-width / 2 - 4, -36, width + 8, 82, 22);
  g.fillStyle(lip, 1).fillRoundedRect(-width / 2, -32, width, 74, 18);
  g.fillStyle(color, 1).fillRoundedRect(-width / 2, -32, width, 64, 18);
  g.fillStyle(0xffffff, 0.25).fillRoundedRect(-width / 2 + 10, -26, width - 20, 18, 9);
  const t = scene.add.text(icon ? 22 : 0, 0, label, textStyle(32)).setOrigin(0.5);
  const parts: Phaser.GameObjects.GameObject[] = [g, t];
  if (icon) parts.push(scene.add.image(-width / 2 + 40, 0, icon).setScale(1.2));
  const c = scene.add.container(x, y, parts);
  c.setSize(width, 64);
  c.setInteractive({ useHandCursor: true });
  c.setScale(scale);
  c.on('pointerover', () => c.setScale(scale * 1.06));
  c.on('pointerout', () => c.setScale(scale));
  c.on('pointerdown', () => {
    sfx.select();
    onClick();
  });
  return c;
}
