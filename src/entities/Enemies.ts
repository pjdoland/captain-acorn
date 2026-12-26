import Phaser from 'phaser';
import type { LevelScene } from '../scenes/LevelScene';
import { sfx } from '../audio';

/**
 * Base class for small enemies. Call setup() after adding to a physics group,
 * because adding to a group resets body settings.
 */
export abstract class Enemy extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;
  dead = false;
  walker = true;
  hp = 1;

  constructor(
    readonly level: LevelScene,
    x: number,
    y: number,
    texture: string,
  ) {
    super(level, x, y, texture);
    level.add.existing(this);
    this.setDepth(5);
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
    this.level.puffs.explode(10, this.x, this.y);
    this.level.stars.explode(5, this.x, this.y - 6);
    this.level.tweens.add({
      targets: this,
      scaleY: 0.2,
      scaleX: 1.3,
      alpha: 0,
      y: this.y + 8,
      duration: 280,
      onComplete: () => this.destroy(),
    });
  }
}

// ---------------------------------------------------------------- walkers

export type WalkerKind = 'croc' | 'croca' | 'crab' | 'mummy' | 'scarab';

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
