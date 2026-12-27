import { test as base, expect, type Page } from '@playwright/test';
import type Phaser from 'phaser';

/** Save key used by src/save.ts. */
export const SAVE_KEY = 'captain-acorn-save-v1';
export const GAME_W = 960;
export const GAME_H = 540;

/**
 * The globals main.ts puts on window. Type aliases are erased at compile time, so page.evaluate callbacks
 * can use this one in casts even though they can't close over runtime values.
 */
export type GameWindow = Window & {
  game: Phaser.Game;
  touch: { left: boolean; right: boolean; jump: boolean; power: boolean; pause: boolean; switchTo: string | null };
};

/**
 * Every test gets a page that fails the test on any uncaught page error or console.error. The Google
 * Fonts stylesheet is stubbed (an empty stylesheet) so tests never depend on the network, and the
 * favicon request is answered so it doesn't log a 404.
 */
export const test = base.extend<{ errors: string[] }>({
  errors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(`pageerror: ${e.stack ?? e.message}`));
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(`console.error: ${m.text()}`);
      });
      await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
      await page.route('**/favicon.ico', (r) => r.fulfill({ status: 204, body: '' }));
      await use(errors);
      expect(errors, 'page errors and console errors').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

/** Seeds localStorage before any game script runs (raw string, so tests can also write broken JSON). */
export async function seedStorage(page: Page, entries: Record<string, string>): Promise<void> {
  await page.addInitScript((e) => {
    // Only seed once per test, so a reload keeps what the game itself saved.
    if (sessionStorage.getItem('e2e-seeded')) return;
    sessionStorage.setItem('e2e-seeded', '1');
    for (const [k, v] of Object.entries(e)) localStorage.setItem(k, v);
  }, entries);
}

/** A valid save, with any fields overridden. */
export function saveJson(over: Record<string, unknown> = {}): string {
  return JSON.stringify({ version: 2, unlocked: 0, best: {}, secrets: {}, muted: false, lastPlayed: 0, difficulty: 'easy', ...over });
}

export async function readSave(page: Page): Promise<Record<string, unknown> | null> {
  return page.evaluate((key) => {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  }, SAVE_KEY);
}

/** Opens the game (optionally with a query string, such as '?level=3') and waits for the Phaser game to exist. */
export async function openGame(page: Page, query = ''): Promise<void> {
  await page.goto(`/${query}`);
  await page.waitForFunction(() => !!(window as unknown as GameWindow).game?.isBooted);
}

/** Keys of the scenes that are running right now. */
export async function activeScenes(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    (window as unknown as GameWindow).game.scene
      .getScenes(true)
      .map((s) => s.sys.settings.key)
      .filter((k) => k !== 'Wipe'),
  );
}

/** The iris wipe's state: 'idle' | 'closing' | 'closed' | 'opening'. */
export async function wipeState(page: Page): Promise<string> {
  return page.evaluate(() => {
    const w = (window as unknown as GameWindow).game.scene.getScene('Wipe') as unknown as { state: string };
    return w.state;
  });
}

/**
 * Waits until `key` is running, the iris has finished opening and the scene's keyboard is back on
 * (irisOpen switches it off while the iris opens), so input reaches the scene.
 */
export async function waitForScene(page: Page, key: string): Promise<void> {
  await page.waitForFunction((k) => {
    const g = (window as unknown as GameWindow).game;
    const w = g.scene.getScene('Wipe') as unknown as { state: string };
    return g.scene.isActive(k) && w.state === 'idle' && !!g.scene.getScene(k).input.keyboard?.enabled;
  }, key);
}

/** Shared shape of the level state read back by levelState(). */
export interface LevelInfo {
  index: number;
  id: string;
  clock: number;
  finished: boolean;
  chainsGot: number;
  chainsTotal: number;
  x: number;
  y: number;
  vy: number;
  onGround: boolean;
  kind: string;
  frozen: boolean;
  hearts: number;
  fuel: number;
  jetting: boolean;
  sneaking: boolean;
  boss: null | { name: string; hp: number; dead: boolean; mode: string; vulnerable: boolean };
}

