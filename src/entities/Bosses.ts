import Phaser from 'phaser';
import type { LevelScene } from '../scenes/LevelScene';
import { sfx } from '../audio';
import { TURKEY_FEATHERS, FEATHER_COLORS } from '../art';
import { SHARK_TEETH } from '../artWorlds';

/** How long a shot feather or tooth takes to grow back (one at a time). */
const FEATHER_REGROW_MS = 1200;
const TOOTH_REGROW_MS = 1500;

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
  /** A bouncing "bonk here" arrow over the boss while it can be hurt. */
  private readonly arrow: Phaser.GameObjects.Image;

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
    this.arrow = level.add.image(x, y, 'bonk-arrow').setDepth(12).setVisible(false);
  }

  get onGround(): boolean {
    return this.body.blocked.down;
  }

  /** Difficulty: speed multiplier for boss movement. */
  protected get spd(): number {
    return this.level.diff.bossSpeed;
  }

  /** Difficulty: how long the boss stays dizzy. */
  protected get restMs(): number {
    return this.level.diff.bossRestMs;
  }

  /** Difficulty: scale a time between shots. */
  protected shotGap(ms: number): number {
    return ms * this.level.diff.shotDelay;
  }

  protected setHp(base: number): void {
    this.hp = this.maxHp = Math.round(base * this.level.diff.bossHp);
  }

  protected setMode(mode: string, duration = 0): void {
    this.mode = mode;
    this.modeUntil = this.level.clock + duration;
    const wasVulnerable = this.vulnerable;
    this.vulnerable = mode === 'tired';
    if (mode === 'tired') this.dmgThisRest = 0;
    if (this.vulnerable && !wasVulnerable) sfx.now();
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
    const now = this.level.clock;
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
    const show = this.vulnerable && !this.dead;
    this.arrow.setVisible(show);
    if (show) this.arrow.setPosition(this.x, this.body.top - 34 - Math.abs(Math.sin(this.level.clock / 160)) * 14);
    if (this.dead) return;
    this.think(this.level.clock);
    this.setFlipX(this.dir < 0);
    this.wasAir = !this.onGround;
  }
}

export class RobotTurkey extends Boss {
  readonly bossName = 'Robot Turkey';
  private flaps = 0;
  /** Tail feathers left to shoot. They regrow one at a time. */
  private feathers = TURKEY_FEATHERS;
  private nextShot = 0;
  private nextRegrow = 0;

  constructor(level: LevelScene, x: number, y: number) {
    super(level, x, y, `turkey-${TURKEY_FEATHERS}`);
    this.body.setSize(72, 96).setOffset(28, 32);
    this.setHp(8);
    this.setMode('intro', 1400);
    sfx.gobble();
  }

  /** Texture shows the current tail: missing feathers have been shot. */
  private refresh(): void {
    this.setTexture(`turkey${this.mode === 'tired' ? '-tired' : ''}-${this.feathers}`);
  }

  /** Shoot one tail feather in the given direction (radians). */
  private shootFeather(time: number, angle: number): void {
    if (this.feathers <= 0) return;
    this.feathers--;
    const fx = this.x - this.dir * 14;
    const fy = this.y - 34;
    const color = this.feathers % FEATHER_COLORS.length;
    this.level.fireProjectile(`feather-${color}`, fx, fy, fx + Math.cos(angle) * 100, fy + Math.sin(angle) * 100, 260);
    this.nextRegrow = time + FEATHER_REGROW_MS;
    this.refresh();
    sfx.feather();
  }

  private angleToPlayer(): number {
    const p = this.level.player;
    return Phaser.Math.Angle.Between(this.x - this.dir * 14, this.y - 34, p.x, p.y);
  }

  protected onEnter(mode: string): void {
    this.refresh();
    if (mode === 'strut') this.nextShot = this.level.clock + 500;
    if (mode === 'windup') {
      this.faceplayer();
      sfx.gobble();
    }
    if (mode === 'flap') this.flaps = 2;
  }

