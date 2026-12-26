import Phaser from 'phaser';

import { playMusic } from '../music';
import { makeButton } from '../ui';
import { DIFFICULTIES, DIFFICULTY, getDifficulty, setDifficulty } from '../difficulty';
import { GAME_W, GAME_H, textStyle } from '../constants';
import { LEVELS, WORLD_NAMES, chainCount, type WorldId, type BossKind } from '../levels';
import { loadSave, writeSave, totalChains, type SaveData } from '../save';
import { sfx, toggleMute, unlockAudio } from '../audio';
import { ensureBackdrop } from '../backdrop';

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
/** Holding Shift+U this long unlocks every level (a grown-up shortcut that a stray key press can't trigger). */
const UNLOCK_HOLD_MS = 2000;

export class MapScene extends Phaser.Scene {
  private sel = 0;
  private unlocked = 0;
  private nodes: { x: number; y: number }[] = [];
  private nodeParts: Phaser.GameObjects.GameObject[][] = [];
  private marker!: Phaser.GameObjects.Image;
  private info!: Phaser.GameObjects.Text;
  private leaving = false;
  private animating = false;
  private unlockedNew = false;
  private diffButton?: Phaser.GameObjects.Container;
  private unlockTimer?: Phaser.Time.TimerEvent;
  private unlockHint?: Phaser.GameObjects.Text;

  constructor() {
    super('Map');
  }

  init(data: { select?: number; unlockedNew?: boolean }): void {
    const s = loadSave();
    this.unlocked = Math.min(s.unlocked, LEVELS.length - 1);
    this.sel = Phaser.Math.Clamp(data?.select ?? s.lastPlayed, 0, this.unlocked);
    this.unlockedNew = !!data?.unlockedNew && this.sel > 0 && this.sel === this.unlocked;
    this.leaving = false;
    this.animating = false;
    this.nodeParts = [];
  }

  create(): void {
    ensureBackdrop(this, 'w2');
    this.add.image(0, 0, 'sky2').setOrigin(0);
    this.add.image(0, 0, 'clouds').setOrigin(0);
    this.add.image(0, 0, 'far2').setOrigin(0).setAlpha(0.8);
    this.add.text(GAME_W / 2, 36, 'Pick a Level!', textStyle(40, '#facc15')).setOrigin(0.5);
    this.add.image(GAME_W - 150, 36, 'chain').setScale(1.3);
    this.add.text(GAME_W - 124, 36, `${totalChains()}`, textStyle(30)).setOrigin(0, 0.5);

    const s = loadSave();
    this.nodes = LEVELS.map((l, i) => ({ x: NODE_X[i % 4], y: ROW_Y[l.world] }));
    // A level that was just unlocked starts out drawn locked, then opens with an animation.
    const shownUnlocked = this.unlockedNew ? this.sel - 1 : this.unlocked;

    const path = this.add.graphics();
    const links = this.nodes.slice(0, -1).map((a, i) => ({ a, b: this.nodes[i + 1], i })).filter(({ a, b }) => a.y === b.y);
    path.lineStyle(14, 0x1e293b, 0.5);
    for (const { a, b } of links) path.lineBetween(a.x, a.y, b.x, b.y);
    path.lineStyle(8, 0xffffff, 0.9);
    for (const { a, b, i } of links) if (i < shownUnlocked) path.lineBetween(a.x, a.y, b.x, b.y);

    for (const w of [1, 2, 3, 4] as const) {
      this.add.text(24, ROW_Y[w] - 12, `World ${w}`, textStyle(24, '#fde047')).setOrigin(0, 0.5);
      this.add.text(24, ROW_Y[w] + 14, WORLD_NAMES[w], { ...textStyle(16), align: 'left' }).setOrigin(0, 0.5);
      // Every level in the world finished with all its chains: a gold star.
      const worldLevels = LEVELS.filter((l) => l.world === w);
      if (worldLevels.every((l) => this.isPerfect(s, l.id))) this.add.image(150, ROW_Y[w] - 12, 'star').setScale(1.6);
    }

    LEVELS.forEach((_l, i) => this.drawNode(i, i <= shownUnlocked, s));

    this.marker = this.add.image(0, 0, 'acorn-0').setScale(1.1);
    this.info = this.add.text(GAME_W / 2, GAME_H - 26, '', textStyle(26)).setOrigin(0.5);
    if (this.unlockedNew) {
      const target = this.sel;
      this.select(target - 1, false);
      this.time.delayedCall(350, () => this.playUnlock(path, target));
    } else {
      this.select(this.sel, false);
    }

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
    kb.on('keydown-U', (e: KeyboardEvent) => this.startUnlockHold(e));
    kb.on('keyup-U', () => this.cancelUnlockHold());
    kb.on('keyup-SHIFT', () => this.cancelUnlockHold());
    this.drawDifficulty();
    kb.on('keydown-TAB', (e: KeyboardEvent) => {
      e.preventDefault();
      this.cycleDifficulty();
    });
    this.cameras.main.fadeIn(250);
    playMusic('map');
  }

  private isPerfect(s: SaveData, id: string): boolean {
    const def = LEVELS.find((l) => l.id === id)!;
    return (s.best[id] ?? -1) >= chainCount(def);
  }