export async function levelState(page: Page): Promise<LevelInfo> {
  return page.evaluate(() => {
    const lv = (window as unknown as GameWindow).game.scene.getScene('Level') as unknown as {
      levelIndex: number;
      def: { id: string };
      clock: number;
      finished: boolean;
      chainsGot: number;
      chainsTotal: number;
      player: {
        x: number; y: number; body: { velocity: { y: number } }; onGround: boolean; kind: string; frozen: boolean;
        hearts: number; fuel: number; jetting: boolean; sneaking: boolean;
      };
      boss?: { bossName: string; hp: number; dead: boolean; mode: string; vulnerable: boolean };
    };
    const p = lv.player;
    const b = lv.boss;
    return {
      index: lv.levelIndex,
      id: lv.def.id,
      clock: lv.clock,
      finished: lv.finished,
      chainsGot: lv.chainsGot,
      chainsTotal: lv.chainsTotal,
      x: p.x,
      y: p.y,
      vy: p.body.velocity.y,
      onGround: p.onGround,
      kind: p.kind,
      frozen: p.frozen,
      hearts: p.hearts,
      fuel: p.fuel,
      jetting: p.jetting,
      sneaking: p.sneaking,
      boss: b ? { name: b.bossName, hp: b.hp, dead: b.dead, mode: b.mode, vulnerable: b.vulnerable } : null,
    };
  });
}

/**
 * Opens a level straight from the URL (?level=N, handled by BootScene) and waits until it is playing:
 * the iris is open and the level clock has started.
 */
export async function openLevel(page: Page, index: number): Promise<void> {
  await openGame(page, `?level=${index}`);
  await waitForScene(page, 'Level');
  await page.waitForFunction(() => {
    const lv = (window as unknown as GameWindow).game.scene.getScene('Level') as unknown as { clock: number; player?: unknown };
    return !!lv.player && lv.clock > 100;
  });
}

/**
 * Starts a level from inside a running game the way a scene change would: every scene but the always-on
 * Wipe is stopped, then the Level scene starts.
 */
export async function startLevel(page: Page, index: number, kind?: string): Promise<void> {
  await page.evaluate(() => {
    const g = (window as unknown as GameWindow).game;
    for (const s of g.scene.getScenes(true)) if (s.sys.settings.key !== 'Wipe') g.scene.stop(s.sys.settings.key);
  });
  await page.waitForFunction(() => (window as unknown as GameWindow).game.scene.getScenes(true).length === 1);
  await page.evaluate(([i, k]) => (window as unknown as GameWindow).game.scene.start('Level', { index: i, kind: k }), [index, kind] as const);
  await waitForScene(page, 'Level');
  await page.waitForFunction(() => {
    const lv = (window as unknown as GameWindow).game.scene.getScene('Level') as unknown as { clock: number; player?: unknown };
    return !!lv.player && lv.clock > 100;
  });
}

/** Moves the hero to a world position (resetting its body so physics doesn't carry old speed). */
export async function teleport(page: Page, x: number, y: number): Promise<void> {
  await page.evaluate(([px, py]) => {
    const lv = (window as unknown as GameWindow).game.scene.getScene('Level') as unknown as {
      player: { body: { reset(x: number, y: number): void } };
    };
    lv.player.body.reset(px, py);
  }, [x, y] as const);
}

/** Waits until the hero stands on solid ground. */
export async function waitForGround(page: Page): Promise<void> {
  await expect.poll(async () => (await levelState(page)).onGround).toBe(true);
}

/** Visible text of every Text object in a scene. */
export async function sceneTexts(page: Page, key: string): Promise<string[]> {
  return page.evaluate((k) => {
    const s = (window as unknown as GameWindow).game.scene.getScene(k);
    return s.children.list
      .filter((o) => o.type === 'Text' && (o as Phaser.GameObjects.Text).visible)
      .map((o) => (o as Phaser.GameObjects.Text).text);
  }, key);
}

/** Text of every Text object in a scene, including ones nested in containers (with visibleOnly, only shown ones). */
export async function allTexts(page: Page, key: string, visibleOnly = false): Promise<string[]> {
  return page.evaluate(([k, vis]) => {
    const s = (window as unknown as GameWindow).game.scene.getScene(k);
    const out: string[] = [];
    const walk = (list: Phaser.GameObjects.GameObject[]) => {
      for (const o of list) {
        const shown = (o as unknown as { visible: boolean }).visible;
        if (vis && !shown) continue;
        if (o.type === 'Text') out.push((o as Phaser.GameObjects.Text).text);
        if (o.type === 'Container') walk((o as Phaser.GameObjects.Container).list);
      }
    };
    walk(s.children.list);
    return out;
  }, [key, visibleOnly] as const);
}

