import { TILE } from './constants';
import { EDGE_LEFT, EDGE_RIGHT, EDGE_UNDER, TOP_EDGES, FILL_EDGES, FILL_VARIANTS, rng } from './draw';
import type { DecalTheme } from './artScenes';
import type { HeroKind } from './heroes';
import type { LevelDef } from './levels';

/*
 * Pure level-layout helpers used by LevelScene: which tileset frame each grid cell uses, which tileset a
 * level draws with, where the ground decals go and which hero a blocking tile needs. Kept free of Phaser
 * so they can be unit tested.
 */

/** Tile indexes in each world's tileset (edge variants of the ground come after these: see autoTiles). */
export const T_PLATFORM = 2;
export const T_DIRT = 3;
export const T_CRACKED = 4;
/** Decal kinds per theme (see DECALS in artScenes). */
export const DECAL_KINDS = 4;

/**
 * Which ground frame a '#' cell uses: a top (open above) or a fill, picked by which sides are open,
 * so platform ends and pit walls get rims and rounded corners. Plain fill gets a random variant.
 */
export function terrainFrame(rows: string[], x: number, y: number, levelIndex: number): number {
  const solid = (cx: number, cy: number) => {
    if (cx < 0 || cx >= rows[0].length || cy >= rows.length) return true;
    if (cy < 0) return false;
    return '#DX'.includes(rows[cy][cx]);
  };
  const top = !(y > 0 && rows[y - 1][x] === '#');
  const mask = (solid(x - 1, y) ? 0 : EDGE_LEFT) | (solid(x + 1, y) ? 0 : EDGE_RIGHT) | (solid(x, y + 1) ? 0 : EDGE_UNDER);
  if (top) return TOP_EDGES + mask;
  if (mask) return FILL_EDGES + mask;
  const h = (Math.imul(x + 1, 73856093) ^ Math.imul(y + 1, 19349663) ^ Math.imul(levelIndex + 1, 83492791)) >>> 0;
  const pick = h % 3;
  return pick === 0 ? FILL_EDGES : FILL_VARIANTS[pick - 1];
}

/** The tilemap data for a level grid: a tileset frame per cell, or -1 for empty. */
export function mapData(rows: string[], levelIndex: number): number[][] {
  return rows.map((r, y) =>
    Array.from(r, (ch, x) => {
      if (ch === '#') return terrainFrame(rows, x, y, levelIndex);
      if (ch === '=') return T_PLATFORM;
      if (ch === 'D') return T_DIRT;
      if (ch === 'X') return T_CRACKED;
      return -1;
    }),
  );
}

/** The tileset texture a level draws its ground with. */
export function tilesetKey(def: LevelDef): string {
  return def.theme === 'ship' ? 'tilesship' : `tiles${def.world}`;
}

/** The decal set a level uses: its special theme, or its world's. */
export function decalTheme(def: LevelDef): DecalTheme {
  return def.theme ?? (['city', 'playground', 'reef', 'desert'] as const)[def.world - 1];
}

export interface DecalPlacement {
  /** World position of the decal's bottom centre. */
  x: number;
  y: number;
  /** Frame name in the 'decals' texture. */
  frame: string;
  flip: boolean;
}

/**
 * Where a level's ground decals go: a few seeded spots on flat, open ground with nothing placed just
 * above or beside. The same level always gets the same decals.
 */
export function decalPlacements(rows: string[], levelIndex: number, theme: DecalTheme): DecalPlacement[] {
  const out: DecalPlacement[] = [];
  const r = rng(9173 + levelIndex * 7919);
  const clear = (x: number, y: number) => y < 0 || x < 0 || x >= rows[0].length || '.bakmspj'.includes(rows[y][x]);
  let last = -10;
  for (let y = 1; y < rows.length; y++) {
    for (let x = 1; x < rows[y].length - 1; x++) {
      const roll = r();
      if (rows[y][x] !== '#' || rows[y - 1][x] === '#' || x - last < 3 || roll > 0.13) continue;
      // Only on flat ground with nothing placed just above or beside.
      if (rows[y][x - 1] !== '#' || rows[y][x + 1] !== '#') continue;
      let ok = true;
      for (let dx = -2; dx <= 2 && ok; dx++) ok = clear(x + dx, y - 1) && clear(x + dx, y - 2);
      if (!ok) continue;
      const frame = `${theme}-${Math.floor(r() * DECAL_KINDS)}`;
      const px = x * TILE + TILE / 2 + (r() - 0.5) * 10;
      const flip = r() < 0.5;
      out.push({ x: px, y: y * TILE + 3, frame, flip });
      last = x;
    }
    last = -10;
  }
  return out;
}

/** The hero whose power clears a blocking tile (dirt: Dog digs; cracked rock: Acorn's acorns), if any. */
export function heroForTile(index: number | undefined): HeroKind | null {
  if (index === T_DIRT) return 'dog';
  if (index === T_CRACKED) return 'acorn';
  return null;
}
