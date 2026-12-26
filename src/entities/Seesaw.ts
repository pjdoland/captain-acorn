import Phaser from 'phaser';
import type { LevelScene } from '../scenes/LevelScene';
import { SEESAW_CHAINS } from '../levels';
import { sfx } from '../audio';

const HALF = 82;
const TILT = 0.2;

/**
 * A playground seesaw the hero can stand on. Landing on the raised end flips it: that end goes down
 * and the other end swings up, launching what sits on it (a bundle of golden chains the first time,
 * and any enemy standing there).
 *
 * The plank is drawn rotated; for physics each half is a flat, one-way static platform at the
 * height of the middle of that half, moved whenever the seesaw flips.
 */
export class Seesaw {
  /** Which end is up: -1 = left, 1 = right. */
  private up: -1 | 1 = -1;
  private readonly plank: Phaser.GameObjects.Image;
  private readonly bundle: Phaser.GameObjects.Image[] = [];
  readonly halves: { side: -1 | 1; zone: Phaser.GameObjects.Zone }[] = [];
  private loaded = true;
  private lastStand = -1000;
  private lastFlip = -1000;
  private readonly pivotY: number;

  constructor(
    private level: LevelScene,
    readonly cx: number,
    floor: number,
  ) {
    this.pivotY = floor - 30;
    level.add.image(cx, floor - 18, 'seesaw-base').setDepth(3);
    this.plank = level.add.image(cx, this.pivotY, 'seesaw-plank').setOrigin(0.5, 22 / 30).setDepth(4);
    this.plank.setRotation(this.rotationFor(this.up));
    for (const side of [-1, 1] as const) {
      const zone = level.add.zone(cx + side * (HALF / 2), this.pivotY, HALF - 4, 10);
      level.physics.add.existing(zone, true);
      this.halves.push({ side, zone });
    }
    // The chain bundle waits on the low end.
    for (let i = 0; i < SEESAW_CHAINS; i++) this.bundle.push(level.add.image(0, 0, 'chain').setDepth(5).setScale(0.8));
    this.layout();
  }

  /** Rotation that puts the `up` end in the air (positive rotation lifts the left end). */
  private rotationFor(up: -1 | 1): number {
    return -TILT * up;
  }

  /** Height of the plank's top surface at horizontal offset dx from the pivot. */
  private surfaceY(dx: number): number {
    return this.pivotY - 6 + Math.sin(this.plank.rotation) * dx;
  }

  private layout(): void {
    for (const { side, zone } of this.halves) {
      const dx = side * (HALF / 2);
      zone.setPosition(this.cx + dx, this.surfaceY(dx) + 5);
      (zone.body as Phaser.Physics.Arcade.StaticBody).updateFromGameObject();
    }
    const lowEnd = -this.up;
    this.bundle.forEach((b, i) => {
      const dx = lowEnd * (HALF - 16 - i * 10);
      b.setPosition(this.cx + dx, this.surfaceY(dx) - 12 - (i === 1 ? 6 : 0)).setVisible(this.loaded);
    });
  }

  /** Only collide when the hero comes down onto the plank from above (one-way). */
  canLand(heroBody: Phaser.Physics.Arcade.Body, zone: Phaser.GameObjects.Zone): boolean {
    const top = (zone.body as Phaser.Physics.Arcade.StaticBody).top;
    // Judge by where the hero's feet were before this physics step, so a fast fall can't skip past
    // the plank in one step (the same idea as tile one-way platforms).
    const prevBottom = heroBody.prev.y + heroBody.height;
    return heroBody.velocity.y >= 0 && prevBottom <= top + 4;
  }

  /** Called every frame the hero stands on one half. A fresh landing on the raised end flips it. */
  stoodOn(side: -1 | 1): void {
    const now = this.level.clock;
    const fresh = now - this.lastStand > 120;
    this.lastStand = now;
    if (fresh && side === this.up && now - this.lastFlip > 350) this.flip();
  }

  private flip(): void {
    this.lastFlip = this.level.clock;
    this.up = this.up === 1 ? -1 : 1;
    sfx.bonk();
    this.level.tweens.add({
      targets: this.plank,
      rotation: this.rotationFor(this.up),
      duration: 140,
      ease: 'Quad.easeIn',
      onUpdate: () => this.layout(),
      onComplete: () => this.layout(),
    });
    // The end that just went up launches whatever is on it.
    const endX = this.cx + this.up * (HALF - 14);
    const endY = this.pivotY - 20;
    if (this.loaded) {
      this.loaded = false;
      this.level.launchChains(endX, endY, SEESAW_CHAINS, this.up);
      sfx.boing();
    }
    this.level.launchEnemiesNear(endX, endY, 46);
  }
}