/** Converts game coordinates (960x540) to page coordinates, using the canvas's on-screen box. */
export async function toPage(page: Page, x: number, y: number): Promise<{ x: number; y: number }> {
  const box = await page.locator('canvas').boundingBox();
  if (!box) throw new Error('no canvas');
  return { x: box.x + (x / GAME_W) * box.width, y: box.y + (y / GAME_H) * box.height };
}

/** Clicks the canvas at a game coordinate. */
export async function clickGame(page: Page, x: number, y: number): Promise<void> {
  const p = await toPage(page, x, y);
  await page.mouse.click(p.x, p.y);
}

/**
 * Repeats an input (a key press, click or tap) until the iris starts closing, which means the scene accepted
 * it and is leaving, then stops, so no extra input leaks into the next scene. Used for screens that ignore
 * early input (the complete card, the ending) and for the title, where the first input may only switch the
 * sound on. Inputs that arrive while the iris is already closing are ignored by every scene.
 */
export async function inputUntilLeaving(page: Page, input: () => Promise<void>): Promise<void> {
  await expect
    .poll(async () => {
      if ((await wipeState(page)) === 'idle') await input();
      return wipeState(page);
    }, { intervals: [100, 150, 250] })
    .not.toBe('idle');
}

/** Presses `key` until the iris starts closing (see inputUntilLeaving). */
export async function pressUntilLeaving(page: Page, key: string): Promise<void> {
  await inputUntilLeaving(page, () => page.keyboard.press(key));
}

/** From the title screen, presses `key` (Space by default) until the map is open and listening. */
export async function titleToMap(page: Page, key = 'Space'): Promise<void> {
  await waitForScene(page, 'Title');
  await pressUntilLeaving(page, key);
  await waitForScene(page, 'Map');
}

/**
 * Finishes the current level as a player would: walks the hero onto the exit flag and waits for the
 * level to register the finish.
 */
export async function reachExit(page: Page): Promise<void> {
  // A boss level's flag only appears once the boss is beaten, so wait for it.
  let pole: { x: number; y: number } | null = null;
  await expect
    .poll(async () => {
      pole = await page.evaluate(() => {
        const lv = (window as unknown as GameWindow).game.scene.getScene('Level');
        const p = lv.children.list.find((o) => (o as Phaser.GameObjects.Image).texture?.key === 'goal-pole') as Phaser.GameObjects.Image | undefined;
        return p ? { x: p.x, y: p.y } : null;
      });
      return pole !== null;
    }, { message: 'exit flag' })
    .toBe(true);
  const { x, y } = pole!;
  await page.evaluate(() => {
    const lv = (window as unknown as GameWindow).game.scene.getScene('Level') as unknown as { player: { invulnUntil: number } };
    lv.player.invulnUntil = Number.MAX_SAFE_INTEGER;
  });
  await teleport(page, x, y - 10);
  await expect.poll(async () => (await levelState(page)).finished).toBe(true);
}

/** What the frame recorder (recordFrames) saw. */
export interface FrameLog {
  /** Every Text shown in the Level scene on any frame, in the order first seen. */
  levelTexts: string[];
  /** The hero was ever frozen (the boss intro holds the hero still). */
  heroFrozen: boolean;
  /** Scene keys ever seen running. */
  scenes: string[];
}

/**
 * Installs (before the page loads) a recorder that looks at the game every animation frame, so short-lived
 * things like banners are caught without racing the test's polling.
 */
export async function recordFrames(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const log = { levelTexts: [] as string[], heroFrozen: false, scenes: [] as string[] };
    (window as unknown as { e2eLog: typeof log }).e2eLog = log;
    const tick = () => {
      const g = (window as unknown as { game?: Phaser.Game }).game;
      if (g?.isBooted) {
        for (const s of g.scene.getScenes(true)) if (!log.scenes.includes(s.sys.settings.key)) log.scenes.push(s.sys.settings.key);
        const lv = g.scene.getScene('Level') as (Phaser.Scene & { player?: { frozen: boolean } }) | null;
        if (lv && g.scene.isActive('Level')) {
          if (lv.player?.frozen) log.heroFrozen = true;
          for (const o of lv.children.list) {
            if (o.type !== 'Text') continue;
            const t = o as Phaser.GameObjects.Text;
            if (t.visible && !log.levelTexts.includes(t.text)) log.levelTexts.push(t.text);
          }
        }
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

export async function frameLog(page: Page): Promise<FrameLog> {
  return page.evaluate(() => (window as unknown as { e2eLog: FrameLog }).e2eLog);
}
