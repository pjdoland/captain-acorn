import Phaser from 'phaser';
import type { LevelScene } from '../scenes/LevelScene';
import type { InputFrame } from '../controls';
import { HERO_INFO, type HeroKind } from '../heroes';
import { sfx } from '../audio';
import { HERO_COLOR } from '../art';
import { textStyle } from '../constants';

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
/** How far a jump can clip a ceiling corner, or miss a ledge top, and still be nudged through. */
const CORNER_FORGIVE = 8;
const LEDGE_FORGIVE = 10;
/** Sneaking switches itself off this long after Cat has gone all the way through a laser. */
const SNEAK_AUTO_OFF_MS = 1000;
/** Standing still this long starts a little fidget (and again every FIDGET_EVERY after that). */
const FIDGET_AFTER = 4000;
const FIDGET_EVERY = 7000;
const FIDGET_MS = 960;

/**
 * The player. One physics body that changes "suit" between Captain Acorn, Captain Bones and Captain Catfood.
 *
 * The physics sprite itself is never drawn. What you see is `look`, a separate image that copies its
 * texture and position every frame, so it can squash and stretch without changing the hitbox.
 */
export class Hero extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;

  kind: HeroKind = 'acorn';
  /** Underwater levels: swimming, scuba gear, no jetpack. */
  underwater = false;
  facing = 1;
  hearts = 3;
  maxHearts = 3;
  fuel = 100;
  sneaking = false;
  jetting = false;
  frozen = false;
  invulnUntil = 0;
  /** Last spot the hero stood on solid ground (for the gentle pit rescue). */
  lastSafe = { x: 0, y: 0 };
  /** When Cat last touched a laser while sneaking. */
  lastLaserTouch = 0;

  readonly look: Phaser.GameObjects.Image;
  private readonly badge: Phaser.GameObjects.Image;
  /** The new hero's badge, popping up over the head on a switch. */
  private readonly kindBadge: Phaser.GameObjects.Image;
  /** The hero's name, shown with the badge on a switch ("Captain Bones!"). */
  private readonly nameTag: Phaser.GameObjects.Text;
  private readonly squash = { x: 1, y: 1 };
  private lookAlpha = 1;
  private nextBubble = 0;
  private platformUntil = 0;
  private knockUntil = 0;
  private hurtPoseUntil = 0;
  private springing = false;
  private bounceGraceUntil = 0;
  private lastShot = 0;
  private lastDig = 0;
  private lastGrounded = 0;
  private jumpBufferedAt = -1000;
  private airborneSince = 0;
  private wasOnGround = true;
  private prevVy = 0;
  private prevVx = 0;
  /** Idle: when the hero started standing still (-1 while not idle), and the blink timer. */
  private idleSince = -1;
  private idling = false;
  private nextBlink = 0;
  private blinkUntil = 0;
  private cheerUntil = 0;
  private readonly badgeRise = { v: 0 };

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
    this.setAlpha(0);
    this.lastSafe = { x, y };
    this.look = level.add.image(x, y + 24, this.texture.key).setOrigin(0.5, 1).setDepth(10);
    this.badge = level.add.image(x, y - 40, 'shh').setDepth(11).setVisible(false);
    this.kindBadge = level.add.image(x, y - 48, `${kind}-badge`).setDepth(11).setVisible(false);
    this.nameTag = level.add.text(x, y - 78, '', textStyle(20)).setOrigin(0.5).setDepth(11).setVisible(false);
    level.events.on('postupdate', this.syncLook, this);
    level.events.once('shutdown', () => level.events.off('postupdate', this.syncLook, this));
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

  /** Visible opacity (the physics sprite itself always stays invisible). */
  setLookAlpha(a: number): void {
    this.lookAlpha = a;
  }

  setKind(kind: HeroKind): void {
    if (kind === this.kind || this.frozen) return;
    this.kind = kind;
    this.sneaking = false;
    this.anims.stop();
    this.setTexture(`${this.skin}-0`);
    this.idleSince = -1;
    this.level.puffs.explode(10, this.x, this.y);
    this.transformFlourish();
    if (kind === 'dog') sfx.bark();
    else if (kind === 'cat') sfx.meow();
    else sfx.chitter();
  }

  /** A quick 250 ms beat on a hero switch: white flash, a scale pop, a spark ring and the hero's badge. */
  private transformFlourish(): void {
    const lv = this.level;
    const tweens = lv.tweens;
    this.look.setTintFill(0xffffff);
    lv.time.delayedCall(110, () => this.look.clearTint());
    tweens.killTweensOf(this.squash);
    this.squash.x = this.squash.y = 0.6;
    tweens.add({ targets: this.squash, x: 1, y: 1, duration: 250, ease: 'Back.easeOut', easeParams: [3.2] });
    const color = HERO_COLOR[this.kind];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const sp = lv.add.image(this.x, this.y + 2, 'spark').setDepth(12).setTint(color, 0xffffff, color, color);
      tweens.add({
        targets: sp,
        x: this.x + Math.cos(a) * 38,
        y: this.y + 2 + Math.sin(a) * 34,
        scale: { from: 1.1, to: 0.2 },
        alpha: { from: 1, to: 0 },
        duration: 300,
        ease: 'Quad.easeOut',
        onComplete: () => sp.destroy(),
      });
    }
    const b = this.kindBadge;
    const rise = this.badgeRise;
    tweens.killTweensOf([b, rise]);
    rise.v = 0;
    b.setTexture(`${this.kind}-badge`).setVisible(true).setAlpha(1).setScale(0);
    tweens.add({ targets: b, scale: 1, duration: 250, ease: 'Back.easeOut' });
    tweens.add({ targets: b, alpha: 0, delay: 650, duration: 300, onComplete: () => b.setVisible(false) });
    tweens.add({ targets: rise, v: 14, delay: 650, duration: 300, ease: 'Quad.easeIn' });
    const tag = this.nameTag;
    tweens.killTweensOf(tag);
    tag.setText(`${HERO_INFO[this.kind].name}!`).setVisible(true).setAlpha(1).setScale(0);
    tweens.add({ targets: tag, scale: 1, duration: 250, ease: 'Back.easeOut' });
    tweens.add({ targets: tag, alpha: 0, delay: 1100, duration: 300, onComplete: () => tag.setVisible(false) });
  }

  /** Show the cheer pose for a while whenever the hero stands still (a win, a rescue). */
  cheer(ms: number): void {
    this.cheerUntil = this.level.clock + ms;
  }

  /** A big squash for a drop-in landing (respawn). */
  dropLanded(): void {
    this.setSquash(1.3, 0.72, 70, 200);
    this.level.landDust(this.x, this.body.bottom, 1);
    // Already landed: don't let the next frame's landing check replace this squash with a small one.
    this.wasOnGround = true;
  }

  tick(time: number, delta: number, inp: InputFrame): void {
    this.jetting = false;
    if (this.frozen) {
      this.idling = false;
      this.idleSince = -1;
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
      this.rememberSafeGround();
    }
    if (onGround && !this.wasOnGround) this.landed();
    this.forgiveCorners();

    // Run
    if (time > this.knockUntil) {
      const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
      const waterSlow = this.underwater ? 0.85 : 1;
      this.setVelocityX(dir * info.speed * waterSlow * (this.sneaking ? 0.65 : 1));
      if (dir !== 0) {
        // A quick turn at speed kicks up a little dust.
        if (onGround && dir !== this.facing && Math.abs(this.prevVx) > 150) this.level.landDust(this.x, b.bottom, 0.4);
        this.facing = dir;
        this.setFlipX(dir < 0);
        if (!onGround) this.forgiveLedge(dir);
      }
    }

    if (this.underwater) {
      this.swim(time, s, inp);
    } else {
      this.jumpAndJet(time, s, inp, onGround);
    }

    // Tap or hold: holding the button keeps Acorn firing and Dog digging (Cat's sneak is a toggle).
    if (inp.powerPressed || (inp.powerHeld && this.kind !== 'cat')) this.usePower(time, inp.jumpHeld, inp.powerPressed);

    // Sneaking turns itself off a moment after Cat is through the laser.
    if (this.sneaking && this.lastLaserTouch > 0 && time - this.lastLaserTouch > SNEAK_AUTO_OFF_MS) {
      this.sneaking = false;
      this.lastLaserTouch = 0;
      sfx.sneak(false);
    }

    this.animate(time, onGround);
    if (time < this.invulnUntil) this.lookAlpha = Math.floor(time / 80) % 2 ? 0.3 : 1;
    else this.lookAlpha = this.sneaking ? 0.55 : 1;

    this.wasOnGround = onGround;
    this.prevVy = b.velocity.y;
    this.prevVx = b.velocity.x;
  }

  private animate(time: number, onGround: boolean): void {
    const b = this.body;
    const moving = Math.abs(b.velocity.x) > 5;
    this.idling = false;
    if (time < this.hurtPoseUntil || !onGround || moving) this.idleSince = -1;
    if (time < this.hurtPoseUntil) {
      this.anims.stop();
      this.setTexture(`${this.skin}-hurt`);
    } else if (!onGround && !(this.underwater && moving)) {
      this.anims.stop();
      this.setTexture(`${this.skin}-${b.velocity.y < -40 ? 'jump' : 'fall'}`);
    } else if (moving) {
      this.anims.play(`${this.skin}-run`, true);
    } else if (time < this.cheerUntil) {
      this.anims.stop();
      this.setTexture(`${this.skin}-cheer`);
    } else {
      this.anims.stop();
      this.setTexture(`${this.skin}-${this.idlePose(time)}`);
    }
  }

  /** Standing still: feet together and breathing, a blink every few seconds, and a fidget after a while. */
  private idlePose(time: number): string {
    this.idling = true;
    if (this.idleSince < 0) {
      this.idleSince = time;
      this.nextBlink = time + Phaser.Math.Between(1500, 3000);
    }
    if (time >= this.nextBlink) {
      this.blinkUntil = time + 120;
      this.nextBlink = time + Phaser.Math.Between(3000, 5000);
    }
    const idleFor = time - this.idleSince;
    if (idleFor > FIDGET_AFTER) {
      const t = (idleFor - FIDGET_AFTER) % FIDGET_EVERY;
      if (t < FIDGET_MS) return Math.floor(t / 160) % 2 ? 'idle' : 'fidget';
    }
    return time < this.blinkUntil ? 'blink' : 'idle';
  }

  /** Copies position, texture and facing onto the visible image, after physics has moved the body. */
  private syncLook(): void {
    const look = this.look;
    if (!this.active) {
      look.setVisible(false);
      this.badge.setVisible(false);
      return;
    }
    const time = this.level.clock;
    // Cat tiptoes while sneaking: a small quick bob as she walks.
    const tiptoe = this.sneaking && this.onGround && Math.abs(this.body.velocity.x) > 5 ? -Math.abs(Math.sin(time / 90)) * 3 : 0;
    // Standing still, the hero breathes: a slow, gentle squash and stretch.
    const breath = this.idling ? Math.sin(time / 420) * 0.025 : 0;
    look
      .setVisible(this.visible)
      .setTexture(this.texture.key, this.frame.name)
      .setFlipX(this.flipX)
      .setPosition(this.x, this.y + 24 + tiptoe)
      .setScale(this.squash.x * (1 - breath * 0.6), this.squash.y * (1 + breath))
      .setAngle(this.angle)
      .setAlpha(this.lookAlpha);
    this.badge
      .setVisible(this.visible && this.sneaking)
      .setPosition(this.x + this.facing * 10, this.y - 38 + Math.sin(time / 200) * 2);
    if (this.kindBadge.visible) this.kindBadge.setPosition(this.x, this.y - 48 - this.badgeRise.v);
    if (this.nameTag.visible) this.nameTag.setPosition(this.x, this.y - 74 - this.badgeRise.v);
  }

  /** Squash on landing (harder landings squash more), with a puff of dust. */
  private landed(): void {
    const k = Phaser.Math.Clamp(this.prevVy / 900, 0.25, 1);
    this.setSquash(1 + 0.22 * k, 1 - 0.2 * k, 70, 120);
    this.level.landDust(this.x, this.body.bottom, k);
  }

  private setSquash(sx: number, sy: number, inMs: number, outMs: number): void {
    const tweens = this.level.tweens;
    tweens.killTweensOf(this.squash);
    this.squash.x = 1;
    this.squash.y = 1;
    tweens.chain({
      targets: this.squash,
      tweens: [
        { x: sx, y: sy, duration: inMs, ease: 'Quad.easeOut' },
        { x: 1, y: 1, duration: outMs, ease: 'Back.easeOut' },
      ],
    });
  }

  /**
   * Remember where we last stood on solid ground with over a tile of floor on both sides,
   * so a pit rescue doesn't drop the hero right back on the edge he fell from.
   */
  private rememberSafeGround(): void {
    const b = this.body;
    if (!b.blocked.down) return;
    const L = this.level.layer;
    const solidAt = (x: number) => !!L.getTileAtWorldXY(x, b.bottom + 4)?.collides;
    if (solidAt(b.left - 40) && solidAt(b.left + 1) && solidAt(b.right - 1) && solidAt(b.right + 40)) {
      this.lastSafe = { x: this.x, y: this.y - 4 };
    }
  }

  /** Clipping a ceiling corner by a few pixels while rising slides you past it instead of stopping you. */
  private forgiveCorners(): void {
    const b = this.body;
    if (!b.blocked.up || this.prevVy > -120) return;
    const L = this.level.layer;
    const solid = (t: Phaser.Tilemaps.Tile | null) => !!t && t.collideDown;
    const lt = L.getTileAtWorldXY(b.left + 1, b.top - 2);
    const rt = L.getTileAtWorldXY(b.right - 1, b.top - 2);
    let shift = 0;
    if (solid(lt) && !solid(rt)) shift = lt!.pixelX + lt!.width - b.left + 1;
    else if (solid(rt) && !solid(lt)) shift = -(b.right - rt!.pixelX + 1);
    if (shift !== 0 && Math.abs(shift) <= CORNER_FORGIVE + 1) {
      this.x += shift;
      b.velocity.y = this.prevVy;
    }
  }

  /** Just missing a ledge's top while jumping toward it pops you up onto it. */
  private forgiveLedge(dir: number): void {
    const b = this.body;
    if (!(dir > 0 ? b.blocked.right : b.blocked.left) || b.velocity.y < -200) return;
    const L = this.level.layer;
    const fx = dir > 0 ? b.right + 2 : b.left - 2;
    const wall = L.getTileAtWorldXY(fx, b.bottom - 2);
    if (!wall || !wall.collides || !wall.collideUp) return;
    const ledgeTop = wall.pixelY;
    const above = L.getTileAtWorldXY(fx, ledgeTop - 4);
    const overhead = L.getTileAtWorldXY(fx, ledgeTop - b.height + 2);
    const miss = b.bottom - ledgeTop;
    if (miss > 0 && miss <= LEDGE_FORGIVE && !above?.collides && !overhead?.collides) {
      this.y -= miss + 1;
      this.x += dir * 3;
      if (b.velocity.y > 0) b.velocity.y = 0;
    }
  }

  /** Underwater: tap jump for a stroke, hold to keep rising, let go to sink slowly. */
  private swim(time: number, s: number, inp: InputFrame): void {
    const b = this.body;
    if (inp.jumpPressed && time > this.knockUntil) {
      b.setVelocityY(SWIM_STROKE);
      sfx.swim();
      this.level.bubbles.explode(3, this.x + this.facing * 14, this.y - 8);
      this.setSquash(0.9, 1.12, 80, 140);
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
      this.setSquash(0.86, 1.16, 80, 160);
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

  private usePower(time: number, upHeld = false, pressed = true): void {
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
          this.level.dig(this, upHeld, pressed);
        }
        break;
      case 'cat':
        this.sneaking = !this.sneaking;
        this.lastLaserTouch = 0;
        sfx.sneak(this.sneaking);
        break;
    }
  }

  /** Bounce upward (after a stomp or a trampoline) without the short-hop cut. */
  bounce(vy: number): void {
    // Water slows everything down, so bounces are gentler underwater.
    this.setVelocityY(this.underwater ? vy * 0.6 : vy);
    this.springing = true;
    this.platformUntil = 0;
    this.airborneSince = this.level.clock;
    // Right after a bounce the hero can still overlap the enemy it bounced on; don't count that as a hit.
    this.bounceGraceUntil = this.level.clock + 250;
    this.setSquash(0.82, 1.2, 70, 180);
  }

  /** Returns true if the hit landed. */
  hurt(fromX: number): boolean {
    const now = this.level.clock;
    // Sneaking only gets Cat past lasers; enemies can still hurt her.
    if (now < this.invulnUntil || now < this.bounceGraceUntil || this.frozen) return false;
    this.hearts--;
    this.invulnUntil = now + this.level.diff.invulnMs;
    this.knockUntil = now + 300;
    this.hurtPoseUntil = now + 350;
    const dir = this.x < fromX ? -1 : 1;
    this.setVelocity(dir * 260, this.underwater ? -320 * WATER_KNOCK_UP : -320);
    sfx.hurt();
    this.look.setTintFill(0xff6b6b);
    this.level.time.delayedCall(120, () => this.look.clearTint());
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
    // Sync the body to the new position now, so body.bottom is right before the next physics step.
    this.body.reset(x, y);
    this.springing = false;
    this.wasOnGround = false;
    this.invulnUntil = this.level.clock + this.level.diff.invulnMs;
  }
}
