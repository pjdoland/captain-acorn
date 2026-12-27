import { beforeEach, describe, expect, it, vi } from 'vitest';

// Phaser cannot load under Node; Controls only needs Keyboard.JustDown, which reports a press once.
vi.mock('phaser', () => ({
  default: {
    Input: {
      Keyboard: {
        JustDown: (k: FakeKey) => {
          const was = k._justDown;
          k._justDown = false;
          return was;
        },
      },
    },
  },
}));

import { Controls, touch, resetTouch } from './controls';
import type Phaser from 'phaser';

interface FakeKey {
  isDown: boolean;
  _justDown: boolean;
}

function makeScene() {
  const keys: Record<string, FakeKey> = {};
  let asked = '';
  const scene = {
    input: {
      keyboard: {
        addKeys: (names: string) => {
          asked = names;
          for (const n of names.split(',')) keys[n] = { isDown: false, _justDown: false };
          return keys;
        },
      },
    },
  };
  return { scene: scene as unknown as Phaser.Scene, keys, asked: () => asked };
}

const press = (k: FakeKey) => {
  k.isDown = true;
  k._justDown = true;
};

beforeEach(() => resetTouch());

describe('touch state', () => {
  it('resetTouch clears every button', () => {
    Object.assign(touch, { left: true, right: true, jump: true, power: true, pause: true, switchTo: 'cat' });
    resetTouch();
    expect(touch).toEqual({ left: false, right: false, jump: false, power: false, pause: false, switchTo: null });
  });
});

describe('Controls', () => {
  it('registers every key it reads', () => {
    const s = makeScene();
    new Controls(s.scene);
    expect(s.asked().split(',').sort()).toEqual(
      ['LEFT', 'RIGHT', 'UP', 'A', 'D', 'W', 'SPACE', 'X', 'K', 'ENTER', 'ONE', 'TWO', 'THREE', 'TAB', 'Q', 'ESC', 'P', 'M'].sort(),
    );
  });

  it('reads nothing pressed as an empty frame', () => {
    const s = makeScene();
    expect(new Controls(s.scene).read()).toEqual({
      left: false, right: false, jumpHeld: false, jumpPressed: false, powerPressed: false, powerHeld: false,
      switchTo: null, cycle: false, pause: false, mute: false,
    });
  });

  it.each([
    ['LEFT', 'left'],
    ['A', 'left'],
    ['RIGHT', 'right'],
    ['D', 'right'],
  ] as const)('%s moves %s', (key, dir) => {
    const s = makeScene();
    const c = new Controls(s.scene);
    s.keys[key].isDown = true;
    expect(c.read()[dir]).toBe(true);
  });

  it('touch buttons move too', () => {
    const s = makeScene();
    const c = new Controls(s.scene);
    touch.left = true;
    expect(c.read().left).toBe(true);
    touch.left = false;
    touch.right = true;
    expect(c.read().right).toBe(true);
  });

  it('does not count a jump held from before (a key still down when the level starts)', () => {
    const s = makeScene();
    const c = new Controls(s.scene);
    s.keys.SPACE.isDown = true;
    const f = c.read();
    expect(f.jumpHeld).toBe(true);
    expect(f.jumpPressed).toBe(false);
  });

  it.each(['SPACE', 'UP', 'W'])('%s jumps: pressed on the first frame only, held after', (key) => {
    const s = makeScene();
    const c = new Controls(s.scene);
    c.read();
    s.keys[key].isDown = true;
    expect(c.read()).toMatchObject({ jumpHeld: true, jumpPressed: true });
    expect(c.read()).toMatchObject({ jumpHeld: true, jumpPressed: false });
    s.keys[key].isDown = false;
    expect(c.read()).toMatchObject({ jumpHeld: false, jumpPressed: false });
  });

  it.each(['X', 'K', 'ENTER'])('%s uses the power, pressed once then held', (key) => {
    const s = makeScene();
    const c = new Controls(s.scene);
    c.read();
    s.keys[key].isDown = true;
    expect(c.read()).toMatchObject({ powerHeld: true, powerPressed: true });
    expect(c.read()).toMatchObject({ powerHeld: true, powerPressed: false });
  });

  it('touch jump and power buttons work like keys', () => {
    const s = makeScene();
    const c = new Controls(s.scene);
    c.read();
    touch.jump = true;
    touch.power = true;
    expect(c.read()).toMatchObject({ jumpPressed: true, powerPressed: true });
  });

  it.each([
    ['ONE', 'acorn'],
    ['TWO', 'dog'],
    ['THREE', 'cat'],
  ] as const)('%s switches to %s once per press', (key, kind) => {
    const s = makeScene();
    const c = new Controls(s.scene);
    press(s.keys[key]);
    expect(c.read().switchTo).toBe(kind);
    expect(c.read().switchTo).toBe(null);
  });

  it('a touch hero switch is used once and cleared', () => {
    const s = makeScene();
    const c = new Controls(s.scene);
    touch.switchTo = 'dog';
    expect(c.read().switchTo).toBe('dog');
    expect(touch.switchTo).toBe(null);
    expect(c.read().switchTo).toBe(null);
  });

  it('a number key wins over a touch switch in the same frame', () => {
    const s = makeScene();
    const c = new Controls(s.scene);
    touch.switchTo = 'dog';
    press(s.keys.THREE);
    expect(c.read().switchTo).toBe('cat');
  });

  it.each(['TAB', 'Q'])('%s cycles heroes', (key) => {
    const s = makeScene();
    const c = new Controls(s.scene);
    press(s.keys[key]);
    expect(c.read().cycle).toBe(true);
    expect(c.read().cycle).toBe(false);
  });

  it.each(['ESC', 'P'])('%s pauses', (key) => {
    const s = makeScene();
    const c = new Controls(s.scene);
    press(s.keys[key]);
    expect(c.read().pause).toBe(true);
    expect(c.read().pause).toBe(false);
  });

  it('the touch pause button pauses once', () => {
    const s = makeScene();
    const c = new Controls(s.scene);
    touch.pause = true;
    expect(c.read().pause).toBe(true);
    expect(touch.pause).toBe(false);
    expect(c.read().pause).toBe(false);
  });

  it('M mutes', () => {
    const s = makeScene();
    const c = new Controls(s.scene);
    press(s.keys.M);
    expect(c.read().mute).toBe(true);
  });

  it('flush drops queued one-shot presses and treats held jump/power as old', () => {
    const s = makeScene();
    const c = new Controls(s.scene);
    c.read();
    for (const k of ['ONE', 'TAB', 'ESC', 'M']) press(s.keys[k]);
    s.keys.SPACE.isDown = true;
    s.keys.X.isDown = true;
    c.flush();
    expect(c.read()).toMatchObject({
      switchTo: null, cycle: false, pause: false, mute: false, jumpHeld: true, jumpPressed: false, powerHeld: true, powerPressed: false,
    });
  });
});

