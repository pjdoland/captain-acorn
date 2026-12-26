import Phaser from 'phaser';

import { playMusic } from '../music';
import { makeButton } from '../ui';
import { DIFFICULTIES, DIFFICULTY, getDifficulty, setDifficulty } from '../difficulty';
import { GAME_W, GAME_H, textStyle } from '../constants';
import { LEVELS, WORLD_NAMES, chainCount, type WorldId, type BossKind } from '../levels';
import { loadSave, writeSave, totalChains } from '../save';
import { sfx, toggleMute, unlockAudio } from '../audio';

const NODE_X = [300, 450, 600, 790];
const ROW_Y: Record<WorldId, number> = { 1: 118, 2: 213, 3: 308, 4: 403 };
const NODE_R = 28;
const BOSS_R = 36;
const BOSS_ICON: Record<BossKind, { key: string; scale: number; flip: boolean }> = {
  turkey: { key: 'turkey', scale: 0.42, flip: false },
  croc: { key: 'bigcroc', scale: 0.32, flip: true },
  shark: { key: 'shark', scale: 0.32, flip: true },
  sphinx: { key: 'sphinx', scale: 0.36, flip: true },
};

export class MapScene extends Phaser.Scene {
  private sel = 0;
  private unlocked = 0;
  private nodes: { x: number; y: number }[] = [];
  private marker!: Phaser.GameObjects.Image;
  private info!: Phaser.GameObjects.Text;
  private leaving = false;
  private diffButton?: Phaser.GameObjects.Container;

  constructor() {
    super('Map');
  }

  init(data: { select?: number }): void {
    const s = loadSave();
    this.unlocked = Math.min(s.unlocked, LEVELS.length - 1);
    this.sel = Phaser.Math.Clamp(data?.select ?? s.lastPlayed, 0, this.unlocked);
    this.leaving = false;
  }

