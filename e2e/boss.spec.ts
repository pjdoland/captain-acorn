import type { Page } from '@playwright/test';
import { LEVELS, chainCount } from '../src/levels';
import {
  test, expect, openLevel, levelState, recordFrames, frameLog, allTexts, reachExit, readSave, pressUntilLeaving, waitForScene,
  type GameWindow,
} from './helpers';

const BOSS_NAMES: Record<string, string> = { turkey: 'Robot Turkey', croc: 'The Crocodile', shark: 'Robo Shark', sphinx: 'Robo Sphinx' };

/** The boss intro has finished: no steps left and the hero can move again. */
async function waitForIntroDone(page: Page): Promise<void> {
  await expect
    .poll(() =>
      page.evaluate(() => {
        const lv = (window as unknown as GameWindow).game.scene.getScene('Level') as unknown as { introSteps: unknown[]; player: { frozen: boolean } };
        return lv.introSteps.length === 0 && !lv.player.frozen;
      }),
    )
    .toBe(true);
}

/**
 * Beats the boss by driving its state: it is made dizzy (the only time it can be hurt), then takes hits
 * through the same takeHit() the hero's stomps and acorns use, until it is out of health.
 */
async function defeatBoss(page: Page): Promise<number> {
  return page.evaluate(() => {
    const lv = (window as unknown as GameWindow).game.scene.getScene('Level') as unknown as {
      boss: { dead: boolean; hitUntil: number; setMode(m: string, ms: number): void; takeHit(n: number): boolean };
    };
    const b = lv.boss;
    b.setMode('tired', 1e9);
    let hits = 0;
    while (!b.dead && hits < 100) {
      b.hitUntil = 0;
      if (b.takeHit(1)) hits++;
    }
    return hits;
  });
}

test.describe('boss levels', () => {
  LEVELS.forEach((def, index) => {
    if (!def.boss) return;
    const name = BOSS_NAMES[def.boss];
    test(`${def.id} ${name}: intro, defeat, and the win flow`, async ({ page }) => {
      await recordFrames(page);
      await openLevel(page, index);
      const s0 = await levelState(page);
      expect(s0.boss).toMatchObject({ name, dead: false });

      // Intro: the hero is held still while the camera visits the boss and it roars, then play starts.
      await waitForIntroDone(page);
      const log = await frameLog(page);
      expect(log.heroFrozen).toBe(true);
      expect(log.levelTexts).toContain(`${name.toUpperCase()}!`);
      await expect.poll(async () => (await levelState(page)).boss?.mode).not.toBe('intro');
      // The HUD shows the boss's name over its health bar.
      expect(await allTexts(page, 'Hud', true)).toContain(name);

      // A hit when the boss isn't dizzy does nothing.
      const blocked = await page.evaluate(() => {
        const lv = (window as unknown as GameWindow).game.scene.getScene('Level') as unknown as { boss: { vulnerable: boolean; hp: number; takeHit(n: number): boolean } };
        if (lv.boss.vulnerable) return true;
        const hp = lv.boss.hp;
        return !lv.boss.takeHit(1) && lv.boss.hp === hp;
      });
      expect(blocked).toBe(true);

      const hits = await defeatBoss(page);
      expect(hits).toBeGreaterThan(0);
      const s1 = await levelState(page);
      expect(s1.boss).toMatchObject({ dead: true, hp: 0 });
      // The win: a banner, a shower of chains, and the exit flag appears.
      await expect.poll(async () => (await frameLog(page)).levelTexts).toContain('YOU DID IT!');
      expect(await allTexts(page, 'Hud', true)).not.toContain(name);
      await reachExit(page);
      await expect.poll(() => allTexts(page, 'Level')).toContain('Great Job!');
      // The tally ends on the chains collected (some of the boss's chain shower may land on the hero).
      const got = (await levelState(page)).chainsGot;
      await expect.poll(() => allTexts(page, 'Level')).toContain(`${got} / ${chainCount(def)}`);
      const save = await readSave(page);
      // Beating the last boss marks the whole game finished (unlocked is one past the last level).
      expect(save?.unlocked).toBe(index + 1);

      await pressUntilLeaving(page, 'Space');
      const last = index === LEVELS.length - 1;
      await waitForScene(page, last ? 'Ending' : 'Map');
    });
  });
});
