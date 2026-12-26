import Phaser from 'phaser';
import type { LevelScene } from '../scenes/LevelScene';
import type { InputFrame } from '../controls';
import { HERO_INFO, type HeroKind } from '../heroes';
import { sfx } from '../audio';

const JET_THRUST = 2700;
const JET_MAX_UP = -300;
const FUEL_DRAIN = 40;
const FUEL_REGEN = 60;
// Underwater: gravity is mostly cancelled so heroes sink slowly, and jump swims upward.
const WATER_GRAVITY_CANCEL = -1000;
const SWIM_STROKE = -280;
const SWIM_RISE_ACCEL = 900;
const SWIM_MAX_UP = -200;
const SINK_MAX = 140;
/** Upward knockback is scaled down underwater, where gravity is much weaker. */
const WATER_KNOCK_UP = 0.3;

/**
 * The player. One physics body that changes "suit" between Captain Acorn, Robo Dog and Robo Cat.
 */
export class Hero extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;

  kind: HeroKind = 'acorn';
  /** Underwater levels: swimming, scuba gear, no jetpack. */
  underwater = false;
  private nextBubble = 0;
  private platformUntil = 0;
  facing = 1;
  hearts = 3;
  maxHearts = 3;
  fuel = 100;
  sneaking = false;
  jetting = false;
  frozen = false;

  invulnUntil = 0;
  private knockUntil = 0;
  private springing = false;
  private bounceGraceUntil = 0;
  private lastShot = 0;
  private lastDig = 0;
  private lastGrounded = 0;
  private jumpBufferedAt = -1000;
  private airborneSince = 0;

  constructor(
    readonly level: LevelScene,
    x: number,
    y: number,
    kind: HeroKind,
  ) {
    super(level, x, y, `${kind}-0`);
    level.add.existing(this);
    level.physics.add.existing(this);
    this.kind = kind;
    this.maxHearts = this.hearts = level.diff.maxHearts;
    this.underwater = !!level.def.water;
    this.setTexture(`${this.skin}-0`);
    if (this.underwater) this.body.setGravityY(WATER_GRAVITY_CANCEL);
    this.body.setSize(22, 36).setOffset(13, 12);
    this.body.setMaxVelocity(500, 900);
    this.setCollideWorldBounds(true);
    this.setDepth(10);
  }

  /** Texture prefix: scuba gear underwater. */
  get skin(): string {
    return this.underwater ? `${this.kind}-scuba` : this.kind;
  }

  get onGround(): boolean {
    // blocked.down only: touching.down is also set by overlap-only objects (pickups, checkpoint columns),
    // which would allow mid-air jumps. Standing on a moving platform (seesaw) is reported separately.
    return this.body.blocked.down || (this.level.clock < this.platformUntil && this.body.velocity.y >= 0);
  }

  /** Called each frame the hero stands on a platform object (like a seesaw), so it counts as ground. */
  standOnPlatform(): void {
    this.platformUntil = this.level.clock + 60;
  }

  setKind(kind: HeroKind): void {
    if (kind === this.kind || this.frozen) return;
    this.kind = kind;
    this.sneaking = false;
    this.anims.stop();
    this.setTexture(`${this.skin}-0`);
    this.level.puffs.explode(10, this.x, this.y);
    if (kind === 'dog') sfx.bark();
    else if (kind === 'cat') sfx.meow();
    else sfx.chitter();
  }

  tick(time: number, delta: number, inp: InputFrame): void {
    this.jetting = false;
    if (this.frozen) {
      this.setVelocityX(0);
      return;
    }
    const b = this.body;
    const s = Math.min(delta, 50) / 1000;
    const onGround = this.onGround;
    const info = HERO_INFO[this.kind];

    // A bounce keeps its full height until it reaches the top.
    // (Don't also end it on onGround: the frame a bounce starts, the hero is still standing.)
    if (this.springing && b.velocity.y >= 0) this.springing = false;

    if (onGround) {
      this.lastGrounded = time;
      this.airborneSince = time;
      this.fuel = Math.min(100, this.fuel + FUEL_REGEN * s);
    }

    // Run
    if (time > this.knockUntil) {
      const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
      const waterSlow = this.underwater ? 0.85 : 1;
      this.setVelocityX(dir * info.speed * waterSlow * (this.sneaking ? 0.65 : 1));
      if (dir !== 0) {
        this.facing = dir;
        this.setFlipX(dir < 0);
      }
    }

    if (this.underwater) {
      this.swim(time, s, inp);
    } else {
      this.jumpAndJet(time, s, inp, onGround);
    }

    if (inp.powerPressed) this.usePower(time, inp.jumpHeld);

    // Animation
    if (!onGround && !(this.underwater && Math.abs(b.velocity.x) > 5)) {
      this.anims.stop();
      this.setTexture(`${this.skin}-1`);
    } else if (Math.abs(b.velocity.x) > 5) {
      this.anims.play(`${this.skin}-run`, true);
    } else {
      this.anims.stop();
      this.setTexture(`${this.skin}-0`);
    }

    if (time < this.invulnUntil) this.setAlpha(Math.floor(time / 80) % 2 ? 0.3 : 1);
    else this.setAlpha(this.sneaking ? 0.45 : 1);
  }

  /** Underwater: tap jump for a stroke, hold to keep rising, let go to sink slowly. */
  private swim(time: number, s: number, inp: InputFrame): void {
    const b = this.body;
    if (inp.jumpPressed && time > this.knockUntil) {
      b.setVelocityY(SWIM_STROKE);
      sfx.swim();
      this.level.bubbles.explode(3, this.x + this.facing * 14, this.y - 8);
    } else if (inp.jumpHeld && time > this.knockUntil && !this.springing) {
      b.velocity.y = Math.max(b.velocity.y - SWIM_RISE_ACCEL * s, SWIM_MAX_UP);
    }
    if (b.velocity.y > SINK_MAX) b.velocity.y = SINK_MAX;
    if (time > this.nextBubble) {
      this.level.bubbles.explode(1, this.x + this.facing * 14, this.y - 10);
      this.nextBubble = time + 600;
    }
  }

  private jumpAndJet(time: number, s: number, inp: InputFrame, onGround: boolean): void {
    const b = this.body;
    const info = HERO_INFO[this.kind];
    // Jump (with a little "coyote time" and input buffering so it feels forgiving)
    if (inp.jumpPressed) this.jumpBufferedAt = time;
    const canJump = time - this.lastGrounded < 110;
    if (time - this.jumpBufferedAt < 130 && canJump) {
      this.setVelocityY(-info.jump);
      this.platformUntil = 0;
      this.jumpBufferedAt = -1000;
      this.lastGrounded = -1000;
      this.airborneSince = time;
      sfx.jump();
    }
    // Let go of jump early for a short hop
    if (!inp.jumpHeld && b.velocity.y < -260 && !this.springing) this.setVelocityY(-260);

    // Captain Acorn's jetpack: keep holding jump in the air
    if (
      this.kind === 'acorn' &&
      !onGround &&
      inp.jumpHeld &&
      this.fuel > 0 &&
      time - this.airborneSince > 200 &&
      !this.springing
    ) {
      b.velocity.y = Math.max(b.velocity.y - JET_THRUST * s, JET_MAX_UP);
      this.fuel = Math.max(0, this.fuel - FUEL_DRAIN * s);
      this.jetting = true;
    }
  }

  private usePower(time: number, upHeld = false): void {
    switch (this.kind) {
      case 'acorn':
        if (time - this.lastShot > 250) {
          this.lastShot = time;
          this.level.shootAcorn(this.x + this.facing * 10, this.y + 7, this.facing);
          sfx.shoot();
        }
        break;
      case 'dog':
        if (time - this.lastDig > 180) {
          this.lastDig = time;
          this.level.dig(this, upHeld);
        }
        break;
      case 'cat':
        this.sneaking = !this.sneaking;
        sfx.sneak(this.sneaking);
        break;
    }
  }

  /** Bounce upward (after a stomp or a trampoline) without the short-hop cut. */
  bounce(vy: number): void {
    // Water slows everything down, so bounces are gentler underwater.
    this.setVelocityY(this.underwater ? vy * 0.6 : vy);
    this.springing = true;
    this.airborneSince = this.level.clock;
    // Right after a bounce the hero can still overlap the enemy it bounced on; don't count that as a hit.
    this.bounceGraceUntil = this.level.clock + 250;
  }

  /** Returns true if the hit landed. */
  hurt(fromX: number): boolean {
    const now = this.level.clock;
    // Sneaking only gets Cat past lasers; enemies can still hurt her.
    if (now < this.invulnUntil || now < this.bounceGraceUntil || this.frozen) return false;
    this.hearts--;
    this.invulnUntil = now + this.level.diff.invulnMs;
    this.knockUntil = now + 300;
    const dir = this.x < fromX ? -1 : 1;
    this.setVelocity(dir * 260, this.underwater ? -320 * WATER_KNOCK_UP : -320);
    sfx.hurt();
    this.level.cameras.main.shake(120, 0.006);
    if (this.hearts <= 0) this.level.playerOutOfHearts();
    return true;
  }

  /** Shoved back by a laser: no damage, just can't pass. */
  pushBack(fromX: number): void {
    const now = this.level.clock;
    this.knockUntil = now + 250;
    const dir = this.x < fromX ? -1 : 1;
    this.setVelocity(dir * 300, this.underwater ? -200 * WATER_KNOCK_UP : -200);
  }

  revive(x: number, y: number): void {
    this.setPosition(x, y);
    this.setVelocity(0, 0);
    this.frozen = false;
    this.setVisible(true);
    this.body.setEnable(true);
    this.springing = false;
    this.invulnUntil = this.level.clock + this.level.diff.invulnMs;
  }
}