  protected think(time: number): void {
    const b = this.body;
    const p = this.level.player;
    if (this.feathers < TURKEY_FEATHERS && time > this.nextRegrow) {
      this.feathers++;
      this.nextRegrow = time + FEATHER_REGROW_MS;
      this.refresh();
      this.level.sparks.explode(3, this.x - this.dir * 14, this.y - 50);
    }
    switch (this.mode) {
      case 'intro':
        b.setVelocityX(0);
        if (time > this.modeUntil) this.setMode('strut', 2400);
        break;
      case 'strut':
        this.faceplayer();
        b.setVelocityX(this.dir * 70 * this.spd);
        if (time > this.nextShot && this.feathers > 0) {
          this.shootFeather(time, this.angleToPlayer());
          this.nextShot = time + this.shotGap(900);
        }
        if (time > this.modeUntil) this.setMode('windup', 700);
        break;
      case 'windup':
        b.setVelocityX(0);
        this.setAngle(Math.sin(time * 0.05) * 6);
        if (time > this.modeUntil) this.setMode('charge', 2600);
        break;
      case 'charge':
        b.setVelocityX(this.dir * 420 * this.spd);
        if (b.blocked.left || b.blocked.right || time > this.modeUntil) {
          this.level.cameras.main.shake(250, 0.012);
          sfx.bonk();
          this.setMode('tired', this.restMs);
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
            // Landing shakes loose a spread of three feathers.
            this.faceplayer();
            const a = this.angleToPlayer();
            for (const spread of [-0.3, 0, 0.3]) this.shootFeather(time, a + spread);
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
    this.setHp(10);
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
      this.level.summon('croc');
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
        b.setVelocityX(this.dir * 90 * this.spd);
        if (time > this.modeUntil) this.setMode('windup', 800);
        break;
      case 'windup':
        b.setVelocityX(0);
        this.setAngle(Math.sin(time * 0.05) * 4);
        if (time > this.modeUntil) this.setMode('lunge', 1400);
        break;
      case 'lunge':
        b.setVelocityX(this.dir * 460 * this.spd);
        if (b.blocked.left || b.blocked.right || time > this.modeUntil) {
          this.level.cameras.main.shake(250, 0.012);
          sfx.bonk();
          this.setMode('tired', this.restMs);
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

/** World 3 boss. Swims back and forth, charges at the hero, and sinks to the sea floor dizzy after a bonk. */
export class RoboShark extends Boss {
  readonly bossName = 'Robo Shark';
  private cycle = 0;
  private readonly cruiseY: number;
  /** Top teeth left to shoot. They regrow one at a time. */
  private teeth = SHARK_TEETH;
  private nextShot = 0;
  private nextRegrow = 0;

  constructor(level: LevelScene, x: number, y: number) {
    super(level, x, y, `shark-normal-${SHARK_TEETH}`);
    this.body.setSize(150, 50).setOffset(25, 26);
    this.body.setAllowGravity(false);
    // When dizzy it sinks gently (world gravity 1300 minus 1000).
    this.body.setGravityY(-1000);
    this.cruiseY = y;
    this.setHp(10);
    this.setMode('intro', 1600);
    sfx.chomp();
  }

  /** Texture shows the current teeth: missing ones have been shot. */
  private refresh(): void {
    const look = this.mode === 'aim' || this.mode === 'charge' ? 'open' : this.mode === 'tired' ? 'tired' : 'normal';
    this.setTexture(`shark-${look}-${this.teeth}`);
  }

  private shootTooth(time: number): void {
    if (this.teeth <= 0) return;
    this.teeth--;
    const p = this.level.player;
    this.level.fireProjectile('tooth', this.x + this.dir * 80, this.y + 10, p.x, p.y, 300);
    this.nextRegrow = time + TOOTH_REGROW_MS;
    this.refresh();
    sfx.chomp();
  }

  protected onEnter(mode: string): void {
    this.refresh();
    if (mode === 'cruise') this.nextShot = this.level.clock + 700;
    this.body.setAllowGravity(mode === 'tired');
    const p = this.level.player;
    if (mode === 'aim') {
      this.faceplayer();
      sfx.chomp();
    } else if (mode === 'charge') {
      const a = Phaser.Math.Angle.Between(this.x, this.y, p.x, p.y);
      this.body.setVelocity(Math.cos(a) * 430 * this.spd, Math.sin(a) * 430 * this.spd);
      this.dir = Math.cos(a) < 0 ? -1 : 1;
    } else if (mode === 'summon') {
      this.level.summon('fish');
    }
  }

  protected think(time: number): void {
    const b = this.body;
    const bob = Math.sin(time / 300) * 20;
    if (this.teeth < SHARK_TEETH && time > this.nextRegrow) {
      this.teeth++;
      this.nextRegrow = time + TOOTH_REGROW_MS;
      this.refresh();
    }
    switch (this.mode) {
      case 'intro':
        b.setVelocity(0, bob);
        if (time > this.modeUntil) this.setMode('cruise', 2600);
        break;
      case 'cruise':
        if (b.blocked.left) this.dir = 1;
        else if (b.blocked.right) this.dir = -1;
        b.setVelocity(this.dir * 120 * this.spd, (this.cruiseY - this.y) * 1.5 + bob);
        // Only shoots when facing the hero, so teeth come out of its mouth toward them.
        if (time > this.nextShot && this.teeth > 0 && Math.sign(this.level.player.x - this.x) === this.dir) {
          this.shootTooth(time);
          this.nextShot = time + this.shotGap(1100);
        }
        if (time > this.modeUntil) this.setMode('aim', 700);
        break;
      case 'aim':
        b.setVelocity(0, 0);
        this.setAngle(Math.sin(time * 0.05) * 5);
        if (time > this.modeUntil) this.setMode('charge', 1500);
        break;
      case 'charge':
        if (b.blocked.left || b.blocked.right || b.blocked.down || b.blocked.up || time > this.modeUntil) {
          this.level.cameras.main.shake(250, 0.012);
          sfx.bonk();
          b.setVelocity(0, 0);
          this.setMode('tired', this.restMs);
        }
        break;
      case 'tired':
        b.setVelocityX(0);
        if (this.restIsOver(time)) this.setMode('rise');
        break;
      case 'rise':
        b.setVelocity(0, -150);
        if (this.y <= this.cruiseY) {
          this.cycle++;
          if (this.cycle % 2 === 0) this.setMode('summon', 1000);
          else this.setMode('cruise', 2600);
        }
        break;
      case 'summon':
        b.setVelocity(0, bob);
        if (time > this.modeUntil) this.setMode('cruise', 2600);
        break;
    }
  }
}

/** World 4 boss. Walks, fires laser orbs from its eyes, pounces, and calls mummies. */
export class RoboSphinx extends Boss {
  readonly bossName = 'Robo Sphinx';
  private cycle = 0;
  private shots = 0;
  private nextShot = 0;

  constructor(level: LevelScene, x: number, y: number) {
    super(level, x, y, 'sphinx');
    this.body.setSize(150, 96).setOffset(20, 44);
    this.setHp(12);
    this.setMode('intro', 1600);
    sfx.roar();
  }

  protected onEnter(mode: string): void {
    this.setTexture(mode === 'glow' || mode === 'fire' ? 'sphinx-glow' : mode === 'tired' ? 'sphinx-tired' : 'sphinx');
    const p = this.level.player;
    if (mode === 'glow') {
      this.faceplayer();
      sfx.charge();
    } else if (mode === 'fire') {
      this.shots = 3;
      this.nextShot = this.level.clock;
    } else if (mode === 'pounce') {
      this.faceplayer();
      this.body.setVelocity(Phaser.Math.Clamp((p.x - this.x) * 1.0, -320, 320), -650);
    } else if (mode === 'summon') {
      sfx.roar();
      this.level.summon('mummy');
    }
  }

  protected think(time: number): void {
    const b = this.body;
    const p = this.level.player;
    switch (this.mode) {
      case 'intro':
        b.setVelocityX(0);
        if (time > this.modeUntil) this.setMode('walk', 2200);
        break;
      case 'walk':
        this.faceplayer();
        b.setVelocityX(this.dir * 70 * this.spd);
        if (time > this.modeUntil) this.setMode('glow', 800);
        break;
      case 'glow':
        b.setVelocityX(0);
        if (time > this.modeUntil) this.setMode('fire');
        break;
      case 'fire':
        b.setVelocityX(0);
        if (this.shots > 0 && time > this.nextShot) {
          this.faceplayer();
          this.level.fireProjectile('orb', this.x + this.dir * 39, this.y - 32, p.x, p.y, 230);
          sfx.zap();
          this.shots--;
          this.nextShot = time + this.shotGap(450);
        } else if (this.shots === 0 && time > this.nextShot) {
          this.setMode('pounce');
        }
        break;
      case 'pounce':
        if (this.onGround && this.wasAir) {
          b.setVelocityX(0);
          this.level.cameras.main.shake(220, 0.014);
          sfx.stomp();
          this.setMode('tired', this.restMs);
        }
        break;
      case 'tired':
        b.setVelocityX(0);
        if (this.restIsOver(time)) {
          this.cycle++;
          if (this.cycle % 2 === 0) this.setMode('summon', 1200);
          else this.setMode('walk', 2200);
        }
        break;
      case 'summon':
        b.setVelocityX(0);
        if (time > this.modeUntil) this.setMode('walk', 2200);
        break;
    }
  }
}
