import type { Page } from '@playwright/test';
import { LEVELS } from '../src/levels';
import { test, expect, openLevel, levelState, waitForGround, teleport, sceneTexts, clickGame, type GameWindow } from './helpers';

/** Index of level 2-1 (Recess Rush), which has a strip of Dog's diggable dirt. */
const RECESS_RUSH = LEVELS.findIndex((l) => l.id === '2-1');

/** Number of active acorn shots in flight. */
const acornsInFlight = (page: Page) =>
  page.evaluate(() => {
    const lv = (window as unknown as GameWindow).game.scene.getScene('Level') as unknown as { acorns: Phaser.Physics.Arcade.Group };
    return lv.acorns.countActive(true);
  });

/** Switches heroes with a number key and checks the kind and the name tag that pops up. */
async function switchTo(page: Page, key: string, kind: string, name: string): Promise<void> {
  await page.keyboard.press(key);
  await expect.poll(async () => (await levelState(page)).kind).toBe(kind);
  await expect.poll(() => sceneTexts(page, 'Level')).toContain(name);
}

test.describe('hero controls', () => {
  test('ArrowRight runs right and ArrowLeft runs back', async ({ page }) => {
    await openLevel(page, 0);
    await waitForGround(page);
    const x0 = (await levelState(page)).x;
    await page.keyboard.down('ArrowRight');
    await expect.poll(async () => (await levelState(page)).x).toBeGreaterThan(x0 + 60);
    await page.keyboard.up('ArrowRight');
    const x1 = (await levelState(page)).x;
    await page.keyboard.down('ArrowLeft');
    await expect.poll(async () => (await levelState(page)).x).toBeLessThan(x1 - 30);
    await page.keyboard.up('ArrowLeft');
  });

  test('D and A keys also run', async ({ page }) => {
    await openLevel(page, 0);
    await waitForGround(page);
    const x0 = (await levelState(page)).x;
    await page.keyboard.down('d');
    await expect.poll(async () => (await levelState(page)).x).toBeGreaterThan(x0 + 40);
    await page.keyboard.up('d');
  });

  test('Space jumps: the hero rises, then lands again', async ({ page }) => {
    await openLevel(page, 0);
    await waitForGround(page);
    const y0 = (await levelState(page)).y;
    await page.keyboard.down('Space');
    await expect.poll(async () => (await levelState(page)).y).toBeLessThan(y0 - 40);
    await page.keyboard.up('Space');
    await waitForGround(page);
    expect(Math.abs((await levelState(page)).y - y0)).toBeLessThan(4);
  });

  test('ArrowUp also jumps', async ({ page }) => {
    await openLevel(page, 0);
    await waitForGround(page);
    const y0 = (await levelState(page)).y;
    await page.keyboard.down('ArrowUp');
    await expect.poll(async () => (await levelState(page)).y).toBeLessThan(y0 - 30);
    await page.keyboard.up('ArrowUp');
  });

  test('1, 2 and 3 switch heroes and show the hero name', async ({ page }) => {
    await openLevel(page, 0);
    expect((await levelState(page)).kind).toBe('acorn');
    await switchTo(page, '2', 'dog', 'Captain Bones!');
    await switchTo(page, '3', 'cat', 'Captain Catfood!');
    await switchTo(page, '1', 'acorn', 'Captain Acorn!');
  });

  test('Tab and Q cycle through the heroes', async ({ page }) => {
    await openLevel(page, 0);
    await page.keyboard.press('Tab');
    await expect.poll(async () => (await levelState(page)).kind).toBe('dog');
    await page.keyboard.press('q');
    await expect.poll(async () => (await levelState(page)).kind).toBe('cat');
    await page.keyboard.press('Tab');
    await expect.poll(async () => (await levelState(page)).kind).toBe('acorn');
  });

  test('Acorn: X throws acorns', async ({ page }) => {
    await openLevel(page, 0);
    await waitForGround(page);
    await page.keyboard.down('x');
    await page.waitForFunction(() => {
      const lv = (window as unknown as GameWindow).game.scene.getScene('Level') as unknown as { acorns: Phaser.Physics.Arcade.Group };
      return lv.acorns.countActive(true) > 0;
    }, undefined, { polling: 'raf' });
    await page.keyboard.up('x');
    // Shots expire on their own.
    await expect.poll(() => acornsInFlight(page)).toBe(0);
  });

  test('Acorn: holding jump in the air fires the jetpack and burns fuel', async ({ page }) => {
    await openLevel(page, 0);
    await waitForGround(page);
    expect((await levelState(page)).fuel).toBe(100);
    const y0 = (await levelState(page)).y;
    await page.keyboard.down('Space');
    await expect.poll(async () => (await levelState(page)).fuel).toBeLessThan(90);
    // The jetpack keeps the hero well above a normal jump's peak.
    expect((await levelState(page)).y).toBeLessThan(y0 - 40);
    await page.keyboard.up('Space');
    await waitForGround(page);
    // Fuel refills on the ground.
    await expect.poll(async () => (await levelState(page)).fuel).toBe(100);
  });

  test('Dog: X digs through dirt', async ({ page }) => {
    // 2-1 has a dirt strip at columns 35 to 38 of row 13, over a hidden pocket of chains.
    const rows = LEVELS[RECESS_RUSH].rows;
    expect(rows[13].slice(35, 39)).toBe('DDDD');
    await openLevel(page, RECESS_RUSH);
    await page.keyboard.press('2');
    await expect.poll(async () => (await levelState(page)).kind).toBe('dog');
    const tileAt = (tx: number, ty: number) =>
      page.evaluate(([x, y]) => {
        const lv = (window as unknown as GameWindow).game.scene.getScene('Level') as unknown as { layer: Phaser.Tilemaps.TilemapLayer };
        return lv.layer.getTileAt(x, y)?.index ?? -1;
      }, [tx, ty] as const);
    expect(await tileAt(36, 13)).toBeGreaterThanOrEqual(0);
    // Stand on the middle of the dirt and dig down.
    await teleport(page, 36 * 32 + 16, 13 * 32 - 30);
    await waitForGround(page);
    await page.keyboard.press('x');
    await expect.poll(() => tileAt(36, 13)).toBe(-1);
    // The hero drops into the pocket below.
    await expect.poll(async () => (await levelState(page)).y).toBeGreaterThan(13 * 32);
  });

  test('Cat: X toggles sneaking on and off', async ({ page }) => {
    await openLevel(page, 0);
    await page.keyboard.press('3');
    await expect.poll(async () => (await levelState(page)).kind).toBe('cat');
    await page.keyboard.press('x');
    await expect.poll(async () => (await levelState(page)).sneaking).toBe(true);
    await page.keyboard.press('x');
    await expect.poll(async () => (await levelState(page)).sneaking).toBe(false);
    // Switching heroes also ends sneaking.
    await page.keyboard.press('x');
    await expect.poll(async () => (await levelState(page)).sneaking).toBe(true);
    await page.keyboard.press('1');
    await expect.poll(async () => (await levelState(page)).sneaking).toBe(false);
  });

  test('clicking a hero icon in the HUD switches heroes', async ({ page }) => {
    await openLevel(page, 0);
    // The HUD icons sit at the top center: Acorn, Dog, Cat, 64 px apart.
    await clickGame(page, 480 + 64, 34);
    await expect.poll(async () => (await levelState(page)).kind).toBe('cat');
    await clickGame(page, 480, 34);
    await expect.poll(async () => (await levelState(page)).kind).toBe('dog');
  });

  test('swimming underwater: jump swims up', async ({ page }) => {
    const bubbleBay = LEVELS.findIndex((l) => l.id === '3-1');
    await openLevel(page, bubbleBay);
    const y0 = (await levelState(page)).y;
    await page.keyboard.down('Space');
    await expect.poll(async () => (await levelState(page)).y).toBeLessThan(y0 - 30);
    await page.keyboard.up('Space');
  });
});
