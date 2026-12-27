import { LEVELS, chainCount } from '../src/levels';
import { test, expect, openLevel, levelState, activeScenes, allTexts } from './helpers';

test.describe('every level loads and runs', () => {
  LEVELS.forEach((def, index) => {
    test(`${def.id} ${def.name}`, async ({ page }) => {
      await openLevel(page, index);
      const start = await levelState(page);
      expect(start.id).toBe(def.id);
      expect(start.chainsTotal).toBe(chainCount(def));
      expect(start.hearts).toBe(3);
      expect(start.boss !== null).toBe(!!def.boss);
      // About a second of game time runs with no errors (the fixture fails the test on any).
      await expect.poll(async () => (await levelState(page)).clock, { timeout: 20_000 }).toBeGreaterThan(start.clock + 1000);
      expect((await activeScenes(page)).sort()).toEqual(['Hud', 'Level']);
      const hud = await allTexts(page, 'Hud');
      expect(hud).toContain(`0 / ${chainCount(def)}`);
      const s = await levelState(page);
      expect(s.finished).toBe(false);
      expect(s.hearts).toBeGreaterThan(0);
    });
  });
});
