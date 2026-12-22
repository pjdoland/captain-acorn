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

export class BabyCroc extends Enemy {
  private dir = -1;
  private speed = 55;

  constructor(
    level: LevelScene,
    x: number,
    y: number,
    private armored: boolean,
  ) {
    super(level, x, y, armored ? 'croca-0' : 'crocb-0');
    this.hp = armored ? 2 : 1;
  }

  setup(): void {
    this.body.setSize(36, 20).setOffset(6, 8);
    this.body.setMaxVelocity(400, 900);
    this.play(this.armored ? 'croca-walk' : 'crocb-walk');
  }

  protected onHurt(): void {
    if (this.armored) {
      this.armored = false;
      this.play('crocb-walk');
      this.speed = 80;
      this.level.sparks.explode(10, this.x, this.y - 8);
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

export class Pigeon extends Enemy {
  private baseX = 0;
  private baseY = 0;
  private dir = 1;
  private mode: 'patrol' | 'dive' | 'rise' = 'patrol';
  private nextDive = 0;
  private diveUntil = 0;

  constructor(level: LevelScene, x: number, y: number) {
    super(level, x, y, 'pigeon-0');
    this.walker = false;
  }

  setup(): void {
    this.body.setAllowGravity(false);
    this.body.setSize(28, 20).setOffset(8, 8);
    this.baseX = this.x;
    this.baseY = this.y;
    this.play('pigeon-fly');
  }

  preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);
    if (this.dead) return;
    const now = this.level.time.now;
    const p = this.level.player;
    switch (this.mode) {
      case 'patrol': {
        if (this.x > this.baseX + 110) this.dir = -1;
        else if (this.x < this.baseX - 110) this.dir = 1;
        this.setVelocity(this.dir * 70, Math.sin(now / 300) * 30);
        const dx = p.x - this.x;
        const dy = p.y - this.y;
        if (now > this.nextDive && Math.abs(dx) < 150 && dy > 40 && dy < 360 && !p.sneaking && !p.frozen) {
          this.mode = 'dive';
          this.diveUntil = now + 1100;
          const a = Phaser.Math.Angle.Between(this.x, this.y, p.x, p.y);
          this.setVelocity(Math.cos(a) * 240, Math.sin(a) * 240);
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
          this.nextDive = now + 2000;
        }
        break;
    }
    this.setFlipX(this.body.velocity.x < 0);
  }
}