  create(): void {
    this.add.image(0, 0, 'sky2').setOrigin(0);
    this.add.image(0, 0, 'clouds').setOrigin(0);
    this.add.image(0, 0, 'far2').setOrigin(0).setAlpha(0.8);
    this.add.text(GAME_W / 2, 36, 'Pick a Level!', textStyle(40, '#facc15')).setOrigin(0.5);
    this.add.image(GAME_W - 150, 36, 'chain').setScale(1.3);
    this.add.text(GAME_W - 124, 36, `${totalChains()}`, textStyle(30)).setOrigin(0, 0.5);

    const s = loadSave();
    this.nodes = LEVELS.map((l, i) => ({ x: NODE_X[i % 4], y: ROW_Y[l.world] }));

    // Paths connect the levels within each world (no lines between rows).
    const path = this.add.graphics();
    const links = this.nodes.slice(0, -1).map((a, i) => ({ a, b: this.nodes[i + 1], i })).filter(({ a, b }) => a.y === b.y);
    path.lineStyle(14, 0x1e293b, 0.5);
    for (const { a, b } of links) path.lineBetween(a.x, a.y, b.x, b.y);
    path.lineStyle(8, 0xffffff, 0.9);
    for (const { a, b, i } of links) if (i < this.unlocked) path.lineBetween(a.x, a.y, b.x, b.y);

    for (const w of [1, 2, 3, 4] as const) {
      this.add.text(24, ROW_Y[w] - 12, `World ${w}`, textStyle(24, '#fde047')).setOrigin(0, 0.5);
      this.add.text(24, ROW_Y[w] + 14, WORLD_NAMES[w], { ...textStyle(16), align: 'left' }).setOrigin(0, 0.5);
    }

    LEVELS.forEach((l, i) => {
      const { x, y } = this.nodes[i];
      const open = i <= this.unlocked;
      const r = l.boss ? BOSS_R : NODE_R;
      const color = !open ? 0x64748b : l.boss ? 0xef4444 : 0xfacc15;
      const node = this.add.circle(x, y, r, color).setStrokeStyle(4, 0x1e293b);
      if (!open) this.add.image(x, y, 'lock').setScale(0.85);
      else if (l.boss) {
        const icon = BOSS_ICON[l.boss];
        this.add.image(x, y, icon.key).setScale(icon.scale).setFlipX(icon.flip);
      } else this.add.text(x, y, l.id.split('-')[1], textStyle(30)).setOrigin(0.5);
      if (open) {
        const best = s.best[l.id];
        const label = best === undefined ? `${chainCount(l)}` : `${best}/${chainCount(l)}`;
        this.add.image(x + r + 12, y + r - 6, 'chain').setScale(0.6);
        this.add.text(x + r + 24, y + r - 6, label, textStyle(15)).setOrigin(0, 0.5);
      }
      node.setInteractive({ useHandCursor: open });
      node.on('pointerdown', () => {
        if (!open) return;
        if (this.sel === i) this.play();
        else this.select(i, true);
      });
    });

    this.marker = this.add.image(0, 0, 'acorn-0').setScale(1.1);
    this.info = this.add.text(GAME_W / 2, GAME_H - 26, '', textStyle(26)).setOrigin(0.5);
    this.select(this.sel, false);

    const kb = this.input.keyboard!;
    kb.on('keydown-LEFT', () => this.select(this.sel - 1, true));
    kb.on('keydown-RIGHT', () => this.select(this.sel + 1, true));
    kb.on('keydown-A', () => this.select(this.sel - 1, true));
    kb.on('keydown-D', () => this.select(this.sel + 1, true));
    kb.on('keydown-UP', () => this.select(this.sel - 4, true));
    kb.on('keydown-DOWN', () => this.select(this.sel + 4, true));
    kb.on('keydown-SPACE', () => this.play());
    kb.on('keydown-ENTER', () => this.play());
    kb.on('keydown-M', () => toggleMute());
    kb.on('keydown-ESC', () => this.scene.start('Title'));
    // Grown-up shortcut: unlock every level.
    kb.on('keydown-U', () => {
      const save = loadSave();
      save.unlocked = LEVELS.length - 1;
      writeSave(save);
      this.scene.restart({ select: this.sel });
    });
    this.drawDifficulty();
    kb.on('keydown-TAB', (e: KeyboardEvent) => {
      e.preventDefault();
      this.cycleDifficulty();
    });
    this.cameras.main.fadeIn(250);
    playMusic('map');
  }

  /** Difficulty button (top left): tap it or press Tab to cycle Easy, Medium, Hard. */
  private drawDifficulty(): void {
    this.diffButton?.destroy();
    const d = DIFFICULTY[getDifficulty()];
    this.diffButton = makeButton(this, 96, 34, d.label, () => this.cycleDifficulty(), d.color, 150, 0.72);
  }

  private cycleDifficulty(): void {
    const next = DIFFICULTIES[(DIFFICULTIES.indexOf(getDifficulty()) + 1) % DIFFICULTIES.length];
    setDifficulty(next);
    this.drawDifficulty();
  }

  private select(i: number, withSound: boolean): void {
    const n = Phaser.Math.Clamp(i, 0, this.unlocked);
    if (withSound && n === this.sel && i !== this.sel) return;
    this.sel = n;
    if (withSound) sfx.select();
    const { x, y } = this.nodes[n];
    const r = LEVELS[n].boss ? BOSS_R : NODE_R;
    this.tweens.killTweensOf(this.marker);
    this.tweens.add({ targets: this.marker, x, y: y - r - 14, duration: withSound ? 180 : 0 });
    this.tweens.add({ targets: this.marker, scaleY: 1.15, duration: 300, yoyo: true, repeat: -1 });
    this.marker.setScale(1);
    this.info.setText(`${LEVELS[n].id}  ${LEVELS[n].name}`);
  }

  private play(): void {
    if (this.leaving) return;
    this.leaving = true;
    unlockAudio();
    sfx.chitter();
    this.cameras.main.fadeOut(250);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Level', { index: this.sel }));
  }
}
