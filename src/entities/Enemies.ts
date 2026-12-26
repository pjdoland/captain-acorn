import Phaser from 'phaser';
import type { LevelScene } from '../scenes/LevelScene';
import { sfx } from '../audio';

/** How the freed animal leaves the screen once its robot shell pops off. */
type Escape = 'hop' | 'fly' | 'swim';

/**
 * Base class for small enemies. Call setup() after adding to a physics group,
 * because adding to a group resets body settings.
 */
export abstract class Enemy extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;
  dead = false;
  walker = true;
  hp = 1;
  /** The happy animal inside (texture `freed-<freed>`), or '' for none (mummies just unravel). */
  protected freed = '';
  protected escape: Escape = 'hop';
  /** What flies off when it's beaten: metal plates, or bandages for mummies. */
  protected shell: 'armor' | 'wrap' = 'armor';
  /** Height (px) of the little walking bob, drawn only (the physics body doesn't move). */
  protected bobAmp = 0;
  private savedY = 0;

  constructor(
    readonly level: LevelScene,
    x: number,
    y: number,
    texture: string,
  ) {
    super(level, x, y, texture);
    level.add.existing(this);
    this.setDepth(5);
    level.events.on('prerender', this.beforeRender, this);
    level.events.on('render', this.afterRender, this);
    this.once('destroy', () => {
      level.events.off('prerender', this.beforeRender, this);
      level.events.off('render', this.afterRender, this);
    });
  }

  /** The walk bob is applied only while drawing, then undone, so physics never sees it. */
  private beforeRender(): void {
    this.savedY = this.y;
    if (this.bobAmp && !this.dead && this.body?.blocked.down) {
      this.y -= Math.abs(Math.sin(this.level.clock / 120 + this.x * 0.01)) * this.bobAmp;
    }
  }

  private afterRender(): void {
    this.y = this.savedY;
  }

  abstract setup(): void;

  stomped(): void {
    this.damage(1);
  }

  shot(): void {
    this.damage(1);
  }

  protected damage(n: number): void {
    if (this.dead) return;
    // A quick white flash so every hit reads clearly.
    this.setTintFill(0xffffff);
    this.level.time.delayedCall(80, () => this.active && this.clearTint());
    this.hp -= n;
    if (this.hp <= 0) this.die();
    else this.onHurt();
  }

  protected onHurt(): void {}

  die(): void {
    if (this.dead) return;
    this.dead = true;
    this.body.setEnable(false);
    this.anims.stop();
    const lv = this.level;
    // The robot shell pops off in bits, and the animal inside runs (or flies, or swims) home happy.
    lv.puffs.explode(8, this.x, this.y);
    lv.stars.explode(4, this.x, this.y - 6);
    lv.debris(this.x, this.y - 4, this.shell);
    this.freeAnimal();
    lv.tweens.add({
      targets: this,
      scale: 0,
      alpha: 0,
      duration: 140,
      ease: 'Back.easeIn',
      onComplete: () => this.destroy(),
    });
  }

  private freeAnimal(): void {
    const lv = this.level;
    const key = `freed-${this.freed}`;
    if (!this.freed || !lv.textures.exists(key)) return;
    // Run away from the hero.
    const dir = this.x < lv.player.x ? -1 : 1;
    const a = lv.add.image(this.x, this.y, key).setDepth(6).setFlipX(dir < 0);
    const fade = { alpha: 0, delay: 1100, duration: 400, onComplete: () => a.destroy() };
    if (this.escape === 'hop') {
      lv.tweens.add({ targets: a, x: a.x + dir * 230, duration: 1500 });
      lv.tweens.add({ targets: a, y: a.y - 18, duration: 170, yoyo: true, repeat: 4, ease: 'Quad.easeOut' });
    } else {
      const up = this.escape === 'fly' ? 240 : 150;
      lv.tweens.add({ targets: a, x: a.x + dir * 260, y: a.y - up, duration: 1500, ease: 'Sine.easeIn' });
      lv.tweens.add({ targets: a, angle: dir * -12, duration: 300 });
    }
    lv.tweens.add({ targets: a, ...fade });
    // A little heart puff.
    const heart = lv.add.image(this.x, this.y - 16, 'heart').setDepth(21).setScale(0.4);
    lv.tweens.add({
      targets: heart,
      y: heart.y - 34,
      scale: 0.75,
      alpha: 0,
      duration: 800,
      ease: 'Sine.easeOut',
      onComplete: () => heart.destroy(),
    });
  }
}

