import Phaser from 'phaser';
import { GAME_W, textStyle } from '../constants';
import { HERO_KINDS, type HeroKind } from '../heroes';
import { touch } from '../controls';
import { sfx } from '../audio';
import type { LevelScene } from './LevelScene';

type TouchKey = 'left' | 'right' | 'jump' | 'power';

const HEART_X = (i: number) => 28 + i * 32;
const HEART_Y = 30;
const CHAIN_ICON = { x: 140, y: 30 };

/** Big invisible touch zones (generous for small hands), with the drawn buttons as a guide. */
const MOVE_ZONE = { x0: 0, x1: 330, y0: 300 };
const ACTION_ZONE = { x0: 630, x1: GAME_W, y0: 300 };
const MOVE_SPLIT = 138;
const JUMP_SPLIT = 818;

export class HudScene extends Phaser.Scene {
  private hearts: Phaser.GameObjects.Image[] = [];
  private prevHearts = 0;
  private chainIcon!: Phaser.GameObjects.Image;
  private chainText!: Phaser.GameObjects.Text;
  private gemIcon!: Phaser.GameObjects.Image;
  private icons: { kind: HeroKind; ring: Phaser.GameObjects.Arc; img: Phaser.GameObjects.Image; glowUntil: number }[] = [];
  private bars!: Phaser.GameObjects.Graphics;
  private bossName!: Phaser.GameObjects.Text;
  private touchUi!: Phaser.GameObjects.Container;
  /** The drawn touch buttons: each sinks, shrinks and darkens while its control is held. */
  private buttons!: Record<TouchKey, { box: Phaser.GameObjects.Container; face: Phaser.GameObjects.Image }>;
  private sneakRing!: Phaser.GameObjects.Arc;
  private powerIcon!: Phaser.GameObjects.Image;
  private fuelIcon!: Phaser.GameObjects.Image;
  private fuelWarn!: Phaser.GameObjects.Image;
  private bossStars: Phaser.GameObjects.Image[] = [];
  /** Every finger currently down, and the control it is on (null when it's outside every zone). */
  private fingers = new Map<number, TouchKey | null>();

  constructor() {
    super('Hud');
  }

  private get level(): LevelScene {
    return this.scene.get('Level') as LevelScene;
  }

  create(): void {
    this.hearts = [];
    this.icons = [];
    this.fingers = new Map();
    const lvl = this.level;
    // A dark rounded plate behind the hearts, the chain count and the gem slot, like the hero-switch rings.
    this.add.graphics()
      .fillStyle(0x0f172a, 0.55).fillRoundedRect(6, 9, 282, 44, 22)
      .lineStyle(3, 0xffffff, 0.7).strokeRoundedRect(6, 9, 282, 44, 22);
    for (let i = 0; i < lvl.diff.maxHearts; i++) this.hearts.push(this.add.image(HEART_X(i), HEART_Y, 'heart'));
    this.prevHearts = lvl.player?.hearts ?? lvl.diff.maxHearts;
    this.chainIcon = this.add.image(CHAIN_ICON.x, CHAIN_ICON.y, 'chain');
    this.chainText = this.add.text(160, 30, '0', textStyle(26)).setOrigin(0, 0.5);
    // The empty gem slot shows as a faint outline, so the secret reads as something to find.
    this.add.image(262, 30, 'gem-slot').setScale(0.75);
    this.gemIcon = this.add.image(262, 30, 'gem').setScale(0.75).setVisible(lvl.secretFound);

    HERO_KINDS.forEach((kind, i) => {
      const x = GAME_W / 2 - 64 + i * 64;
      const ring = this.add.circle(x, 34, 26, 0x0f172a, 0.55).setStrokeStyle(3, 0xffffff, 0.7);
      const img = this.add.image(x, 34, `${kind}-0`).setScale(0.95);
      this.add.text(x + 20, 52, `${i + 1}`, textStyle(14)).setOrigin(0.5);
      ring.setInteractive({ useHandCursor: true }).on('pointerdown', () => (touch.switchTo = kind));
      this.icons.push({ kind, ring, img, glowUntil: 0 });
    });

    this.bars = this.add.graphics();
    this.bossName = this.add.text(GAME_W / 2, 92, '', textStyle(20)).setOrigin(0.5).setVisible(false);
    this.fuelIcon = this.add.image(GAME_W / 2 - 106, 71, 'fuel').setScale(0.6).setVisible(false);
    this.fuelWarn = this.add.image(GAME_W / 2 + 108, 71, 'ui-warn').setScale(0.8).setVisible(false);
    this.bossStars = [-1, 1].map((s) => this.add.image(GAME_W / 2 + s * 186, 115, 'star').setVisible(false));

    // Pause: two rounded bars on a round cream button (the hit circle matches the drawn face).
    const pause = this.add.image(GAME_W - 36, 37, 'ui-pause');
    pause
      .setInteractive({ hitArea: new Phaser.Geom.Circle(30, 30, 28), hitAreaCallback: Phaser.Geom.Circle.Contains, useHandCursor: true })
      .on('pointerdown', () => (touch.pause = true));

    this.createTouchControls();

    lvl.events.on('collect', this.onCollect, this);
    lvl.events.on('nudge', this.onNudge, this);
    lvl.events.on('resume', this.clearFingers, this);
    this.game.events.on(Phaser.Core.Events.HIDDEN, this.clearFingers, this);
    this.events.once('shutdown', () => {
      lvl.events.off('collect', this.onCollect, this);
      lvl.events.off('nudge', this.onNudge, this);
      lvl.events.off('resume', this.clearFingers, this);
      this.game.events.off(Phaser.Core.Events.HIDDEN, this.clearFingers, this);
    });
  }

