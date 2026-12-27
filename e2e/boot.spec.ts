import type { Page } from '@playwright/test';
import {
  test, expect, openGame, activeScenes, waitForScene, clickGame, levelState, sceneTexts, wipeState, seedStorage, saveJson,
  pressUntilLeaving, inputUntilLeaving, titleToMap,
  type GameWindow,
} from './helpers';

const audioState = (page: Page) =>
  page.evaluate(() => (window as unknown as { audioOut: () => { ctx: AudioContext } | null }).audioOut()?.ctx.state ?? null);

const musicId = (page: Page) =>
  page.evaluate(() => (window as unknown as { currentMusicId: () => string | null }).currentMusicId());

test.describe('boot and navigation', () => {
  test('boots to the title screen with no errors', async ({ page }) => {
    await openGame(page);
    await waitForScene(page, 'Title');
    expect(await activeScenes(page)).toEqual(['Title']);
    expect(await sceneTexts(page, 'Title')).toContain('SPACE');
    // The debug globals main.ts exposes are present.
    const globals = await page.evaluate(() => {
      const w = window as unknown as Record<string, unknown>;
      return ['game', 'touch', 'audioOut', 'currentMusicId'].filter((k) => w[k] !== undefined);
    });
    expect(globals).toEqual(['game', 'touch', 'audioOut', 'currentMusicId']);
  });

  test('the first key on the title switches the sound on and plays the title song', async ({ page }) => {
    await openGame(page);
    await waitForScene(page, 'Title');
    await page.keyboard.press('Space');
    // Browsers only allow sound after a key press or tap; this one unlocks it.
    await expect.poll(() => audioState(page)).toBe('running');
    // Depending on whether the sound was still locked, that press either only started the title song
    // (the title stays) or already began the iris to the map.
    await expect
      .poll(async () => ((await activeScenes(page)).includes('Title') && (await wipeState(page)) === 'idle' ? musicId(page) : 'leaving'))
      .toMatch(/^(title|leaving)$/);
  });

  test('Space on the title closes the iris and opens the map', async ({ page }) => {
    await openGame(page);
    await waitForScene(page, 'Title');
    await pressUntilLeaving(page, 'Space');
    // The iris closes first (the title is still underneath), then the map opens.
    await waitForScene(page, 'Map');
    expect(await activeScenes(page)).toEqual(['Map']);
    expect(await sceneTexts(page, 'Map')).toContain('Pick a Level!');
    expect(await musicId(page)).toBe('map');
    expect(await audioState(page)).toBe('running');
  });

  test('a click on the title opens the map', async ({ page }) => {
    await openGame(page);
    await waitForScene(page, 'Title');
    await inputUntilLeaving(page, () => clickGame(page, 480, 300));
    await waitForScene(page, 'Map');
  });

  test('Enter on the map starts the selected level, through the iris', async ({ page }) => {
    await openGame(page);
    await titleToMap(page, 'Enter');
    await page.keyboard.press('Enter');
    await expect.poll(() => wipeState(page)).not.toBe('idle');
    await waitForScene(page, 'Level');
    expect((await activeScenes(page)).sort()).toEqual(['Hud', 'Level']);
    const s = await levelState(page);
    expect(s.id).toBe('1-1');
    expect(s.kind).toBe('acorn');
    expect(await musicId(page)).toBe('w1-1');
  });

  test('clicking an unlocked level node starts it; locked nodes do nothing', async ({ page }) => {
    await seedStorage(page, { 'captain-acorn-save-v1': saveJson({ unlocked: 1, lastPlayed: 0 }) });
    await openGame(page);
    await titleToMap(page);
    // Level 1-3 (x 600, row 1) is locked: clicking it changes nothing.
    await clickGame(page, 600, 121);
    expect(await wipeState(page)).toBe('idle');
    expect(await activeScenes(page)).toEqual(['Map']);
    // Level 1-2 (x 450) is open.
    await clickGame(page, 450, 121);
    await waitForScene(page, 'Level');
    expect((await levelState(page)).id).toBe('1-2');
  });

  test('arrow keys move the map selection, clamped to unlocked levels', async ({ page }) => {
    await seedStorage(page, { 'captain-acorn-save-v1': saveJson({ unlocked: 5, lastPlayed: 0 }) });
    await openGame(page);
    await titleToMap(page);
    const info = async () => (await sceneTexts(page, 'Map')).find((t) => /^\d-\d {2}/.test(t));
    expect(await info()).toBe('1-1  Rooftop Run');
    await page.keyboard.press('ArrowRight');
    await expect.poll(info).toBe('1-2  Pigeon Alley');
    await page.keyboard.press('ArrowDown');
    await expect.poll(info).toBe('2-2  Jungle Gym');
    // Level index 6 is locked (unlocked is 5), so this clamps at 2-2.
    await page.keyboard.press('ArrowRight');
    await expect.poll(info).toBe('2-2  Jungle Gym');
    await page.keyboard.press('ArrowUp');
    await expect.poll(info).toBe('1-2  Pigeon Alley');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await expect.poll(info).toBe('1-1  Rooftop Run');
  });

  test('Escape on the map returns to the title', async ({ page }) => {
    await openGame(page);
    await titleToMap(page);
    await page.keyboard.press('Escape');
    await waitForScene(page, 'Title');
    expect(await activeScenes(page)).toEqual(['Title']);
  });

  test('?level=N opens a level directly; a bad value falls back to the title', async ({ page }) => {
    await openGame(page, '?level=5');
    await waitForScene(page, 'Level');
    expect((await levelState(page)).id).toBe('2-2');
    for (const bad of ['99', '-1', 'abc', '1.5']) {
      await openGame(page, `?level=${bad}`);
      await waitForScene(page, 'Title');
      expect(await page.evaluate(() => (window as unknown as GameWindow).game.scene.isActive('Level'))).toBe(false);
    }
  });
});
