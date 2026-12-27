import type { Page } from '@playwright/test';
import { LEVELS, chainCount } from '../src/levels';
import {
  test, expect, openGame, openLevel, levelState, waitForScene, teleport, allTexts, readSave, pressUntilLeaving, reachExit,
  seedStorage, saveJson, sceneTexts, titleToMap, type GameWindow,
} from './helpers';

/** World position of the active chain nearest the hero. */
async function nearestChain(page: Page): Promise<{ x: number; y: number }> {
  const c = await page.evaluate(() => {
    const lv = (window as unknown as GameWindow).game.scene.getScene('Level') as unknown as {
      player: { x: number; y: number };
      children: { list: Phaser.GameObjects.GameObject[] };
    };
    const chains = lv.children.list.filter((o) => o.active && o.getData?.('type') === 'chain') as Phaser.GameObjects.Sprite[];
    chains.sort((a, b) => Math.abs(a.x - lv.player.x) - Math.abs(b.x - lv.player.x));
    return chains[0] ? { x: chains[0].x, y: chains[0].y } : null;
  });
  if (!c) throw new Error('no chains left');
  return c;
}

/** Waits for the level-complete card ('Great Job!'). */
async function waitForCard(page: Page): Promise<void> {
  await expect.poll(() => allTexts(page, 'Level')).toContain('Great Job!');
}

test.describe('chains, finishing a level, and saving progress', () => {
  test('grabbing a chain bumps the HUD counter', async ({ page }) => {
    await openLevel(page, 0);
    const total = chainCount(LEVELS[0]);
    expect(await allTexts(page, 'Hud')).toContain(`0 / ${total}`);
    const c = await nearestChain(page);
    await teleport(page, c.x, c.y);
    await expect.poll(async () => (await levelState(page)).chainsGot).toBeGreaterThanOrEqual(1);
    const got = (await levelState(page)).chainsGot;
    await expect.poll(() => allTexts(page, 'Hud')).toContain(`${got} / ${total}`);
  });

  test('walking onto the exit flag shows the card; continuing returns to the map with the next level unlocked', async ({ page }) => {
    await openGame(page);
    await titleToMap(page);
    await page.keyboard.press('Space');
    await waitForScene(page, 'Level');
    // Grab one chain first so the save has something to record.
    const c = await nearestChain(page);
    await teleport(page, c.x, c.y);
    await expect.poll(async () => (await levelState(page)).chainsGot).toBeGreaterThanOrEqual(1);
    const got = (await levelState(page)).chainsGot;

    await reachExit(page);
    await waitForCard(page);
    // The HUD is gone under the card.
    expect(await page.evaluate(() => (window as unknown as GameWindow).game.scene.isActive('Hud'))).toBe(false);
    // The tally counts up to the chains collected.
    await expect.poll(() => allTexts(page, 'Level')).toContain(`${got} / ${chainCount(LEVELS[0])}`);

    const save = await readSave(page);
    expect(save).toMatchObject({ unlocked: 1, lastPlayed: 1, best: { '1-1': got } });

    // Space skips the tally, then continues; the iris closes and the map opens on level 1-2.
    await pressUntilLeaving(page, 'Space');
    await waitForScene(page, 'Map');
    await expect.poll(async () => (await sceneTexts(page, 'Map')).find((t) => /^\d-\d {2}/.test(t))).toBe('1-2  Pigeon Alley');
    // The map's unlock animation finishes and leaves 1-2 selected and playable.
    await expect
      .poll(() =>
        page.evaluate(() => {
          const m = (window as unknown as GameWindow).game.scene.getScene('Map') as unknown as { animating: boolean; sel: number };
          return !m.animating && m.sel === 1;
        }),
      )
      .toBe(true);
    await page.keyboard.press('Enter');
    await waitForScene(page, 'Level');
    expect((await levelState(page)).id).toBe('1-2');
  });

  test('a lower score never replaces a best, and replaying keeps the unlock', async ({ page }) => {
    await seedStorage(page, { 'captain-acorn-save-v1': saveJson({ unlocked: 3, lastPlayed: 3, best: { '1-1': 5 } }) });
    await openLevel(page, 0);
    await reachExit(page);
    await waitForCard(page);
    const save = await readSave(page);
    expect(save).toMatchObject({ unlocked: 3, best: { '1-1': 5 }, lastPlayed: 1 });
  });

  test('a new best shows NEW BEST! on the card', async ({ page }) => {
    await seedStorage(page, { 'captain-acorn-save-v1': saveJson({ unlocked: 1, best: { '1-1': 0 } }) });
    await openLevel(page, 0);
    const c = await nearestChain(page);
    await teleport(page, c.x, c.y);
    await expect.poll(async () => (await levelState(page)).chainsGot).toBeGreaterThanOrEqual(1);
    await reachExit(page);
    await waitForCard(page);
    await expect.poll(() => allTexts(page, 'Level', true)).toContain('NEW BEST!');
  });

  test('collecting every chain earns ALL CHAINS! and a crown on the map', async ({ page }) => {
    await openLevel(page, 0);
    const total = chainCount(LEVELS[0]);
    // Pick up every chain by walking the hero onto each one in turn.
    await page.evaluate(() => {
      const lv = (window as unknown as GameWindow).game.scene.getScene('Level') as unknown as { player: { invulnUntil: number } };
      lv.player.invulnUntil = Number.MAX_SAFE_INTEGER;
    });
    for (let guard = 0; guard < total + 5; guard++) {
      const s = await levelState(page);
      if (s.chainsGot >= total) break;
      const c = await nearestChain(page);
      await teleport(page, c.x, c.y);
      await expect.poll(async () => (await levelState(page)).chainsGot).toBeGreaterThan(s.chainsGot);
    }
    expect((await levelState(page)).chainsGot).toBe(total);
    await reachExit(page);
    await waitForCard(page);
    await expect.poll(() => allTexts(page, 'Level', true)).toContain('ALL CHAINS!');
    expect((await readSave(page))?.best).toEqual({ '1-1': total });
    await pressUntilLeaving(page, 'Space');
    await waitForScene(page, 'Map');
    const crowns = await page.evaluate(() =>
      (window as unknown as GameWindow).game.scene.getScene('Map').children.list.filter((o) => (o as Phaser.GameObjects.Image).texture?.key === 'crown').length,
    );
    expect(crowns).toBe(1);
  });
});
