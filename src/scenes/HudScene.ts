import Phaser from 'phaser';
import { GAME_W, textStyle } from '../constants';
import { HERO_KINDS, type HeroKind } from '../heroes';
import { touch } from '../controls';
import type { LevelScene } from './LevelScene';

type TouchKey = 'left' | 'right' | 'jump' | 'power';

export class HudScene extends Phaser.Scene {
  private hearts: Phaser.GameObjects.Image[] = [];
  private chainText!: Phaser.GameObjects.Text;
  private icons: { kind: HeroKind; ring: Phaser.GameObjects.Arc; img: Phaser.GameObjects.Image }[] = [];
  private bars!: Phaser.GameObjects.Graphics;
  private bossName!: Phaser.GameObjects.Text;
  private touchUi!: Phaser.GameObjects.Container;
  private powerIcon!: Phaser.GameObjects.Image;

  constructor() {
    super('Hud');
  }

  create(): void {
    this.hearts = [];
    this.icons = [];
    const lvl = this.scene.get('Level') as LevelScene;
    for (let i = 0; i < lvl.diff.maxHearts; i++) this.hearts.push(this.add.image(28 + i * 32, 30, 'heart'));
    this.add.image(140, 30, 'chain');
    this.chainText = this.add.text(160, 30, '0', textStyle(26)).setOrigin(0, 0.5);

    HERO_KINDS.forEach((kind, i) => {
      const x = GAME_W / 2 - 64 + i * 64;
      const ring = this.add.circle(x, 34, 26, 0x0f172a, 0.55).setStrokeStyle(3, 0xffffff, 0.7);
      const img = this.add.image(x, 34, `${kind}-0`).setScale(0.95);
      this.add.text(x + 20, 52, `${i + 1}`, textStyle(14)).setOrigin(0.5);
      ring.setInteractive({ useHandCursor: true }).on('pointerdown', () => (touch.switchTo = kind));
      this.icons.push({ kind, ring, img });
    });

    this.bars = this.add.graphics();
    this.bossName = this.add.text(GAME_W / 2, 92, '', textStyle(20)).setOrigin(0.5).setVisible(false);

    const pause = this.add.circle(GAME_W - 36, 34, 24, 0x0f172a, 0.55).setStrokeStyle(3, 0xffffff, 0.7);
    this.add.text(GAME_W - 36, 34, 'II', textStyle(22)).setOrigin(0.5);
    pause.setInteractive({ useHandCursor: true }).on('pointerdown', () => (touch.pause = true));

    this.createTouchControls();
  }

  private createTouchControls(): void {
    this.touchUi = this.add.container(0, 0).setVisible(false);
    const button = (x: number, y: number, r: number, key: TouchKey, label?: string) => {
      const c = this.add.circle(x, y, r, 0xffffff, 0.22).setStrokeStyle(4, 0xffffff, 0.6);
      c.setInteractive();
      c.on('pointerdown', () => (touch[key] = true));
      // Sliding a finger onto a button without lifting it should press that button too.
      c.on('pointerover', (p: Phaser.Input.Pointer) => {
        if (p.isDown) touch[key] = true;
      });
      c.on('pointerup', () => (touch[key] = false));
      c.on('pointerout', () => (touch[key] = false));
      this.touchUi.add(c);
      if (label) this.touchUi.add(this.add.text(x, y, label, textStyle(r > 48 ? 26 : 22)).setOrigin(0.5));
      return c;
    };
    button(80, 462, 50, 'left');
    button(196, 462, 50, 'right');
    const arrow = this.add.graphics();
    arrow.fillStyle(0xffffff, 0.9);
    arrow.fillTriangle(62, 462, 94, 442, 94, 482);
    arrow.fillTriangle(214, 462, 182, 442, 182, 482);
    this.touchUi.add(arrow);
    button(876, 446, 56, 'jump', 'JUMP');
    button(758, 474, 44, 'power');
    this.powerIcon = this.add.image(758, 474, 'acorn-0').setScale(1.1);
    this.touchUi.add(this.powerIcon);

    this.input.addPointer(3);
    if (this.sys.game.device.input.touch) this.touchUi.setVisible(true);
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (p.wasTouch) this.touchUi.setVisible(true);
    });
  }

  update(): void {
    const lvl = this.scene.get('Level') as LevelScene;
    const p = lvl.player;
    if (!p || !p.active) return;

    this.hearts.forEach((h, i) => h.setTexture(i < p.hearts ? 'heart' : 'heart-empty'));
    this.chainText.setText(`${lvl.chainsGot} / ${lvl.chainsTotal}`);
    for (const { kind, ring, img } of this.icons) {
      const on = kind === p.kind;
      ring.setStrokeStyle(on ? 5 : 3, on ? 0xfacc15 : 0xffffff, on ? 1 : 0.6);
      ring.setScale(on ? 1.15 : 1);
      img.setScale(on ? 1.05 : 0.85).setAlpha(on ? 1 : 0.7);
    }
    this.powerIcon.setTexture(`${p.kind}-0`).setAlpha(p.sneaking ? 0.5 : 1);

    const g = this.bars;
    g.clear();
    if (p.kind === 'acorn' && !p.underwater) {
      const x = GAME_W / 2 - 90;
      g.fillStyle(0x0f172a, 0.6).fillRoundedRect(x, 66, 180, 10, 5);
      g.fillStyle(p.fuel > 25 ? 0xf97316 : 0xef4444, 1).fillRoundedRect(x, 66, Math.max(6, 1.8 * p.fuel), 10, 5);
    }
    const boss = lvl.boss;
    if (boss && !boss.dead) {
      this.bossName.setVisible(true).setText(boss.bossName);
      const w = 320;
      const x = GAME_W / 2 - w / 2;
      g.fillStyle(0x0f172a, 0.7).fillRoundedRect(x - 4, 104, w + 8, 22, 10);
      g.fillStyle(boss.vulnerable ? 0xfacc15 : 0xef4444, 1).fillRoundedRect(x, 108, (w * boss.hp) / boss.maxHp, 14, 7);
    } else {
      this.bossName.setVisible(false);
    }
  }
}
