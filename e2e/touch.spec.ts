import type { CDPSession, Page } from '@playwright/test';
import { test, expect, openGame, openLevel, waitForScene, levelState, waitForGround, toPage, inputUntilLeaving, type GameWindow } from './helpers';

/** Real touch events through the Chrome DevTools Protocol, so fingers can be held down and lifted. */
class Fingers {
  private down = new Map<number, { x: number; y: number }>();
  private constructor(private readonly cdp: CDPSession, private readonly page: Page) {}

  static async on(page: Page): Promise<Fingers> {
    return new Fingers(await page.context().newCDPSession(page), page);
  }

  private points() {
    return [...this.down].map(([id, p]) => ({ id, x: p.x, y: p.y }));
  }

  /** Puts finger `id` down at a game coordinate (other fingers stay where they are). */
  async press(id: number, gx: number, gy: number): Promise<void> {
    this.down.set(id, await toPage(this.page, gx, gy));
    await this.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: this.points() });
  }

  /** Lifts finger `id`: a touchEnd lists just the fingers that lift, so the others stay held. */
  async lift(id: number): Promise<void> {
    const p = this.down.get(id);
    if (!p) return;
    this.down.delete(id);
    await this.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [{ id, x: p.x, y: p.y }] });
  }
}

const touchState = (page: Page) => page.evaluate(() => ({ ...(window as unknown as GameWindow).touch }));

const touchUiVisible = (page: Page) =>
  page.evaluate(() => {
    const hud = (window as unknown as GameWindow).game.scene.getScene('Hud') as unknown as { touchUi: { visible: boolean } };
    return hud.touchUi.visible;
  });

/** Touch zones in game coordinates (see HudScene). */
const LEFT = { x: 70, y: 460 };
const RIGHT = { x: 200, y: 460 };
const POWER = { x: 740, y: 470 };
const JUMP = { x: 890, y: 450 };

test.describe('touch controls', () => {
  test('a tap on the title opens the map, and a tap on a level node starts it', async ({ page }) => {
    await openGame(page);
    await waitForScene(page, 'Title');
    const t = await toPage(page, 480, 300);
    // The first tap may only switch the sound on; keep tapping until the iris closes.
    await inputUntilLeaving(page, () => page.touchscreen.tap(t.x, t.y));
    await waitForScene(page, 'Map');
    const n = await toPage(page, 300, 121);
    await page.touchscreen.tap(n.x, n.y);
    await waitForScene(page, 'Level');
    expect((await levelState(page)).id).toBe('1-1');
  });

  test('on a touch device the on-screen buttons show', async ({ page }) => {
    await openLevel(page, 0);
    expect(await touchUiVisible(page)).toBe(true);
  });

  test('holding the right and left buttons runs the hero', async ({ page }) => {
    await openLevel(page, 0);
    await waitForGround(page);
    const f = await Fingers.on(page);
    const x0 = (await levelState(page)).x;
    await f.press(1, RIGHT.x, RIGHT.y);
    await expect.poll(async () => (await touchState(page)).right).toBe(true);
    await expect.poll(async () => (await levelState(page)).x).toBeGreaterThan(x0 + 60);
    await f.lift(1);
    await expect.poll(async () => (await touchState(page)).right).toBe(false);
    const x1 = (await levelState(page)).x;
    await f.press(2, LEFT.x, LEFT.y);
    await expect.poll(async () => (await levelState(page)).x).toBeLessThan(x1 - 30);
    await f.lift(2);
    await expect.poll(async () => (await touchState(page)).left).toBe(false);
  });

  test('the jump button jumps, even while another finger holds right', async ({ page }) => {
    await openLevel(page, 0);
    await waitForGround(page);
    const f = await Fingers.on(page);
    const { x: x0, y: y0 } = await levelState(page);
    await f.press(1, RIGHT.x, RIGHT.y);
    await f.press(2, JUMP.x, JUMP.y);
    await expect.poll(async () => (await touchState(page)).jump).toBe(true);
    await expect.poll(async () => (await levelState(page)).y).toBeLessThan(y0 - 40);
    expect((await touchState(page)).right).toBe(true);
    // Lifting the jump finger leaves the run finger down.
    await f.lift(2);
    await expect.poll(async () => (await touchState(page)).jump).toBe(false);
    expect((await touchState(page)).right).toBe(true);
    await f.lift(1);
    await expect.poll(async () => touchState(page)).toMatchObject({ left: false, right: false, jump: false, power: false });
    expect((await levelState(page)).x).toBeGreaterThan(x0);
  });

  test('the power button uses the power (Cat sneaks)', async ({ page }) => {
    await openLevel(page, 0);
    // Tap the Cat icon in the HUD to switch.
    const cat = await toPage(page, 480 + 64, 34);
    await page.touchscreen.tap(cat.x, cat.y);
    await expect.poll(async () => (await levelState(page)).kind).toBe('cat');
    const f = await Fingers.on(page);
    await f.press(1, POWER.x, POWER.y);
    await expect.poll(async () => (await levelState(page)).sneaking).toBe(true);
    await f.lift(1);
    await expect.poll(async () => (await touchState(page)).power).toBe(false);
  });

  test('the pause button pauses the level', async ({ page }) => {
    await openLevel(page, 0);
    const p = await toPage(page, 960 - 36, 37);
    await page.touchscreen.tap(p.x, p.y);
    await expect.poll(() => page.evaluate(() => (window as unknown as GameWindow).game.scene.isPaused('Level'))).toBe(true);
    const keep = await toPage(page, 480, 240);
    await page.touchscreen.tap(keep.x, keep.y);
    await expect.poll(() => page.evaluate(() => (window as unknown as GameWindow).game.scene.isPaused('Level'))).toBe(false);
  });
});
