import Phaser from 'phaser';
import type { LevelScene } from '../scenes/LevelScene';
import { sfx } from '../audio';

/** The most damage a boss takes in one "tired" window, so fights last a few rounds. */
const MAX_DAMAGE_PER_REST = 4;

/**
 * Bosses can only be hurt while they are tired (dizzy stars over their head).
 * Acorns do 1 damage, stomps do 2. Touching a tired boss is safe.
 */
export abstract class Boss extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;
  abstract readonly bossName: string;
  hp = 8;
  maxHp = 8;
  dead = false;
  vulnerable = false;
  protected mode = 'intro';
  protected modeUntil = 0;
  protected dir = -1;
  protected dmgThisRest = 0;
  protected wasAir = false;
  private hitUntil = 0;
  private nextStar = 0;

  constructor(
    readonly level: LevelScene,
    x: number,
    y: number,
    texture: string,
  ) {
    super(level, x, y, texture);
    level.add.existing(this);
    level.physics.add.existing(this);
    this.setCollideWorldBounds(true);
    this.setDepth(6);
  }

  get onGround(): boolean {
    return this.body.blocked.down;
  }

  protected setMode(mode: string, duration = 0): void {
    this.mode = mode;
    this.modeUntil = this.level.time.now + duration;
    this.vulnerable = mode === 'tired';
    if (mode === 'tired') this.dmgThisRest = 0;
    this.setAngle(0);
    this.onEnter(mode);
  }

  protected faceplayer(): void {
    this.dir = this.level.player.x < this.x ? -1 : 1;
  }

  protected restIsOver(time: number): boolean {
    if (time > this.nextStar) {
      this.level.stars.explode(1, this.x + Phaser.Math.Between(-20, 20), this.body.top - 6);
      this.nextStar = time + 220;
    }
    return time > this.modeUntil || this.dmgThisRest >= MAX_DAMAGE_PER_REST;
  }

  protected abstract onEnter(mode: string): void;
  protected abstract think(time: number): void;

  /** Returns true if the hit did damage. */
  takeHit(n: number): boolean {
    const now = this.level.time.now;
    if (this.dead || !this.vulnerable || now < this.hitUntil) return false;
    this.hp = Math.max(0, this.hp - n);
    this.dmgThisRest += n;
    this.hitUntil = now + 350;
    this.setTintFill(0xffffff);
    this.level.time.delayedCall(90, () => this.clearTint());
    sfx.bossHit();
    if (this.hp <= 0) this.defeat();
    return true;
  }

  private defeat(): void {
    this.dead = true;
    this.vulnerable = false;
    this.body.setEnable(false);
    sfx.boom();
    this.level.cameras.main.shake(600, 0.02);
    this.level.tweens.add({
      targets: this,
      angle: this.flipX ? 90 : -90,
      alpha: 0,
      y: this.y + 30,
      duration: 1300,
      ease: 'Quad.easeIn',
      onUpdate: () => {
        if (Math.random() < 0.3) this.level.sparks.explode(4, this.x + Phaser.Math.Between(-40, 40), this.y + Phaser.Math.Between(-40, 40));
      },
      onComplete: () => this.setVisible(false),
    });
    this.level.onBossDefeated(this.x, this.y);
  }

  preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);
    if (this.dead) return;
    this.think(this.level.time.now);
    this.setFlipX(this.dir < 0);
    this.wasAir = !this.onGround;
  }
}

export class RobotTurkey extends Boss {
  readonly bossName = 'Robot Turkey';
  private flaps = 0;
  private nextEgg = 0;

  constructor(level: LevelScene, x: number, y: number) {
    super(level, x, y, 'turkey');
    this.body.setSize(72, 96).setOffset(28, 32);
    this.hp = this.maxHp = 8;
    this.setMode('intro', 1400);
    sfx.gobble();
  }

  protected onEnter(mode: string): void {
    this.setTexture(mode === 'tired' ? 'turkey-tired' : 'turkey');
    if (mode === 'windup') {
      this.faceplayer();
      sfx.gobble();
    }
    if (mode === 'flap') this.flaps = 2;
  }

