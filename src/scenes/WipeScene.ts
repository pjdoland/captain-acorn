import Phaser from 'phaser';
import { GAME_W, GAME_H } from '../constants';

type Point = { x: number; y: number };
type Center = Point | (() => Point);

const WIPE_MS = 400;
/** If nothing opens the iris this long after a scene change, it opens by itself, so the screen never stays black. */
const FAILSAFE_MS = 900;

/**
 * Iris-wipe transitions. This scene sits above every other scene (it is last in the scene list) and stays
 * running. A full-screen overlay is shown through an inverted circular geometry mask: the circle closes on a
 * point, the next scene starts under the black, and the circle opens again on a point in the new scene.
 * While the iris is moving, the overlay is interactive, which keeps taps from reaching the scenes below.
 */
export class WipeScene extends Phaser.Scene {
  private overlay!: Phaser.GameObjects.Rectangle;
  private ring!: Phaser.GameObjects.Graphics;
  private shape!: Phaser.GameObjects.Graphics;
  private useMask = true;
  private radius = 0;
  private center: Center = { x: GAME_W / 2, y: GAME_H / 2 };
  private tween?: Phaser.Tweens.Tween;
  private state: 'idle' | 'closing' | 'closed' | 'opening' = 'idle';
  private failsafe?: Phaser.Time.TimerEvent;

  constructor() {
    super({ key: 'Wipe', active: true });
  }

  create(): void {
    this.overlay = this.add.rectangle(0, 0, GAME_W, GAME_H, 0x0f172a).setOrigin(0).setVisible(false);
    this.ring = this.add.graphics();
    this.shape = this.make.graphics({}, false);
    // Inverted geometry masks need WebGL; the canvas renderer falls back to a plain fade.
    this.useMask = this.sys.game.renderer.type === Phaser.WEBGL;
    if (this.useMask) {
      const mask = this.shape.createGeometryMask();
      mask.setInvertAlpha(true);
      this.overlay.setMask(mask);
    }
  }

  get busy(): boolean {
    return this.state === 'closing' || this.state === 'closed';
  }

  /** Closes the iris on `center` (screen coordinates), then calls `done` once, under a fully black screen. */
  close(center: Center, done: () => void): boolean {
    if (this.busy) return false;
    this.center = center;
    this.state = 'closing';
    this.show();
    this.run(Math.max(this.radius, this.maxRadius()), 0, () => {
      this.state = 'closed';
      done();
      this.failsafe?.remove();
      this.failsafe = this.time.delayedCall(FAILSAFE_MS, () => {
        if (this.state === 'closed') this.open({ x: GAME_W / 2, y: GAME_H / 2 });
      });
    });
    return true;
  }

  /** Opens the iris on `center`. From a clear screen it first snaps shut, so a scene can always open with it. */
  open(center: Center): void {
    this.failsafe?.remove();
    this.center = center;
    if (this.state === 'idle') this.radius = 0;
    this.state = 'opening';
    this.show();
    this.run(this.radius, this.maxRadius(), () => {
      this.state = 'idle';
      this.overlay.setVisible(false).disableInteractive();
      this.ring.clear();
    });
  }

  private show(): void {
    this.overlay.setVisible(true).setInteractive();
    this.scene.bringToTop();
  }

  private run(from: number, to: number, done: () => void): void {
    this.tween?.stop();
    const t = { r: from };
    this.radius = from;
    this.draw();
    this.tween = this.tweens.add({
      targets: t,
      r: to,
      duration: WIPE_MS * (Math.abs(to - from) / Math.max(1, this.maxRadius())),
      ease: to < from ? 'Quad.easeIn' : 'Quad.easeOut',
      onUpdate: () => {
        this.radius = t.r;
        this.draw();
      },
      onComplete: () => {
        this.radius = to;
        this.draw();
        done();
      },
    });
  }

  private point(): Point {
    return typeof this.center === 'function' ? this.center() : this.center;
  }

  private maxRadius(): number {
    const { x, y } = this.point();
    return Math.hypot(Math.max(x, GAME_W - x), Math.max(y, GAME_H - y)) + 8;
  }

  private draw(): void {
    const { x, y } = this.point();
    const r = this.radius;
    this.shape.clear();
    this.ring.clear();
    if (!this.useMask) {
      this.overlay.setAlpha(1 - Math.min(1, r / this.maxRadius()));
      return;
    }
    if (r > 0.5) {
      this.shape.fillStyle(0xffffff, 1).fillCircle(x, y, r);
      // A gold rim on the edge of the iris.
      this.ring.lineStyle(6, 0xfacc15, 1).strokeCircle(x, y, r + 2);
      this.ring.lineStyle(2, 0x1e293b, 1).strokeCircle(x, y, r + 5);
    }
  }

  update(): void {
    // Keep a moving center (a hero walking under the opening iris) in sync.
    if (this.state !== 'idle' && typeof this.center === 'function') this.draw();
  }
}

function wipe(scene: Phaser.Scene): WipeScene | null {
  const w = scene.scene.get('Wipe') as WipeScene | null;
  return w && w.sys.settings.status >= Phaser.Scenes.RUNNING && w.sys.isActive() ? w : null;
}

/**
 * Closes the iris on a point, then runs `done` (which should start the next scene). Input in `from` is
 * switched off while it closes. Returns false, and does nothing, if a wipe is already closing.
 */
export function irisClose(from: Phaser.Scene, center: Center, done: () => void): boolean {
  const w = wipe(from);
  if (!w) {
    done();
    return true;
  }
  if (w.busy) return false;
  const kb = from.input.keyboard;
  if (kb) {
    kb.enabled = false;
    // The keyboard plugin keeps its enabled flag across restarts, so turn it back on when the scene stops.
    from.events.once(Phaser.Scenes.Events.SHUTDOWN, () => (kb.enabled = true));
  }
  return w.close(center, done);
}

/**
 * Opens the iris on a point in a scene that just started. With blockKeys, the scene's keyboard is off
 * until the iris is open (leave it on for scenes that poll held keys, so a key let go meanwhile isn't missed).
 */
export function irisOpen(scene: Phaser.Scene, center: Center, blockKeys = true): void {
  const w = wipe(scene);
  if (!w) return;
  w.open(center);
  const kb = scene.input.keyboard;
  if (blockKeys && kb) {
    kb.enabled = false;
    const on = () => (kb.enabled = true);
    scene.time.delayedCall(WIPE_MS, on);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, on);
  }
}
