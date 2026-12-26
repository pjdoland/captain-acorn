import Phaser from 'phaser';
import type { HeroKind } from './heroes';

/** Shared state written by the on-screen touch buttons (HudScene) and read by the level. */
export const touch = {
  left: false,
  right: false,
  jump: false,
  power: false,
  pause: false,
  switchTo: null as HeroKind | null,
};

export function resetTouch(): void {
  touch.left = touch.right = touch.jump = touch.power = touch.pause = false;
  touch.switchTo = null;
}

export interface InputFrame {
  left: boolean;
  right: boolean;
  jumpHeld: boolean;
  jumpPressed: boolean;
  powerPressed: boolean;
  /** Power button held down (Acorn keeps firing, Dog keeps digging). */
  powerHeld: boolean;
  switchTo: HeroKind | null;
  cycle: boolean;
  pause: boolean;
  mute: boolean;
}

type Key = Phaser.Input.Keyboard.Key;
const KEY_NAMES = 'LEFT,RIGHT,UP,A,D,W,SPACE,X,K,ENTER,ONE,TWO,THREE,TAB,Q,ESC,P,M';
const ONE_SHOT = ['ONE', 'TWO', 'THREE', 'TAB', 'Q', 'ESC', 'P', 'M'];

export class Controls {
  private k: Record<string, Key>;
  private prevJump = true;
  private prevPower = true;

  constructor(scene: Phaser.Scene) {
    this.k = scene.input.keyboard!.addKeys(KEY_NAMES) as Record<string, Key>;
  }

  /** Clear any queued presses (used after resuming from pause). */
  flush(): void {
    for (const name of ONE_SHOT) Phaser.Input.Keyboard.JustDown(this.k[name]);
    this.prevJump = true;
    this.prevPower = true;
  }

  read(): InputFrame {
    const k = this.k;
    const JD = Phaser.Input.Keyboard.JustDown;
    const left = k.LEFT.isDown || k.A.isDown || touch.left;
    const right = k.RIGHT.isDown || k.D.isDown || touch.right;
    const jumpHeld = k.SPACE.isDown || k.UP.isDown || k.W.isDown || touch.jump;
    const powerHeld = k.X.isDown || k.K.isDown || k.ENTER.isDown || touch.power;
    const jumpPressed = jumpHeld && !this.prevJump;
    const powerPressed = powerHeld && !this.prevPower;
    this.prevJump = jumpHeld;
    this.prevPower = powerHeld;

    let switchTo = touch.switchTo;
    touch.switchTo = null;
    if (JD(k.ONE)) switchTo = 'acorn';
    if (JD(k.TWO)) switchTo = 'dog';
    if (JD(k.THREE)) switchTo = 'cat';
    const cycle = JD(k.TAB) || JD(k.Q);
    const pause = JD(k.ESC) || JD(k.P) || touch.pause;
    touch.pause = false;
    const mute = JD(k.M);
    return { left, right, jumpHeld, jumpPressed, powerPressed, powerHeld, switchTo, cycle, pause, mute };
  }
}
