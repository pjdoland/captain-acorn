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

/** How long the boss waits in its intro while the camera shows it off (LevelScene plays the intro). */
const INTRO_MS = 1700;
/** The wind-up before every shot or charge: squash, blink, then stretch on release. */
export const TELL_MS = 300;
/** How long the "ouch" face shows after a hit. */
const OUCH_MS = 300;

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
  private ouchUntil = 0;
  private ouchShown = false;
  /** Visual-only squash and stretch, applied just for rendering so the physics body never changes size. */
  sqX = 1;
  sqY = 1;
  private sqTween?: Phaser.Tweens.Tween | Phaser.Tweens.TweenChain;
  private savedY = 0;
  /** True while a wind-up squash is showing (released by the next shot, charge or mode change). */
  protected telling = false;
  /** A shot waiting for its wind-up to finish. Dropped if the boss changes mode first. */
  private pendingShot?: { at: number; mode: string; fire: () => void };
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
    level.events.on('prerender', this.beforeRender, this);
    level.events.on('render', this.afterRender, this);
    this.once('destroy', () => {
      level.events.off('prerender', this.beforeRender, this);
      level.events.off('render', this.afterRender, this);
    });
  }

  /** Squash and stretch for drawing only, kept standing on its feet. Undone in afterRender. */
  private beforeRender(): void {
    this.savedY = this.y;
    if (this.sqX === 1 && this.sqY === 1) return;
    this.setScale(this.sqX, this.sqY);
    this.y += (this.height * (1 - this.sqY)) / 2;
  }

  private afterRender(): void {
    if (this.scaleX === 1 && this.scaleY === 1) return;
    this.setScale(1, 1);
    this.y = this.savedY;
  }

  /** Tween the visual squash to (sx, sy). */
  protected squashTo(sx: number, sy: number, duration: number, ease = 'Sine.easeOut'): void {
    this.sqTween?.stop();
    this.sqTween = this.level.tweens.add({ targets: this, sqX: sx, sqY: sy, duration, ease });
  }

  /** Wind up: squash down with a red blink. Released (stretch) by release(). */
  protected anticipate(ms = TELL_MS): void {
    this.telling = true;
    this.squashTo(1.1, 0.9, ms);
    this.setTint(0xff8a8a);
    this.level.time.delayedCall(Math.min(110, ms / 2), () => this.active && !this.dead && this.clearTint());
  }

  /** Let go of a wind-up: a quick stretch, then back to normal. */
  protected release(): void {
    this.telling = false;
    this.sqTween?.stop();
    this.sqTween = this.level.tweens.chain({
      targets: this,
      tweens: [
        { sqX: 0.92, sqY: 1.1, duration: 90, ease: 'Quad.easeOut' },
        { sqX: 1, sqY: 1, duration: 180, ease: 'Sine.easeInOut' },
      ],
    });
  }

  /** Fire a shot after a short wind-up, so the hero can see it coming. */
  protected telegraph(fire: () => void, ms = TELL_MS): void {
    if (this.pendingShot) {
      // Shots closer together than a wind-up: the earlier one goes now.
      const prev = this.pendingShot;
      this.pendingShot = undefined;
      prev.fire();
    }
    this.pendingShot = { at: this.level.clock + ms, mode: this.mode, fire };
    this.anticipate(ms);
  }

  /** Boss intro: a big squash and roar while the camera looks at it. */
  roar(): void {
    this.roarSound();
    this.sqTween?.stop();
    this.sqTween = this.level.tweens.chain({
      targets: this,
      tweens: [
        { sqX: 1.15, sqY: 0.85, duration: 160, ease: 'Sine.easeOut' },
        { sqX: 0.94, sqY: 1.12, duration: 140, ease: 'Quad.easeOut' },
        { sqX: 1.04, sqY: 0.97, duration: 160, ease: 'Sine.easeInOut', yoyo: true, repeat: 1 },
        { sqX: 1, sqY: 1, duration: 140 },
      ],
    });
  }

  protected abstract roarSound(): void;

  /** The texture for the current mode (without the ouch face). */
  protected abstract look(): string;

  /** The ouch-face texture shown for a moment after a hit. */
  protected abstract ouchLook(): string;

  /** Show the right face: the ouch face right after a hit, otherwise the mode's look. */
  protected refresh(): void {
    const ouch = this.level.clock < this.ouchUntil ? this.ouchLook() : '';
    this.ouchShown = ouch !== '' && this.scene.textures.exists(ouch);
    this.setTexture(this.ouchShown ? ouch : this.look());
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
    if (mode !== this.mode) this.pendingShot = undefined;
    if (this.telling) this.release();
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
    this.ouchUntil = now + OUCH_MS;
    this.refresh();
    sfx.bossHit();
    if (this.hp <= 0) this.defeat();
    return true;
  }

  /** Bits that fly off when the boss is beaten (armor plates and bolts, plus feathers, teeth or stone). */
  protected abstract defeatBits(): { key: string; n: number; tint?: number[] }[];

  private defeat(): void {
    this.dead = true;
    this.vulnerable = false;
    this.pendingShot = undefined;
    this.body.setEnable(false);
    sfx.boom();
    this.level.cameras.main.shake(600, 0.02);
    this.level.cameras.main.flash(260, 255, 255, 255);
    this.level.slowMo(500, 0.4);
    for (const bit of [{ key: 'plate-bit', n: 10 }, { key: 'bolt-bit', n: 8 }, ...this.defeatBits()]) {
      if (!this.scene.textures.exists(bit.key)) continue;
      const em = this.level.add
        .particles(this.x, this.y - 10, bit.key, {
          emitting: false,
          lifespan: 1300,
          speed: { min: 160, max: 360 },
          angle: { min: 200, max: 340 },
          gravityY: 700,
          rotate: { start: 0, end: Phaser.Math.Between(-540, 540) },
          scale: { start: 1.3, end: 0.9 },
          alpha: { start: 1, end: 0, ease: 'Quad.easeIn' },
          ...(bit.tint ? { tint: bit.tint } : {}),
        })
        .setDepth(21);
      em.explode(bit.n);
      this.level.time.delayedCall(2000, () => em.destroy());
    }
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
    const now = this.level.clock;
    const show = this.vulnerable && !this.dead;
    this.arrow.setVisible(show);
    if (show) this.arrow.setPosition(this.x, this.body.top - 34 - Math.abs(Math.sin(now / 160)) * 14);
    if (this.ouchShown && now >= this.ouchUntil) this.refresh();
    if (this.dead) return;
    const shot = this.pendingShot;
    if (shot && now >= shot.at) {
      this.pendingShot = undefined;
      if (shot.mode === this.mode) shot.fire();
      if (this.telling) this.release();
    }
    this.think(now);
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
    this.setMode('intro', INTRO_MS);
  }

  protected roarSound(): void {
    sfx.gobble();
  }

  /** Texture shows the current tail: missing feathers have been shot. */
  protected look(): string {
    return `turkey${this.mode === 'tired' ? '-tired' : ''}-${this.feathers}`;
  }

  protected ouchLook(): string {
    return `turkey-ouch-${this.feathers}`;
  }

  protected defeatBits(): { key: string; n: number; tint?: number[] }[] {
    return [{ key: 'feather-bit', n: 12, tint: FEATHER_COLORS.map((c) => parseInt(c.slice(1), 16)) }];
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
          this.telegraph(() => this.shootFeather(this.level.clock, this.angleToPlayer()));
          this.nextShot = time + this.shotGap(900);
        }
        if (time > this.modeUntil) this.setMode('windup', 700);
        break;
      case 'windup':
        b.setVelocityX(0);
        this.setAngle(Math.sin(time * 0.05) * 6);
        if (!this.telling && time > this.modeUntil - TELL_MS) this.anticipate();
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
        if (this.restIsOver(time)) this.setMode('flap', TELL_MS);
        break;
      case 'flap':
        if (this.onGround) {
          b.setVelocityX(0);
          if (this.wasAir) {
            this.level.cameras.main.shake(150, 0.01);
            sfx.stomp();
            // Room for the feather wind-up, then the next jump's wind-up.
            this.modeUntil = time + 2 * TELL_MS + 50;
            // Landing shakes loose a spread of three feathers (after a wind-up).
            this.faceplayer();
            this.telegraph(() => {
              const a = this.angleToPlayer();
              for (const spread of [-0.3, 0, 0.3]) this.shootFeather(this.level.clock, a + spread);
            });
          }
          if (this.flaps > 0 && !this.telling && time > this.modeUntil - TELL_MS) this.anticipate();
          if (time > this.modeUntil) {
            if (this.flaps > 0) {
              this.flaps--;
              this.faceplayer();
              if (this.telling) this.release();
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
    this.setMode('intro', INTRO_MS);
  }

  protected roarSound(): void {
    sfx.roar();
  }

  protected look(): string {
    const m = this.mode;
    return m === 'windup' || m === 'lunge' ? 'bigcroc-open' : m === 'tired' ? 'bigcroc-tired' : 'bigcroc';
  }

  protected ouchLook(): string {
    return 'bigcroc-ouch';
  }

  protected defeatBits(): { key: string; n: number; tint?: number[] }[] {
    return [{ key: 'tooth-bit', n: 10 }];
  }

  protected onEnter(mode: string): void {
    this.refresh();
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
        if (!this.telling && time > this.modeUntil - TELL_MS) this.anticipate();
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
        if (this.restIsOver(time)) {
          if (this.cycle % 2 === 0) this.setMode('summon', 1200);
          else this.setMode('crouch', TELL_MS);
        }
        break;
      case 'crouch':
        // Wind-up before the hop.
        b.setVelocityX(0);
        if (!this.telling) this.anticipate();
        if (time > this.modeUntil) this.setMode('hop', 1200);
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
    this.setMode('intro', INTRO_MS);
  }

  protected roarSound(): void {
    sfx.chomp();
  }

  /** Texture shows the current teeth: missing ones have been shot. */
  protected look(): string {
    const look = this.mode === 'aim' || this.mode === 'charge' ? 'open' : this.mode === 'tired' ? 'tired' : 'normal';
    return `shark-${look}-${this.teeth}`;
  }

  protected ouchLook(): string {
    return 'shark-ouch';
  }

  protected defeatBits(): { key: string; n: number; tint?: number[] }[] {
    return [{ key: 'tooth-bit', n: 10 }];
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
          this.telegraph(() => this.shootTooth(this.level.clock));
          this.nextShot = time + this.shotGap(1100);
        }
        if (time > this.modeUntil) this.setMode('aim', 700);
        break;
      case 'aim':
        b.setVelocity(0, 0);
        this.setAngle(Math.sin(time * 0.05) * 5);
        if (!this.telling && time > this.modeUntil - TELL_MS) this.anticipate();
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
    this.setMode('intro', INTRO_MS);
  }

  protected roarSound(): void {
    sfx.roar();
  }

  protected look(): string {
    const m = this.mode;
    // The mouth opens while it fires.
    return m === 'glow' ? 'sphinx-glow' : m === 'fire' ? 'sphinx-fire' : m === 'tired' ? 'sphinx-tired' : 'sphinx';
  }

  protected ouchLook(): string {
    return 'sphinx-ouch';
  }

  protected defeatBits(): { key: string; n: number; tint?: number[] }[] {
    return [{ key: 'rock-bit', n: 12 }];
  }

  protected onEnter(mode: string): void {
    this.refresh();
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
          const gap = this.shotGap(450);
          this.telegraph(() => {
            const pl = this.level.player;
            this.faceplayer();
            this.level.fireProjectile('orb', this.x + this.dir * 39, this.y - 32, pl.x, pl.y, 230);
            sfx.zap();
          }, Math.min(TELL_MS, gap - 40));
          this.shots--;
          this.nextShot = time + gap;
        } else if (this.shots === 0 && time > this.nextShot && !this.telling) {
          // Wind up, then pounce.
          this.telegraph(() => this.setMode('pounce'));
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