// ---------------------------------------------------------------- walkers

export type WalkerKind = 'croc' | 'croca' | 'crab' | 'mummy' | 'scarab';

const WALKER_FREED: Record<WalkerKind, [string, Escape]> = {
  croc: ['croc', 'hop'],
  croca: ['croc', 'hop'],
  crab: ['crab', 'hop'],
  mummy: ['', 'hop'],
  scarab: ['scarab', 'fly'],
};

interface WalkerSpec {
  anim: string;
  speed: number;
  hp: number;
  /** [width, height, offsetX, offsetY]; offsets keep the body centered so flipX stays aligned. */
  body: [number, number, number, number];
  /** After the first hit: new animation and speed (armor falls off, bandages unwrap). */
  weakened?: { anim: string; speed: number };
}

const WALKERS: Record<WalkerKind, WalkerSpec> = {
  croc: { anim: 'crocb-walk', speed: 55, hp: 1, body: [36, 20, 6, 8] },
  croca: { anim: 'croca-walk', speed: 55, hp: 2, body: [36, 20, 6, 8], weakened: { anim: 'crocb-walk', speed: 80 } },
  crab: { anim: 'crab-walk', speed: 70, hp: 1, body: [32, 18, 8, 10] },
  mummy: { anim: 'mummy-walk', speed: 35, hp: 2, body: [22, 40, 13, 8], weakened: { anim: 'mummyb-walk', speed: 65 } },
  scarab: { anim: 'scarab-walk', speed: 95, hp: 1, body: [24, 14, 4, 6] },
};

/** Walks back and forth, turning at walls and ledges. */
export class Walker extends Enemy {
  private dir = -1;
  private speed: number;
  private weakened = false;
  private readonly spec: WalkerSpec;

  constructor(level: LevelScene, x: number, y: number, kind: WalkerKind) {
    const spec = WALKERS[kind];
    super(level, x, y, `${spec.anim.split('-')[0]}-0`);
    this.spec = spec;
    this.speed = spec.speed * level.diff.enemySpeed;
    this.hp = spec.hp;
    [this.freed, this.escape] = WALKER_FREED[kind];
    if (kind === 'mummy') this.shell = 'wrap';
    this.bobAmp = kind === 'scarab' ? 1.5 : 2.5;
  }

  setup(): void {
    const [w, h, ox, oy] = this.spec.body;
    this.body.setSize(w, h).setOffset(ox, oy);
    this.body.setMaxVelocity(400, 900);
    this.play(this.spec.anim);
  }

  protected onHurt(): void {
    const weak = this.spec.weakened;
    if (weak && !this.weakened) {
      this.weakened = true;
      this.play(weak.anim);
      this.speed = weak.speed * this.level.diff.enemySpeed;
      this.level.sparks.explode(10, this.x, this.y - 8);
      this.level.debris(this.x, this.y - 8, weak.anim.startsWith('mummy') ? 'wrap' : 'armor');
      sfx.bonk();
    }
  }

  preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);
    if (this.dead) return;
    const b = this.body;
    if (b.blocked.left) this.dir = 1;
    else if (b.blocked.right) this.dir = -1;
    else if (b.blocked.down) {
      const fx = this.dir > 0 ? b.right + 2 : b.left - 2;
      if (!this.level.layer.getTileAtWorldXY(fx, b.bottom + 4)) this.dir *= -1;
    }
    this.setVelocityX(this.dir * this.speed);
    this.setFlipX(this.dir < 0);
  }
}

