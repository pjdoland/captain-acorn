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
  /**
   * Keys pressed since the last read(), caught from their 'down' events. Polling alone misses a quick
   * tap on a slow device: when a key goes down and up inside one frame, Phaser clears both isDown and
   * its JustDown flag before read() runs.
   */
  private readonly tapped = new Set<string>();

  constructor(scene: Phaser.Scene) {
    this.k = scene.input.keyboard!.addKeys(KEY_NAMES) as Record<string, Key>;
    const listeners: [Key, () => void][] = [];
    for (const [name, key] of Object.entries(this.k)) {
      const fn = (_k?: Key, ev?: KeyboardEvent) => {
        if (!ev?.repeat) this.tapped.add(name);
      };
      key.on?.('down', fn);
      listeners.push([key, fn]);
    }
    scene.events?.once('shutdown', () => {
      for (const [key, fn] of listeners) key.off?.('down', fn);
    });
  }

  /** Clear any queued presses (used after resuming from pause). */
  flush(): void {
    for (const name of ONE_SHOT) Phaser.Input.Keyboard.JustDown(this.k[name]);
    this.tapped.clear();
    this.prevJump = true;
    this.prevPower = true;
  }

  read(): InputFrame {
    const k = this.k;
    const tap = this.tapped;
    // A press counts if Phaser still reports it, or if its down event was caught since the last read.
    const JD = (key: Key): boolean => {
      const polled = Phaser.Input.Keyboard.JustDown(key);
      return polled || [...tap].some((n) => k[n] === key);
    };
    const left = k.LEFT.isDown || k.A.isDown || touch.left;
    const right = k.RIGHT.isDown || k.D.isDown || touch.right;
    const jumpTap = tap.has('SPACE') || tap.has('UP') || tap.has('W');
    const powerTap = tap.has('X') || tap.has('K') || tap.has('ENTER');
    // A caught tap also counts as held for this one frame, so it gets a full jump frame (a jump that
    // is released on its first frame is cut short) and behaves like the quickest normal press.
    const jumpHeld = k.SPACE.isDown || k.UP.isDown || k.W.isDown || touch.jump || jumpTap;
    const powerHeld = k.X.isDown || k.K.isDown || k.ENTER.isDown || touch.power || powerTap;
    const jumpPressed = (jumpHeld && !this.prevJump) || jumpTap;
    const powerPressed = (powerHeld && !this.prevPower) || powerTap;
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
    tap.clear();
    return { left, right, jumpHeld, jumpPressed, powerPressed, powerHeld, switchTo, cycle, pause, mute };
  }
}