  // ------------------------------------------------------------ touch controls

  private createTouchControls(): void {
    this.touchUi = this.add.container(0, 0).setVisible(false);
    // Solid, thick-outlined buttons: blue to move, green to jump, orange for the hero's power.
    const button = (x: number, y: number, key: string, icon: Phaser.GameObjects.Image) => {
      const face = this.add.image(0, 3, key).setAlpha(0.92);
      const box = this.add.container(x, y, [face, icon]);
      this.touchUi.add(box);
      return { box, face };
    };
    const arrow = (angle: number) => this.add.image(0, 0, 'icon-up').setScale(1.5).setAngle(angle);
    this.powerIcon = this.add.image(0, 0, 'acorn-0').setScale(1.1);
    this.buttons = {
      left: button(80, 462, 'tbtn-move', arrow(-90)),
      right: button(196, 462, 'tbtn-move', arrow(90)),
      jump: button(876, 446, 'tbtn-jump', arrow(0).setScale(1.7)),
      power: button(758, 474, 'tbtn-power', this.powerIcon),
    };
    this.sneakRing = this.add.circle(758, 474, 50).setStrokeStyle(6, 0xc084fc, 1).setFillStyle().setVisible(false);
    this.touchUi.add(this.sneakRing);

    this.input.addPointer(3);
    if (this.sys.game.device.input.touch) this.touchUi.setVisible(true);
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (!p.wasTouch) return;
      this.touchUi.setVisible(true);
      this.setFinger(p);
    });
    // Fingers are tracked even outside the zones, so sliding off a control and back onto it works.
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (p.wasTouch && p.isDown) this.setFinger(p);
    });
    const release = (p: Phaser.Input.Pointer) => {
      if (this.fingers.delete(p.id)) this.applyFingers();
    };
    this.input.on('pointerup', release);
    this.input.on('pointerupoutside', release);
  }

  /** Which control a touch point falls on, or null if it is outside the big zones. */
  private zoneAt(x: number, y: number): TouchKey | null {
    if (y >= MOVE_ZONE.y0 && x >= MOVE_ZONE.x0 && x < MOVE_ZONE.x1) return x < MOVE_SPLIT ? 'left' : 'right';
    if (y >= ACTION_ZONE.y0 && x >= ACTION_ZONE.x0 && x <= ACTION_ZONE.x1) return x >= JUMP_SPLIT ? 'jump' : 'power';
    return null;
  }

  private setFinger(p: Phaser.Input.Pointer): void {
    this.fingers.set(p.id, this.zoneAt(p.x, p.y));
    this.applyFingers();
  }

  /** Forget every finger (after a pause, or when the tab was hidden, a lift may have been missed). */
  private clearFingers(): void {
    this.fingers.clear();
    this.applyFingers();
  }

  private applyFingers(): void {
    // Ignore any finger Phaser no longer reports as down (its lift happened while we weren't listening).
    const pointers = this.input.manager.pointers;
    for (const id of [...this.fingers.keys()]) {
      if (!pointers.some((pt) => pt.id === id && pt.isDown)) this.fingers.delete(id);
    }
    const held = new Set(this.fingers.values());
    touch.left = held.has('left');
    touch.right = held.has('right');
    touch.jump = held.has('jump');
    touch.power = held.has('power');
  }

  // ------------------------------------------------------------ juice

  /** A collected item flies from where it was up to its counter, which then pops. */
  private onCollect(type: string, sx: number, sy: number): void {
    const p = this.level.player;
    if (type === 'chain') {
      this.flyTo('chain', sx, sy, CHAIN_ICON.x, CHAIN_ICON.y, () => {
        this.pop(this.chainIcon, 1);
        this.pop(this.chainText, 1);
        const plus = this.add.text(CHAIN_ICON.x + 6, CHAIN_ICON.y + 16, '+1', textStyle(18, '#fde047')).setOrigin(0.5);
        this.tweens.add({ targets: plus, y: plus.y + 22, alpha: 0, duration: 600, onComplete: () => plus.destroy() });
      });
    } else if (type === 'heart' && p) {
      const i = Math.max(0, Math.min(this.hearts.length - 1, p.hearts - 1));
      this.flyTo('heart', sx, sy, HEART_X(i), HEART_Y, () => this.pop(this.hearts[i], 1));
      this.prevHearts = p.hearts;
    } else if (type === 'gem') {
      this.flyTo('gem', sx, sy, this.gemIcon.x, this.gemIcon.y, () => {
        this.gemIcon.setVisible(true);
        this.pop(this.gemIcon, 0.75);
      });
    }
  }

  private flyTo(key: string, sx: number, sy: number, tx: number, ty: number, done: () => void): void {
    const img = this.add.image(sx, sy, key).setDepth(50);
    this.tweens.add({ targets: img, x: tx, y: ty, scale: 0.8, duration: 420, ease: 'Cubic.easeIn', onComplete: () => {
      img.destroy();
      done();
    } });
  }

  private pop(obj: Phaser.GameObjects.Image | Phaser.GameObjects.Text, base: number): void {
    this.tweens.killTweensOf(obj);
    obj.setScale(base);
    this.tweens.add({ targets: obj, scale: base * 1.3, duration: 90, yoyo: true, ease: 'Quad.easeOut' });
  }

  /** A lost heart pops off the HUD: it grows, turns red, drops and fades. */
  private loseHeart(i: number): void {
    const h = this.add.image(HEART_X(i), HEART_Y, 'heart').setDepth(50).setTint(0xff4444);
    this.tweens.add({ targets: h, scale: 1.7, y: HEART_Y + 44, alpha: 0, angle: 30, duration: 550, ease: 'Quad.easeIn', onComplete: () => h.destroy() });
  }

  /** Wrong-hero nudge: the hero you need bounces, glows and calls out. */
  private onNudge(kind: HeroKind): void {
    const icon = this.icons.find((i) => i.kind === kind);
    if (!icon) return;
    icon.glowUntil = this.time.now + 2500;
    this.tweens.add({ targets: icon.img, y: 22, duration: 160, yoyo: true, repeat: 3, ease: 'Quad.easeOut' });
    if (kind === 'dog') sfx.bark();
    else if (kind === 'cat') sfx.meow();
    else sfx.chitter();
  }

  update(time: number): void {
    const lvl = this.level;
    const p = lvl.player;
    if (!p || !p.active) return;

    if (p.hearts < this.prevHearts) for (let i = p.hearts; i < this.prevHearts; i++) this.loseHeart(i);
    this.prevHearts = p.hearts;
    this.hearts.forEach((h, i) => h.setTexture(i < p.hearts ? 'heart' : 'heart-empty'));
    this.chainText.setText(`${lvl.chainsGot} / ${lvl.chainsTotal}`);
    for (const icon of this.icons) {
      const { kind, ring, img } = icon;
      const on = kind === p.kind;
      const glow = time < icon.glowUntil;
      const sneak = on && p.sneaking;
      if (glow) ring.setStrokeStyle(6, 0xfde047, 0.6 + 0.4 * Math.abs(Math.sin(time / 120)));
      else if (sneak) ring.setStrokeStyle(5, 0xc084fc, 0.6 + 0.4 * Math.abs(Math.sin(time / 200)));
      else ring.setStrokeStyle(on ? 5 : 3, on ? 0xfacc15 : 0xffffff, on ? 1 : 0.6);
      ring.setScale(on || glow ? 1.15 : 1);
      img.setScale(on ? 1.05 : 0.85).setAlpha(on || glow ? 1 : 0.7);
    }
    this.powerIcon.setTexture(`${p.kind}-0`).setAlpha(p.sneaking ? 0.6 : 1);
    // While Cat sneaks, the power button wears a glowing purple ring.
    this.sneakRing.setVisible(p.sneaking).setAlpha(0.6 + 0.4 * Math.abs(Math.sin(time / 200)));
    const held: Record<TouchKey, boolean> = { left: touch.left, right: touch.right, jump: touch.jump, power: touch.power };
    for (const k of Object.keys(this.buttons) as TouchKey[]) {
      const { box, face } = this.buttons[k];
      box.setScale(held[k] ? 0.9 : 1);
      face.setY(held[k] ? 6 : 3);
      if (held[k]) face.setTint(0xa3a3a3);
      else face.clearTint();
    }

    const g = this.bars;
    g.clear();
    const fuelShown = p.kind === 'acorn' && !p.underwater;
    const low = fuelShown && p.fuel <= 25;
    // Low fuel: the bar blinks and a warning sign flashes, not just a color change.
    const blink = Math.sin(time / 90) > 0;
    this.fuelIcon.setVisible(fuelShown);
    this.fuelWarn.setVisible(low && blink);
    if (fuelShown) {
      const x = GAME_W / 2 - 90;
      g.fillStyle(0x0f172a, 0.6).fillRoundedRect(x - 2, 64, 184, 14, 7);
      g.fillStyle(low ? 0xef4444 : 0xf97316, low && !blink ? 0.35 : 1).fillRoundedRect(x, 66, Math.max(6, 1.8 * p.fuel), 10, 5);
      g.fillStyle(0xffffff, 0.35).fillRect(x + 4, 67, Math.max(0, 1.8 * p.fuel - 8), 2);
    }
    const boss = lvl.boss;
    const hurtable = !!boss && !boss.dead && boss.vulnerable;
    if (boss && !boss.dead) {
      this.bossName.setVisible(true).setText(boss.bossName);
      const w = 320;
      const x = GAME_W / 2 - w / 2;
      const fill = (w * boss.hp) / boss.maxHp;
      g.fillStyle(0x0f172a, 0.7).fillRoundedRect(x - 4, 104, w + 8, 22, 10);
      g.fillStyle(hurtable ? 0xfacc15 : 0xef4444, 1).fillRoundedRect(x, 108, fill, 14, 7);
      if (hurtable) {
        // The boss can be hurt now: a shine sweeps along the bar and stars pulse at both ends.
        const sx = x - 24 + ((time * 0.45) % (fill + 48));
        const a = Math.max(x, sx);
        const b = Math.min(x + fill, sx + 18);
        if (b > a) g.fillStyle(0xffffff, 0.7).fillRect(a, 109, b - a, 12);
      }
    } else {
      this.bossName.setVisible(false);
    }
    const pulse = 1.3 + 0.35 * Math.sin(time / 110);
    for (const st of this.bossStars) st.setVisible(hurtable).setScale(pulse).setAngle((time / 6) % 360);
  }
}
