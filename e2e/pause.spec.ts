import type { Page } from '@playwright/test';
import { test, expect, openLevel, levelState, waitForScene, clickGame, sceneTexts, readSave, allTexts, type GameWindow } from './helpers';

const isPaused = (page: Page) => page.evaluate(() => (window as unknown as GameWindow).game.scene.isPaused('Level'));
const pauseOpen = (page: Page) => page.evaluate(() => (window as unknown as GameWindow).game.scene.isActive('Pause'));

/** Waits for the pause menu to be up and listening. */
async function waitForPauseMenu(page: Page): Promise<void> {
  await expect.poll(() => isPaused(page)).toBe(true);
  await expect.poll(() => pauseOpen(page)).toBe(true);
  expect(await sceneTexts(page, 'Pause')).toContain('Paused');
}

test.describe('pause', () => {
  test('Escape pauses (the level clock stops) and Escape resumes', async ({ page }) => {
    await openLevel(page, 0);
    await page.keyboard.press('Escape');
    await waitForPauseMenu(page);
    const c0 = (await levelState(page)).clock;
    // Let a few frames render while paused; the clock must not move.
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
    expect((await levelState(page)).clock).toBe(c0);
    await page.keyboard.press('Escape');
    await expect.poll(() => isPaused(page)).toBe(false);
    expect(await pauseOpen(page)).toBe(false);
    await expect.poll(async () => (await levelState(page)).clock).toBeGreaterThan(c0);
  });

  test('P pauses and Space resumes', async ({ page }) => {
    await openLevel(page, 0);
    await page.keyboard.press('p');
    await waitForPauseMenu(page);
    await page.keyboard.press('Space');
    await expect.poll(() => isPaused(page)).toBe(false);
  });

  test('the HUD pause button and the Keep Playing button', async ({ page }) => {
    await openLevel(page, 0);
    await clickGame(page, 960 - 36, 37);
    await waitForPauseMenu(page);
    await clickGame(page, 480, 240);
    await expect.poll(() => isPaused(page)).toBe(false);
    expect(await pauseOpen(page)).toBe(false);
  });

  test('World Map from the pause menu goes back to the map', async ({ page }) => {
    await openLevel(page, 0);
    await page.keyboard.press('Escape');
    await waitForPauseMenu(page);
    await clickGame(page, 480, 330);
    await waitForScene(page, 'Map');
    const running = await page.evaluate(() =>
      ['Level', 'Hud', 'Pause'].filter((k) => (window as unknown as GameWindow).game.scene.isActive(k) || (window as unknown as GameWindow).game.scene.isPaused(k)),
    );
    expect(running).toEqual([]);
  });

  test('the Sound button in the pause menu toggles mute and saves it', async ({ page }) => {
    await openLevel(page, 0);
    await page.keyboard.press('Escape');
    await waitForPauseMenu(page);
    expect(await allTexts(page, 'Pause')).toContain('Sound: On');
    await clickGame(page, 480, 420);
    await expect.poll(() => allTexts(page, 'Pause')).toContain('Sound: Off');
    expect((await readSave(page))?.muted).toBe(true);
    await clickGame(page, 480, 420);
    await expect.poll(() => allTexts(page, 'Pause')).toContain('Sound: On');
    expect((await readSave(page))?.muted).toBe(false);
  });

  test('hiding the tab pauses the level, and it resumes from the menu', async ({ page }) => {
    await openLevel(page, 0);
    const setHidden = (hidden: boolean) =>
      page.evaluate((h) => {
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
        Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (h ? 'hidden' : 'visible') });
        document.dispatchEvent(new Event('visibilitychange'));
      }, hidden);
    // The tab goes to the background, then comes back: the pause menu is waiting.
    await setHidden(true);
    await setHidden(false);
    await waitForPauseMenu(page);
    const c0 = (await levelState(page)).clock;
    await page.keyboard.press('Escape');
    await expect.poll(() => isPaused(page)).toBe(false);
    await expect.poll(async () => (await levelState(page)).clock).toBeGreaterThan(c0);
  });
});
