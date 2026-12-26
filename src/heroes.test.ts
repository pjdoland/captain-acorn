import { describe, expect, it } from 'vitest';
import { HERO_KINDS, HERO_INFO } from './heroes';
import { HERO_COLOR } from './art';
import { textStyle, FONT, GAME_W, GAME_H, TILE } from './constants';

describe('heroes', () => {
  it('lists the three heroes in switch order (1, 2, 3 keys)', () => {
    expect(HERO_KINDS).toEqual(['acorn', 'dog', 'cat']);
  });

  it('has the heroes\' names', () => {
    expect(HERO_INFO.acorn.name).toBe('Captain Acorn');
    expect(HERO_INFO.dog.name).toBe('Captain Bones');
    expect(HERO_INFO.cat.name).toBe('Captain Catfood');
  });

  it.each(HERO_KINDS)('%s has info, a color and sensible movement numbers', (k) => {
    const info = HERO_INFO[k];
    expect(info.name.startsWith('Captain ')).toBe(true);
    expect(info.speed).toBeGreaterThan(150);
    expect(info.speed).toBeLessThan(400);
    expect(info.jump).toBeGreaterThan(400);
    expect(info.jump).toBeLessThan(800);
    expect(Number.isInteger(HERO_COLOR[k])).toBe(true);
  });

  it('gives every hero a different name and color', () => {
    expect(new Set(HERO_KINDS.map((k) => HERO_INFO[k].name)).size).toBe(3);
    expect(new Set(HERO_KINDS.map((k) => HERO_COLOR[k])).size).toBe(3);
  });

  it('keeps Cat the fastest and highest jumper, and Dog the slowest', () => {
    const { acorn, dog, cat } = HERO_INFO;
    expect(cat.speed).toBeGreaterThan(acorn.speed);
    expect(acorn.speed).toBeGreaterThan(dog.speed);
    expect(cat.jump).toBeGreaterThan(acorn.jump);
    expect(acorn.jump).toBeGreaterThan(dog.jump);
  });
});

describe('constants', () => {
  it('uses a 960x540 screen of 32px tiles', () => {
    expect([GAME_W, GAME_H, TILE]).toEqual([960, 540, 32]);
    expect(GAME_H / TILE).toBeCloseTo(16.875);
  });

  it('builds a bold, centred text style with a scaled outline', () => {
    expect(textStyle(24)).toEqual({
      fontFamily: FONT, fontSize: '24px', color: '#ffffff', stroke: '#1e293b', strokeThickness: 4, fontStyle: 'bold', align: 'center',
    });
    expect(textStyle(60, '#fde047', '#000').strokeThickness).toBe(10);
    expect(textStyle(60, '#fde047', '#000')).toMatchObject({ color: '#fde047', stroke: '#000' });
    // Never thinner than 4px, so small labels stay readable.
    expect(textStyle(8).strokeThickness).toBe(4);
  });
});
