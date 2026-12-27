import type { Page } from '@playwright/test';
import {
  test, expect, openGame, openLevel, waitForScene, allTexts, readSave, seedStorage, saveJson, clickGame, activeScenes, levelState,
  titleToMap, SAVE_KEY, type GameWindow,
} from './helpers';

const toMap = (page: Page) => titleToMap(page);

const masterGain = (page: Page) =>
  page.evaluate(() => (window as unknown as { audioOut: () => { master: GainNode } | null }).audioOut()?.master.gain.value ?? null);

test.describe('settings and saves', () => {
  test('Tab on the map cycles the difficulty, and it is saved across reloads', async ({ page }) => {
    await openGame(page);
    await toMap(page);
    expect(await allTexts(page, 'Map')).toContain('Easy');
    await page.keyboard.press('Tab');
    await expect.poll(() => allTexts(page, 'Map')).toContain('Medium');
    expect((await readSave(page))?.difficulty).toBe('medium');
    await page.keyboard.press('Tab');
    await expect.poll(() => allTexts(page, 'Map')).toContain('Hard');
    expect((await readSave(page))?.difficulty).toBe('hard');

    await page.reload();
    await page.waitForFunction(() => !!(window as unknown as GameWindow).game?.isBooted);
    await toMap(page);
    expect(await allTexts(page, 'Map')).toContain('Hard');
    // Hard gives fewer hearts in a level.
    await page.keyboard.press('Enter');
    await waitForScene(page, 'Level');
    expect((await levelState(page)).hearts).toBeLessThan(3);
  });

  test('clicking the difficulty button cycles it back round to Easy', async ({ page }) => {
    await seedStorage(page, { [SAVE_KEY]: saveJson({ difficulty: 'hard' }) });
    await openGame(page);
    await toMap(page);
    expect(await allTexts(page, 'Map')).toContain('Hard');
    await clickGame(page, 96, 34);
    await expect.poll(() => allTexts(page, 'Map')).toContain('Easy');
    expect((await readSave(page))?.difficulty).toBe('easy');
  });

  test('M on the map mutes and unmutes, and mute is remembered', async ({ page }) => {
    await openGame(page);
    await toMap(page);
    expect(await masterGain(page)).toBeGreaterThan(0);
    await page.keyboard.press('m');
    await expect.poll(async () => (await readSave(page))?.muted).toBe(true);
    expect(await masterGain(page)).toBe(0);

    await page.reload();
    await page.waitForFunction(() => !!(window as unknown as GameWindow).game?.isBooted);
    await toMap(page);
    expect(await masterGain(page)).toBe(0);
    await page.keyboard.press('m');
    await expect.poll(async () => (await readSave(page))?.muted).toBe(false);
    expect(await masterGain(page)).toBeGreaterThan(0);
  });

  test('M in a level toggles mute', async ({ page }) => {
    await openLevel(page, 0);
    await page.keyboard.press('m');
    await expect.poll(async () => (await readSave(page))?.muted).toBe(true);
    await page.keyboard.press('m');
    await expect.poll(async () => (await readSave(page))?.muted).toBe(false);
  });

  test('holding Shift+U on the map unlocks every level', async ({ page }) => {
    await openGame(page);
    await toMap(page);
    await page.keyboard.down('Shift');
    await page.keyboard.down('U');
    await expect.poll(async () => (await readSave(page))?.unlocked).toBe(15);
    await page.keyboard.up('U');
    await page.keyboard.up('Shift');
    await waitForScene(page, 'Map');
    expect(await allTexts(page, 'Map')).not.toContain('Keep holding Shift+U to unlock every level...');
  });

  const corrupt: [string, Record<string, string>, number][] = [
    ['unparseable JSON', { [SAVE_KEY]: '{not json' }, 0],
    ['wrong field types', { [SAVE_KEY]: JSON.stringify({ unlocked: 'lots', best: 5, secrets: [1], muted: 'yes', difficulty: 'insane' }) }, 0],
    ['out-of-range values', { [SAVE_KEY]: JSON.stringify({ unlocked: 999, lastPlayed: -4, best: { '1-1': -3, hack: 9 } }) }, 0],
    ['a non-object', { [SAVE_KEY]: '42' }, 0],
    ['a broken main copy with a good backup', { [SAVE_KEY]: '{oops', [`${SAVE_KEY}.backup`]: saveJson({ unlocked: 5, lastPlayed: 5 }) }, 5],
  ];
  for (const [name, entries, unlocked] of corrupt) {
    test(`a save with ${name} is recovered without a crash`, async ({ page }) => {
      await seedStorage(page, entries);
      await openGame(page);
      await toMap(page);
      expect(await activeScenes(page)).toEqual(['Map']);
      const map = await page.evaluate(() => {
        const m = (window as unknown as GameWindow).game.scene.getScene('Map') as unknown as { unlocked: number };
        return m.unlocked;
      });
      expect(map).toBe(unlocked);
      // Playing still works, and the next save is clean.
      await page.keyboard.press('Enter');
      await waitForScene(page, 'Level');
      await page.keyboard.press('m');
      await expect.poll(async () => (await readSave(page))?.version).toBe(2);
      const save = await readSave(page);
      expect(save?.unlocked).toBe(unlocked);
      expect(['easy', 'medium', 'hard']).toContain(save?.difficulty);
    });
  }

  test('blocked localStorage does not stop the game', async ({ page }) => {
    await page.addInitScript(() => {
      const fail = () => {
        throw new DOMException('blocked', 'SecurityError');
      };
      Storage.prototype.getItem = fail;
      Storage.prototype.setItem = fail;
    });
    await openGame(page);
    await toMap(page);
    // Nothing can be saved, so settings fall back to their defaults, but every screen still works.
    await page.keyboard.press('Tab');
    await page.keyboard.press('m');
    await page.keyboard.press('Enter');
    await waitForScene(page, 'Level');
    expect((await levelState(page)).id).toBe('1-1');
  });
});
