import Phaser from 'phaser';

import { playMusic } from '../music';
import { makeButton } from '../ui';
import { DIFFICULTIES, DIFFICULTY, getDifficulty, setDifficulty } from '../difficulty';
import { GAME_W, GAME_H, textStyle } from '../constants';
import { LEVELS, WORLD_NAMES, chainCount, type WorldId, type BossKind } from '../levels';
import { loadSave, writeSave, totalChains, type SaveData } from '../save';
import { sfx, toggleMute, unlockAudio } from '../audio';
import { ensureBackdrop } from '../backdrop';
import { baseScale } from '../draw';
import { ensureMenuArt, heroKey } from '../artMenu';
import { irisClose, irisOpen } from './WipeScene';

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
/** Gap between the stepping stones of the path. */
const STONE_GAP = 22;
/** Holding Shift+U this long unlocks every level (a grown-up shortcut that a stray key press can't trigger). */
const UNLOCK_HOLD_MS = 2000;

export class MapScene extends Phaser.Scene {
  private sel = 0;
  private unlocked = 0;
  private nodes: { x: number; y: number }[] = [];
  private nodeParts: Phaser.GameObjects.GameObject[][] = [];
  private marker!: Phaser.GameObjects.Image;
  private markerBase = 1;
  /** Glow ring that pulses behind the selected node. */
  private glow!: Phaser.GameObjects.Arc;
  /** Stepping stones of each same-row link, by the index of the link's first node. */
  private stones = new Map<number, Phaser.GameObjects.Image[]>();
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
    this.stones = new Map();
  }

  create(): void {
    ensureBackdrop(this, 'w2');
    ensureMenuArt(this);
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

    // The path: dotted stepping stones between neighbouring levels, dim until the next level is open.
    const links = this.nodes.slice(0, -1).map((a, i) => ({ a, b: this.nodes[i + 1], i })).filter(({ a, b }) => a.y === b.y);
    for (const { a, b, i } of links) {
      const x0 = a.x + this.radius(i) + 12;
      const x1 = b.x - this.radius(i + 1) - 12;
      const n = Math.max(1, Math.round((x1 - x0) / STONE_GAP));
      const row: Phaser.GameObjects.Image[] = [];
      for (let k = 0; k <= n; k++) {
        const stone = this.add.image(x0 + ((x1 - x0) * k) / n, a.y + (k % 2 ? 3 : -2), 'path-stone');
        if (i >= shownUnlocked) this.dimStone(stone);
        row.push(stone);
      }
      this.stones.set(i, row);
    }
    this.glow = this.add.circle(0, 0, NODE_R + 12, 0xfde047, 0.35).setStrokeStyle(5, 0xfef9c3, 0.9);
    this.tweens.add({ targets: this.glow, scale: 1.18, alpha: 0.6, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    for (const w of [1, 2, 3, 4] as const) {
      this.add.text(24, ROW_Y[w] - 12, `World ${w}`, textStyle(24, '#fde047')).setOrigin(0, 0.5);
      this.add.text(24, ROW_Y[w] + 14, WORLD_NAMES[w], { ...textStyle(16), align: 'left' }).setOrigin(0, 0.5);
      // Every level in the world finished with all its chains: a gold star.
      const worldLevels = LEVELS.filter((l) => l.world === w);
      if (worldLevels.every((l) => this.isPerfect(s, l.id))) this.add.image(150, ROW_Y[w] - 12, 'star').setScale(1.6);
    }

    LEVELS.forEach((_l, i) => this.drawNode(i, i <= shownUnlocked, s));

    const markerKey = heroKey('acorn', 'idle');
    this.markerBase = 1.1 * baseScale(this, markerKey);
    this.marker = this.add.image(0, 0, markerKey).setScale(this.markerBase);
    this.info = this.add.text(GAME_W / 2, GAME_H - 26, '', textStyle(26)).setOrigin(0.5);
    if (this.unlockedNew) {
      const target = this.sel;
      this.select(target - 1, false);
      this.time.delayedCall(350, () => this.playUnlock(target));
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
    kb.on('keydown-ESC', () => {
      if (this.leaving || this.animating) return;
      if (irisClose(this, { x: GAME_W / 2, y: GAME_H / 2 }, () => this.scene.start('Title'))) this.leaving = true;
    });
    kb.on('keydown-U', (e: KeyboardEvent) => this.startUnlockHold(e));
    kb.on('keyup-U', () => this.cancelUnlockHold());
    kb.on('keyup-SHIFT', () => this.cancelUnlockHold());
    this.drawDifficulty();
    kb.on('keydown-TAB', (e: KeyboardEvent) => {
      e.preventDefault();
      this.cycleDifficulty();
    });
    // Open on the selected level (where Acorn stands). On a new unlock, select() above has already
    // moved this.sel back to the level just finished, so this.sel is the right node either way.
    const at = this.nodes[this.sel];
    irisOpen(this, { x: at.x, y: at.y - 20 });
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
    // A beveled coin token: gold (open), red (boss) or grey stone (locked).
    const color = !open ? 'stone' : l.boss ? 'red' : 'gold';
    const node = this.add.image(x, y + 3, `token-${color}-${r}`);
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
    node.setInteractive({
      hitArea: new Phaser.Geom.Circle(r + 6, r + 6, r + 4),
      hitAreaCallback: Phaser.Geom.Circle.Contains,
      useHandCursor: open,
    });
    node.on('pointerdown', () => {
      if (!open || this.animating) return;
      this.select(i, true);
      this.play();
    });
    this.nodeParts[i] = parts;
  }

  /** After a win: the path draws itself, the lock pops, and Acorn hops over to the new level. */
  private playUnlock(to: number): void {
    this.animating = true;
    const from = to - 1;
    const b = this.nodes[to];
    // The stepping stones light up one by one toward the new level.
    const row = this.stones.get(from) ?? [];
    row.forEach((stone, k) =>
      this.time.delayedCall((k * 500) / Math.max(1, row.length), () => {
        stone.clearTint().setAlpha(1);
        this.tweens.add({ targets: stone, scale: { from: 1.6, to: 1 }, duration: 180, ease: 'Back.easeOut' });
      }),
    );
    const progress = { t: 0 };
    this.tweens.add({
      targets: progress,
      t: 1,
      duration: row.length ? 500 : 1,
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
    this.diffButton = makeButton(this, 96, 34, d.label, () => this.cycleDifficulty(), d.color, 196, 0.72, `icon-diff-${getDifficulty()}`);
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
    const r = this.radius(n);
    this.glow.setPosition(x, y + 1).setRadius(r + 12);
    this.tweens.killTweensOf(this.marker);
    this.tweens.add({ targets: this.marker, x, y: y - r - 14, duration: withSound ? 180 : 0 });
    this.marker.setScale(this.markerBase);
    this.tweens.add({ targets: this.marker, scaleY: this.markerBase * 1.15, duration: 300, yoyo: true, repeat: -1 });
    this.info.setText(`${LEVELS[n].id}  ${LEVELS[n].name}`);
  }

  private play(): void {
    if (this.leaving || this.animating) return;
    this.leaving = true;
    unlockAudio();
    const { x, y } = this.nodes[this.sel];
    const index = this.sel;
    // The iris closes on the chosen level.
    if (!irisClose(this, { x, y }, () => this.scene.start('Level', { index }))) {
      this.leaving = false;
      return;
    }
    sfx.chitter();
  }

  private radius(i: number): number {
    return LEVELS[i].boss ? BOSS_R : NODE_R;
  }

  private dimStone(stone: Phaser.GameObjects.Image): void {
    stone.setTint(0x475569).setAlpha(0.6);
  }
}
