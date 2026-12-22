import Phaser from 'phaser';

export const TILE = 32;
export const GAME_W = 960;
export const GAME_H = 540;
export const FONT = '"Fredoka", "Arial Rounded MT Bold", "Trebuchet MS", sans-serif';

export function textStyle(
  size: number,
  color = '#ffffff',
  stroke = '#1e293b',
): Phaser.Types.GameObjects.Text.TextStyle {
  return {
    fontFamily: FONT,
    fontSize: `${size}px`,
    color,
    stroke,
    strokeThickness: Math.max(4, Math.round(size / 6)),
    fontStyle: 'bold',
    align: 'center',
  };
}