  protected think(time: number): void {
    const b = this.body;
    const p = this.level.player;
    switch (this.mode) {
      case 'intro':
        b.setVelocityX(0);
        if (time > this.modeUntil) this.setMode('strut', 2400);
        break;
      case 'strut':
        this.faceplayer();
        b.setVelocityX(this.dir * 70);
        if (time > this.nextEgg) {
          this.level.throwEgg(this.x + this.dir * 40, this.y - 30, p.x);
          this.nextEgg = time + 1000;
        }
        if (time > this.modeUntil) this.setMode('windup', 700);
        break;
      case 'windup':
        b.setVelocityX(0);
        this.setAngle(Math.sin(time * 0.05) * 6);
        if (time > this.modeUntil) this.setMode('charge', 2600);
        break;
      case 'charge':
        b.setVelocityX(this.dir * 420);
        if (b.blocked.left || b.blocked.right || time > this.modeUntil) {
          this.level.cameras.main.shake(250, 0.012);
          sfx.bonk();
          this.setMode('tired', 3200);
        }
        break;
      case 'tired':
        b.setVelocityX(0);
        if (this.restIsOver(time)) this.setMode('flap');
        break;
      case 'flap':
        if (this.onGround) {
          b.setVelocityX(0);
          if (this.wasAir) {
            this.level.cameras.main.shake(150, 0.01);
            sfx.stomp();
            this.modeUntil = time + 450;
          }
          if (time > this.modeUntil) {
            if (this.flaps > 0) {
              this.flaps--;
              this.faceplayer();
              b.setVelocity(Phaser.Math.Clamp((p.x - this.x) * 1.1, -330, 330), -700);
              sfx.gobble();
            } else {
              this.setMode('strut', 2400);
            }
          }
        }
        break;
    }
  }
}

export class Crocodile extends Boss {
  readonly bossName = 'The Crocodile';
  private cycle = 0;

  constructor(level: LevelScene, x: number, y: number) {
    super(level, x, y, 'bigcroc');
    this.body.setSize(160, 72).setOffset(20, 38);
    this.hp = this.maxHp = 10;
    this.setMode('intro', 1600);
    sfx.roar();
  }

  protected onEnter(mode: string): void {
    this.setTexture(
      mode === 'windup' || mode === 'lunge' ? 'bigcroc-open' : mode === 'tired' ? 'bigcroc-tired' : 'bigcroc',
    );
    const p = this.level.player;
    if (mode === 'windup') {
      this.faceplayer();
      sfx.roar();
    } else if (mode === 'summon') {
      this.cycle++;
      sfx.roar();
      this.level.summonBabies();
    } else if (mode === 'hop') {
      this.cycle++;
      this.faceplayer();
      this.body.setVelocity(Phaser.Math.Clamp((p.x - this.x) * 1.0, -300, 300), -620);
    }
  }

  protected think(time: number): void {
    const b = this.body;
    switch (this.mode) {
      case 'intro':
        b.setVelocityX(0);
        if (time > this.modeUntil) this.setMode('walk', 2200);
        break;
      case 'walk':
        this.faceplayer();
        b.setVelocityX(this.dir * 90);
        if (time > this.modeUntil) this.setMode('windup', 800);
        break;
      case 'windup':
        b.setVelocityX(0);
        this.setAngle(Math.sin(time * 0.05) * 4);
        if (time > this.modeUntil) this.setMode('lunge', 1400);
        break;
      case 'lunge':
        b.setVelocityX(this.dir * 460);
        if (b.blocked.left || b.blocked.right || time > this.modeUntil) {
          this.level.cameras.main.shake(250, 0.012);
          sfx.bonk();
          this.setMode('tired', 3200);
        }
        break;
      case 'tired':
        b.setVelocityX(0);
        if (this.restIsOver(time)) this.setMode(this.cycle % 2 === 0 ? 'summon' : 'hop', 1200);
        break;
      case 'summon':
        b.setVelocityX(0);
        if (time > this.modeUntil) this.setMode('walk', 2200);
        break;
      case 'hop':
        if (this.onGround && this.wasAir) {
          b.setVelocityX(0);
          this.level.cameras.main.shake(200, 0.014);
          sfx.stomp();
          this.setMode('walk', 2000);
        }
        break;
    }
  }
}