describe('quick taps between frames', () => {
  /** Keys that remember their 'down' listeners, so a test can fire a press that ends before read(). */
  function tappableScene() {
    const keys: Record<string, FakeKey & { fire: (repeat?: boolean) => void }> = {};
    const scene = {
      input: {
        keyboard: {
          addKeys: (names: string) => {
            for (const n of names.split(',')) {
              const handlers: ((k: unknown, ev: { repeat: boolean }) => void)[] = [];
              keys[n] = {
                isDown: false,
                _justDown: false,
                on: (_e: string, fn: (k: unknown, ev: { repeat: boolean }) => void) => handlers.push(fn),
                off: () => undefined,
                fire: (repeat = false) => handlers.forEach((fn) => fn(keys[n], { repeat })),
              } as FakeKey & { fire: (repeat?: boolean) => void };
            }
            return keys;
          },
        },
      },
    };
    return { scene: scene as unknown as Phaser.Scene, keys };
  }

  it('a key that goes down and up inside one frame still counts once', () => {
    const { scene, keys } = tappableScene();
    const c = new Controls(scene);
    c.read();
    keys.TWO.fire(); // down and already up again: isDown and _justDown are both false by read()
    expect(c.read().switchTo).toBe('dog');
    expect(c.read().switchTo).toBe(null);
  });

  it('quick taps of jump, power, pause and mute are kept', () => {
    const { scene, keys } = tappableScene();
    const c = new Controls(scene);
    c.read();
    keys.SPACE.fire();
    keys.X.fire();
    keys.P.fire();
    keys.M.fire();
    const f = c.read();
    expect([f.jumpPressed, f.powerPressed, f.pause, f.mute]).toEqual([true, true, true, true]);
    // Held for that one frame too, so the jump isn't cut short on its first frame.
    expect([f.jumpHeld, f.powerHeld]).toEqual([true, true]);
    const g = c.read();
    expect([g.jumpPressed, g.powerPressed, g.pause, g.mute]).toEqual([false, false, false, false]);
    expect([g.jumpHeld, g.powerHeld]).toEqual([false, false]);
  });

  it('auto-repeat key events do not count as new presses, and flush drops caught taps', () => {
    const { scene, keys } = tappableScene();
    const c = new Controls(scene);
    c.read();
    keys.ONE.fire(true);
    expect(c.read().switchTo).toBe(null);
    keys.THREE.fire();
    c.flush();
    expect(c.read().switchTo).toBe(null);
  });
});
