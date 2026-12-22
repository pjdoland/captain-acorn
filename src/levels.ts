/*
 * Level layouts. Each level is a 17-row grid of characters built with a small builder.
 *
 * Legend:
 *   .  empty            #  solid ground       =  one-way platform    D  diggable dirt (Dog)
 *   !  laser beam (Cat sneaks through)        T  trampoline (2 tiles wide)
 *   c  golden chain     h  heart              f  jetpack fuel
 *   S  start            C  checkpoint         E  exit flag           B  boss spawn
 *   b  baby croc        a  armored baby croc  p  robot pigeon
 *   1/2/3  hint sign showing Acorn / Dog / Cat
 *
 * Rows go 0 (top) to 16 (bottom). Normal ground top is row 13, so things on the ground sit in row 12.
 */

export interface LevelDef {
  id: string;
  world: 1 | 2;
  name: string;
  boss?: 'turkey' | 'croc';
  rows: string[];
}

export const WORLD_NAMES: Record<1 | 2, string> = {
  1: 'City Rooftops',
  2: 'School Playground',
};

const H = 17;

class LB {
  readonly g: string[][];
  constructor(readonly w: number) {
    this.g = Array.from({ length: H }, () => Array<string>(w).fill('.'));
  }
  set(x: number, y: number, ch: string): this {
    if (x >= 0 && x < this.w && y >= 0 && y < H) this.g[y][x] = ch;
    return this;
  }
  rect(x: number, y: number, w: number, h: number, ch: string): this {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) this.set(xx, yy, ch);
    return this;
  }
  ground(x: number, w: number, top = 13): this {
    return this.rect(x, top, w, H - top, '#');
  }
  plat(x: number, y: number, w: number): this {
    return this.rect(x, y, w, 1, '=');
  }
  chains(x: number, y: number, n: number): this {
    for (let i = 0; i < n; i++) this.set(x + i, y, 'c');
    return this;
  }
  dirtWall(x: number, w = 2, groundTop = 13): this {
    return this.rect(x, 0, w, groundTop, 'D');
  }
  laser(x: number, groundTop = 13): this {
    return this.rect(x, 0, 1, groundTop, '!');
  }
  rows(): string[] {
    return this.g.map((r) => r.join(''));
  }
}

function rooftopRun(): string[] {
  const b = new LB(120);
  b.ground(0, 22).set(2, 12, 'S').chains(7, 12, 4).chains(14, 10, 3);
  b.ground(25, 11).ground(36, 5, 11).set(31, 12, 'b').plat(27, 9, 3).chains(27, 8, 3).chains(37, 10, 3);
  b.ground(44, 20).set(46, 12, 'C').set(51, 12, 'b').rect(55, 11, 2, 2, '#').chains(55, 10, 2);
  b.set(59, 12, 'b').set(61, 12, 'h');
  b.ground(67, 10, 11).chains(69, 10, 6);
  b.ground(80, 40).plat(84, 10, 3).plat(89, 8, 3).chains(89, 7, 3).plat(94, 10, 3);
  b.set(82, 12, 'C').set(86, 12, 'b').set(99, 12, 'b').chains(102, 12, 5).set(114, 12, 'E');
  return b.rows();
}

function pigeonAlley(): string[] {
  const b = new LB(130);
  b.ground(0, 30).set(2, 12, 'S').set(6, 12, '1').chains(10, 12, 3).set(17, 6, 'p').set(22, 12, 'b').chains(24, 10, 3);
  b.ground(33, 14, 12).set(41, 6, 'p').plat(36, 9, 4).chains(36, 8, 4);
  b.ground(50, 24).set(52, 12, 'C').set(56, 12, 'h').set(60, 12, 'b').set(59, 6, 'p');
  b.rect(64, 10, 2, 3, '#').chains(64, 9, 2).set(68, 5, 'p').set(70, 12, 'b');
  b.ground(77, 8, 11).chains(78, 10, 3);
  b.ground(88, 8, 10).set(92, 5, 'p').chains(89, 9, 3);
  b.ground(99, 31).set(101, 12, 'C').set(104, 12, 'b').chains(104, 10, 8).set(110, 6, 'p').set(116, 12, 'b').set(124, 12, 'E');
  return b.rows();
}

function waterTowerClimb(): string[] {
  const b = new LB(110);
  b.ground(0, 20).set(2, 12, 'S').set(7, 12, '2').dirtWall(11).chains(14, 12, 3);
  b.ground(23, 8).set(25, 12, '1').set(28, 12, 'f');
  b.ground(31, 4, 5).chains(31, 4, 4);
  b.ground(37, 16, 6).set(39, 5, 'C').chains(42, 5, 5).set(46, 1, 'p').set(50, 5, 'b');
  b.ground(56, 14, 9).set(60, 8, 'b').plat(60, 5, 3).chains(60, 4, 3).set(66, 8, 'h');
  b.ground(73, 37).set(74, 12, 'C').set(76, 12, '2').dirtWall(78).chains(81, 12, 4).set(88, 7, 'p');
  b.set(92, 12, 'b').set(98, 12, 'b').set(105, 12, 'E');
  return b.rows();
}

