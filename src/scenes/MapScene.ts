import Phaser from 'phaser';
import { GAME_W, GAME_H, textStyle } from '../constants';
import { LEVELS, WORLD_NAMES, chainCount } from '../levels';
import { loadSave, writeSave, totalChains } from '../save';
import { sfx, toggleMute, unlockAudio } from '../audio';

const NODE_X = [310, 470, 630, 830];
const ROW_Y: Record<1 | 2, number> = { 1: 190, 2: 385 };

export class MapScene extends Phaser.Scene {
  private sel = 0;
  private unlocked = 0;
  private nodes: { x: number; y: number }[] = [];
  private marker!: Phaser.GameObjects.Image;
  private info!: Phaser.GameObjects.Text;
  private leaving = false;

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
    this.add.image(0, 0, 'far2').setOrigin(0).setAlpha(0.8);
    this.add.text(GAME_W / 2, 44, 'Pick a Level!', textStyle(48, '#facc15')).setOrigin(0.5);
    this.add.image(GAME_W - 150, 44, 'chain').setScale(1.4);
    this.add.text(GAME_W - 124, 44, `${totalChains()}`, textStyle(32)).setOrigin(0, 0.5);

    const s = loadSave();
    this.nodes = LEVELS.map((l, i) => ({ x: NODE_X[i % 4], y: ROW_Y[l.world] }));

    const path = this.add.graphics();
    path.lineStyle(14, 0x1e293b, 0.5);
    for (let i = 0; i < this.nodes.length - 1; i++) {
      const a = this.nodes[i];
      const b = this.nodes[i + 1];
      path.lineBetween(a.x, a.y, b.x, b.y);
    }
    path.lineStyle(8, 0xffffff, 0.9);
    for (let i = 0; i < this.nodes.length - 1; i++) {
      const a = this.nodes[i];
      const b = this.nodes[i + 1];
      if (i < this.unlocked) path.lineBetween(a.x, a.y, b.x, b.y);
    }

    for (const w of [1, 2] as const) {
      this.add.text(30, ROW_Y[w] - 18, `World ${w}`, textStyle(30, '#fde047')).setOrigin(0, 0.5);
      this.add.text(30, ROW_Y[w] + 18, WORLD_NAMES[w].replace(' ', '\n'), { ...textStyle(20), align: 'left' }).setOrigin(0, 0);
    }

    LEVELS.forEach((l, i) => {
      const { x, y } = this.nodes[i];
      const open = i <= this.unlocked;
      const r = l.boss ? 46 : 36;
      const color = !open ? 0x64748b : l.boss ? 0xef4444 : 0xfacc15;
      const node = this.add.circle(x, y, r, color).setStrokeStyle(5, 0x1e293b);
      if (!open) this.add.image(x, y, 'lock');
      else if (l.boss === 'turkey') this.add.image(x, y - 4, 'turkey').setScale(0.55);
      else if (l.boss === 'croc') this.add.image(x, y, 'bigcroc').setScale(0.42).setFlipX(true);
      else this.add.text(x, y, l.id.split('-')[1], textStyle(36)).setOrigin(0.5);
      if (open) {
        const best = s.best[l.id];
        const label = best === undefined ? `${chainCount(l)}` : `${best}/${chainCount(l)}`;
        this.add.image(x - 22, y + r + 20, 'chain').setScale(0.8);
        this.add.text(x - 6, y + r + 20, label, textStyle(18)).setOrigin(0, 0.5);
      }
      node.setInteractive({ useHandCursor: open });
      node.on('pointerdown', () => {
        if (!open) return;
        if (this.sel === i) this.play();
        else this.select(i, true);
      });
    });

    this.marker = this.add.image(0, 0, 'acorn-0').setScale(1.4);
    this.tweens.add({ targets: this.marker, scaleY: 1.5, duration: 300, yoyo: true, repeat: -1 });
    this.info = this.add.text(GAME_W / 2, GAME_H - 38, '', textStyle(30)).setOrigin(0.5);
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
    this.cameras.main.fadeIn(250);
  }

  private select(i: number, withSound: boolean): void {
    const n = Phaser.Math.Clamp(i, 0, this.unlocked);
    if (withSound && n === this.sel && i !== this.sel) return;
    this.sel = n;
    if (withSound) sfx.select();
    const { x, y } = this.nodes[n];
    const r = LEVELS[n].boss ? 46 : 36;
    this.tweens.killTweensOf(this.marker);
    this.tweens.add({ targets: this.marker, x, y: y - r - 26, duration: withSound ? 180 : 0 });
    this.tweens.add({ targets: this.marker, scaleY: 1.5, duration: 300, yoyo: true, repeat: -1 });
    this.marker.setScale(1.4);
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
