import {
  test, expect, openGame, waitForScene, sceneTexts, allTexts, pressUntilLeaving, seedStorage, saveJson, activeScenes, type GameWindow,
} from './helpers';

test.describe('ending', () => {
  test('the ending party runs, shows the certificate totals, and Space returns to the map', async ({ page }) => {
    await seedStorage(page, {
      'captain-acorn-save-v1': saveJson({ unlocked: 16, lastPlayed: 15, best: { '1-1': 7, '1-2': 3 }, secrets: { '1-1': true } }),
    });
    await openGame(page);
    await waitForScene(page, 'Title');
    await page.evaluate(() => {
      const g = (window as unknown as GameWindow).game;
      g.scene.stop('Title');
      g.scene.start('Ending');
    });
    await waitForScene(page, 'Ending');
    const texts = await sceneTexts(page, 'Ending');
    expect(texts).toEqual(expect.arrayContaining(['HOORAY!', 'The golden chains are back!']));
    const cert = await allTexts(page, 'Ending');
    expect(cert).toContain('Hero Evan');
    // Chain total (7 + 3) and one secret gem.
    expect(cert).toContain('10');
    expect(cert).toContain('1');
    await expect.poll(() => page.evaluate(() => (window as unknown as { currentMusicId: () => string | null }).currentMusicId())).toBe('ending');
    // Input is only accepted after a short delay, so a held key can't skip the party.
    await pressUntilLeaving(page, 'Space');
    await waitForScene(page, 'Map');
    expect(await activeScenes(page)).toEqual(['Map']);
  });
});