function turkeyTower(): string[] {
  const b = new LB(30);
  b.ground(0, 30).rect(0, 0, 1, 13, '#').rect(29, 0, 1, 13, '#');
  b.plat(4, 9, 4).plat(22, 9, 4).plat(12, 6, 6);
  b.set(3, 12, 'S').set(22, 12, 'B').set(14, 5, 'h');
  return b.rows();
}

function recessRush(): string[] {
  const b = new LB(130);
  b.ground(0, 25).set(2, 12, 'S').chains(6, 12, 4).set(11, 12, 'T').chains(11, 5, 2);
  b.plat(16, 7, 4).chains(16, 6, 4).set(21, 12, 'b');
  b.ground(28, 20).set(30, 12, 'C').set(32, 12, '2');
  b.rect(35, 13, 4, 1, 'D').rect(35, 14, 4, 2, '.').chains(35, 15, 4).set(43, 12, 'b');
  b.ground(51, 25).set(55, 12, 'T').plat(58, 5, 5).chains(58, 4, 5);
  b.rect(64, 12, 1, 1, '#').rect(65, 11, 1, 2, '#').rect(66, 10, 1, 3, '#').chains(66, 9, 1);
  b.set(69, 6, 'p').set(72, 12, 'b');
  b.ground(79, 51).set(81, 12, 'C').set(84, 12, 'b').set(90, 12, 'b').set(95, 12, 'T').chains(95, 5, 2);
  b.plat(99, 8, 4).chains(99, 7, 4).set(104, 12, 'h').set(108, 6, 'p').set(112, 12, 'b').set(124, 12, 'E');
  return b.rows();
}

function jungleGym(): string[] {
  const b = new LB(130);
  b.ground(0, 30).set(2, 12, 'S').chains(7, 12, 4).set(14, 12, 'a');
  b.plat(18, 10, 5).plat(23, 7, 5).chains(23, 6, 5).set(27, 12, 'b');
  b.ground(33, 30).set(35, 12, 'C').set(40, 12, '3').laser(44).chains(47, 12, 4);
  b.set(50, 6, 'p').set(54, 12, 'a').plat(56, 9, 4).chains(56, 8, 4);
  b.ground(66, 64).set(68, 12, 'C').set(74, 12, 'a').set(80, 12, 'b').set(84, 12, 'T').chains(84, 4, 2);
  b.set(88, 5, 'p').set(92, 12, '3').laser(96).set(99, 12, 'h').set(104, 12, 'a');
  b.plat(106, 9, 4).chains(106, 8, 4).set(112, 12, 'a').set(124, 12, 'E');
  return b.rows();
}

function crocsHideout(): string[] {
  const b = new LB(140);
  b.ground(0, 24).set(2, 12, 'S').chains(5, 12, 3).set(9, 12, '2').dirtWall(13).set(18, 12, 'b');
  b.ground(27, 14).set(28, 12, 'C').set(31, 12, '1').set(34, 12, 'f');
  b.ground(41, 12, 5).chains(43, 4, 5).set(48, 1, 'p');
  b.ground(53, 20).set(58, 12, 'a').set(62, 12, '3').laser(66).chains(68, 12, 3);
  b.ground(76, 64).set(78, 12, 'C').set(82, 12, 'b').set(86, 6, 'p').set(88, 12, 'a').plat(90, 9, 4).chains(90, 8, 4);
  b.set(96, 12, '2').dirtWall(99).set(103, 12, 'h').set(106, 12, '3').laser(110);
  b.set(115, 12, 'a').set(120, 12, 'b').chains(124, 12, 5).set(134, 12, 'E');
  return b.rows();
}

function bigSandbox(): string[] {
  const b = new LB(30);
  b.ground(0, 30).rect(0, 0, 1, 13, '#').rect(29, 0, 1, 13, '#');
  b.plat(3, 9, 4).plat(23, 9, 4).plat(11, 6, 8);
  b.set(3, 12, 'S').set(21, 12, 'B').set(15, 5, 'h');
  return b.rows();
}

export const LEVELS: LevelDef[] = [
  { id: '1-1', world: 1, name: 'Rooftop Run', rows: rooftopRun() },
  { id: '1-2', world: 1, name: 'Pigeon Alley', rows: pigeonAlley() },
  { id: '1-3', world: 1, name: 'Water Tower Climb', rows: waterTowerClimb() },
  { id: '1-4', world: 1, name: 'Robot Turkey!', boss: 'turkey', rows: turkeyTower() },
  { id: '2-1', world: 2, name: 'Recess Rush', rows: recessRush() },
  { id: '2-2', world: 2, name: 'Jungle Gym', rows: jungleGym() },
  { id: '2-3', world: 2, name: "Croc's Hideout", rows: crocsHideout() },
  { id: '2-4', world: 2, name: 'The Crocodile!', boss: 'croc', rows: bigSandbox() },
];

export const BOSS_CHAINS = 10;

export function chainCount(def: LevelDef): number {
  const inMap = def.rows.join('').split('c').length - 1;
  return inMap + (def.boss ? BOSS_CHAINS : 0);
}