// ---------------------------------------------------------------- flyers

export type FlyerKind = 'pigeon' | 'fish' | 'vulture';

const FLYER_BODY: Record<FlyerKind, [number, number, number, number]> = {
  pigeon: [28, 20, 8, 8],
  fish: [32, 18, 7, 6],
  vulture: [30, 20, 9, 10],
};

/** Patrols back and forth in the air and swoops at the hero when they pass underneath. */
export class Flyer extends Enemy {
  private baseX = 0;
  private baseY = 0;
  private dir = 1;
  private mode: 'patrol' | 'dive' | 'rise' = 'patrol';
  private nextDive = 0;
  private diveUntil = 0;

  constructor(
    level: LevelScene,
    x: number,
    y: number,
    private kind: FlyerKind,
  ) {
    super(level, x, y, `${kind}-0`);
    this.walker = false;
    this.freed = kind;
    this.escape = kind === 'fish' ? 'swim' : 'fly';
  }

  setup(): void {
    const [w, h, ox, oy] = FLYER_BODY[this.kind];
    this.body.setAllowGravity(false);
    this.body.setSize(w, h).setOffset(ox, oy);
    this.baseX = this.x;
    this.baseY = this.y;
    this.play(`${this.kind}-fly`);
  }

  preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);
    if (this.dead) return;
    const now = this.level.clock;
    const p = this.level.player;
    switch (this.mode) {
      case 'patrol': {
        if (this.x > this.baseX + 110) this.dir = -1;
        else if (this.x < this.baseX - 110) this.dir = 1;
        const m = this.level.diff.enemySpeed;
        this.setVelocity(this.dir * 70 * m, Math.sin(now / 300) * 30);
        const dx = p.x - this.x;
        const dy = p.y - this.y;
        if (now > this.nextDive && Math.abs(dx) < 150 && dy > 40 && dy < 360 && !p.frozen) {
          this.mode = 'dive';
          this.diveUntil = now + 1100;
          const a = Phaser.Math.Angle.Between(this.x, this.y, p.x, p.y);
          this.setVelocity(Math.cos(a) * 240 * m, Math.sin(a) * 240 * m);
          this.dir = dx < 0 ? -1 : 1;
        }
        break;
      }
      case 'dive':
        if (now > this.diveUntil || this.y > p.y + 20) this.mode = 'rise';
        break;
      case 'rise':
        this.setVelocity(this.dir * 50, -120);
        if (this.y <= this.baseY) {
          this.y = this.baseY;
          this.mode = 'patrol';
          this.nextDive = now + 2000 / this.level.diff.enemySpeed;
        }
        break;
    }
    this.setFlipX(this.body.velocity.x < 0);
  }
}

// ---------------------------------------------------------------- jellyfish

/** Floats slowly up and down in place. */
export class Jelly extends Enemy {
  private baseY = 0;
  private phase = 0;

  constructor(level: LevelScene, x: number, y: number) {
    super(level, x, y, 'jelly-0');
    this.walker = false;
    this.freed = 'jelly';
    this.escape = 'swim';
  }

  setup(): void {
    this.body.setAllowGravity(false);
    this.body.setSize(26, 22).setOffset(5, 4);
    this.baseY = this.y;
    this.phase = (this.x % 7) / 7;
    this.play('jelly-swim');
  }

  preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);
    if (this.dead) return;
    // Bob with velocity (not by moving y directly) so the physics body stays in sync.
    const t = this.level.clock / 1000 + this.phase * Math.PI * 2;
    this.setVelocity(0, Math.cos(t * 1.4) * 70);
    if (Math.abs(this.y - this.baseY) > 60) this.y = Phaser.Math.Clamp(this.y, this.baseY - 60, this.baseY + 60);
  }
}