  /** Draws one level node: number or boss face, lock, chain count or crown, and secret gem. */
  private drawNode(i: number, open: boolean, s: SaveData): void {
    for (const o of this.nodeParts[i] ?? []) o.destroy();
    const l = LEVELS[i];
    const { x, y } = this.nodes[i];
    const r = l.boss ? BOSS_R : NODE_R;
    const parts: Phaser.GameObjects.GameObject[] = [];
    const color = !open ? 0x64748b : l.boss ? 0xef4444 : 0xfacc15;
    const node = this.add.circle(x, y, r, color).setStrokeStyle(4, 0x1e293b);
    parts.push(node);
    if (!open) parts.push(this.add.image(x, y, 'lock').setScale(0.85).setName('lock'));
    else if (l.boss) {
      const icon = BOSS_ICON[l.boss];
      parts.push(this.add.image(x, y, icon.key).setScale(icon.scale).setFlipX(icon.flip));
    } else parts.push(this.add.text(x, y, l.id.split('-')[1], textStyle(30)).setOrigin(0.5));
    if (open) {
      if (this.isPerfect(s, l.id)) {
        // All chains collected: a crown instead of numbers.
        parts.push(this.add.image(x + r + 16, y + r - 8, 'crown').setScale(0.6));
      } else {
        const best = s.best[l.id];
        const label = best === undefined ? `${chainCount(l)}` : `${best}/${chainCount(l)}`;
        parts.push(this.add.image(x + r + 12, y + r - 6, 'chain').setScale(0.6));
        parts.push(this.add.text(x + r + 24, y + r - 6, label, textStyle(15)).setOrigin(0, 0.5));
      }
      if (s.secrets[l.id]) parts.push(this.add.image(x - r - 6, y + r - 8, 'gem').setScale(0.55));
    }
    // One tap plays: little kids expect a tap to start the level, not just pick it.
    node.setInteractive({ useHandCursor: open });
    node.on('pointerdown', () => {
      if (!open || this.animating) return;
      this.select(i, true);
      this.play();
    });
    this.nodeParts[i] = parts;
  }

  /** After a win: the path draws itself, the lock pops, and Acorn hops over to the new level. */
  private playUnlock(path: Phaser.GameObjects.Graphics, to: number): void {
    this.animating = true;
    const from = to - 1;
    const a = this.nodes[from];
    const b = this.nodes[to];
    const sameRow = a.y === b.y;
    const progress = { t: 0 };
    this.tweens.add({
      targets: progress,
      t: 1,
      duration: sameRow ? 500 : 1,
      onUpdate: () => {
        if (!sameRow) return;
        path.lineStyle(8, 0xffffff, 0.9);
        path.lineBetween(a.x, a.y, a.x + (b.x - a.x) * progress.t, a.y);
      },
      onComplete: () => {
        const lock = this.nodeParts[to].find((o) => o.name === 'lock') as Phaser.GameObjects.Image | undefined;
        sfx.unlock();
        const sparks = this.add.particles(b.x, b.y, 'spark', {
          speed: { min: 80, max: 220 }, lifespan: 600, scale: { start: 1, end: 0 }, tint: [0xfacc15, 0xffffff], emitting: false,
        });
        sparks.explode(24);
        if (lock) {
          this.tweens.add({ targets: lock, scale: 2, alpha: 0, angle: 30, duration: 350, onComplete: () => this.finishUnlock(to) });
        } else {
          this.finishUnlock(to);
        }
      },
    });
  }

  private finishUnlock(to: number): void {
    this.drawNode(to, true, loadSave());
    this.children.bringToTop(this.marker);
    // Acorn hops along to the new level.
    const { x, y } = this.nodes[to];
    const r = LEVELS[to].boss ? BOSS_R : NODE_R;
    this.tweens.killTweensOf(this.marker);
    this.tweens.add({ targets: this.marker, x, duration: 500, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: this.marker, y: Math.min(this.marker.y, y - r - 14) - 50, duration: 250, yoyo: true, ease: 'Quad.easeOut', onComplete: () => {
      this.animating = false;
      this.sel = to;
      this.select(to, false);
    } });
    sfx.jump();
    // First level of a new world: a big announcement.
    if (to % 4 === 0) {
      const world = LEVELS[to].world;
      sfx.worldOpen();
      const t = this.add.text(GAME_W / 2, GAME_H / 2, `World ${world} Open!`, textStyle(56, '#fde047')).setOrigin(0.5).setScale(0.3).setDepth(10);
      this.tweens.add({ targets: t, scale: 1, duration: 350, ease: 'Back.easeOut' });
      this.tweens.add({ targets: t, alpha: 0, delay: 1800, duration: 500, onComplete: () => t.destroy() });
    }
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

  private startUnlockHold(e: KeyboardEvent): void {
    if (!e.shiftKey || this.unlockTimer) return;
    this.unlockHint = this.add.text(GAME_W / 2, GAME_H - 60, 'Keep holding Shift+U to unlock every level...', textStyle(18, '#e2e8f0')).setOrigin(0.5);
    this.unlockTimer = this.time.delayedCall(UNLOCK_HOLD_MS, () => {
      const save = loadSave();
      save.unlocked = LEVELS.length - 1;
      writeSave(save);
      this.scene.restart({ select: this.sel });
    });
  }

  private cancelUnlockHold(): void {
    this.unlockTimer?.remove();
    this.unlockTimer = undefined;
    this.unlockHint?.destroy();
    this.unlockHint = undefined;
  }

  private select(i: number, withSound: boolean): void {
    if (this.animating) return;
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
    if (this.leaving || this.animating) return;
    this.leaving = true;
    unlockAudio();
    sfx.chitter();
    this.cameras.main.fadeOut(250);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Level', { index: this.sel }));
  }
}
