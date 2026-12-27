/*
 * Level layouts. Each level is a 17-row grid of characters built with a small builder.
 *
 * Legend:
 *   .  empty            #  solid ground       =  one-way platform    D  diggable dirt (Dog)
 *   !  laser beam (Cat sneaks through)        T  trampoline (2 tiles wide)
 *   c  golden chain     h  heart              f  jetpack fuel
 *   S  start            C  checkpoint         E  exit flag           B  boss spawn
 *   X  cracked rock (Acorn's acorns break it)
 *   b  baby croc        a  armored baby croc  p  flyer (pigeon, fish or vulture, by world)
 *   k  robo crab        j  jellyfish          m  mummy               s  scarab beetle
 *   G  secret gem (one hidden per level)   *  sparkle, a hint that a secret is near
 *   W  seesaw (5 tiles wide, starting here): land on the high end to flip it
 *   1/2/3  hint sign showing Acorn / Dog / Cat
 *
 * World 3 is underwater (water: true): everyone swims, and '!' barriers are electric.
 *
 * Rows go 0 (top) to 16 (bottom). Normal ground top is row 13, so things on the ground sit in row 12.
 */

export type WorldId = 1 | 2 | 3 | 4;
export type BossKind = 'turkey' | 'croc' | 'shark' | 'sphinx';

export interface LevelDef {
  id: string;
  world: WorldId;
  name: string;
  boss?: BossKind;
  /** Underwater level: heroes swim instead of jumping. */
  water?: boolean;
  /** A special look: 'tomb' (underground, inside a pyramid) or 'ship' (sunken shipwreck). */
  theme?: 'tomb' | 'ship';
  rows: string[];
}

export const WORLD_NAMES: Record<WorldId, string> = {
  1: 'City Rooftops',
  2: 'School Playground',
  3: 'Underwater Reef',
  4: 'Desert Pyramids',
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
  chainsV(x: number, y: number, n: number): this {
    for (let i = 0; i < n; i++) this.set(x, y + i, 'c');
    return this;
  }
  dirtWall(x: number, w = 2, groundTop = 13, top = 0): this {
    return this.rect(x, top, w, groundTop - top, 'D');
  }
  crackWall(x: number, w = 2, groundTop = 13, top = 0): this {
    return this.rect(x, top, w, groundTop - top, 'X');
  }
  laser(x: number, groundTop = 13, top = 0): this {
    return this.rect(x, top, 1, groundTop - top, '!');
  }
  /**
   * A small closed room on the ground (rows y..12) with a door column on its left made of
   * cracked rock ('X', Acorn), dirt ('D', Dog) or laser ('!', Cat). Interior is x+1 .. x+w-1.
   * It is only 3 tiles tall (roof included) so every hero can jump over it: a secret room must never
   * block the way to the exit.
   */
  room(x: number, w: number, door: 'X' | 'D' | '!', y = 11): this {
    this.rect(x, y - 1, w + 1, 1, '#');
    this.rect(x + w, y, 1, 13 - y, '#');
    return this.rect(x, y, 1, 13 - y, door);
  }
  /** A hollow under the floor with a 3-wide dirt hatch at x..x+2 (Dog digs down into it). */
  pocket(x: number): this {
    this.rect(x, 13, 3, 1, 'D');
    return this.rect(x - 1, 14, 5, 2, '.');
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
  // Secret: a high ledge only Acorn's jetpack reaches.
  b.plat(70, 4, 4).set(71, 3, 'G').chains(72, 3, 2).set(72, 6, '*');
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
  // Secret: a hollow under the floor that Dog digs down into.
  b.pocket(112).set(113, 15, 'G').chains(111, 15, 2).chains(114, 15, 2).set(113, 11, '*');
  return b.rows();
}

function waterTowerClimb(): string[] {
  const b = new LB(110);
  b.ground(0, 20).set(2, 12, 'S').set(7, 12, '2').dirtWall(11).chains(14, 12, 3);
  b.ground(23, 8).set(25, 12, '1').set(28, 12, 'f');
  b.ground(31, 4, 5).chains(31, 4, 4);
  b.ground(37, 16, 6).set(39, 5, 'C').chains(42, 5, 5).set(50, 5, 'b');
  b.ground(56, 14, 9).set(60, 8, 'b').plat(60, 5, 3).chains(60, 4, 3).set(66, 8, 'h');
  b.ground(73, 37).set(74, 12, 'C').set(76, 12, '2').dirtWall(78).chains(81, 12, 4).set(88, 7, 'p');
  b.set(92, 12, 'b').set(103, 12, 'b').set(105, 12, 'E');
  // Secret: a room behind cracked rock that Acorn's acorns break open.
  b.room(95, 6, 'X').set(98, 12, 'G').chains(96, 12, 2).chains(99, 12, 2).set(94, 9, '*');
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
  b.rect(35, 13, 4, 1, 'D').rect(35, 14, 4, 2, '.').chains(35, 15, 4).set(36, 14, 'G').set(37, 11, '*').set(43, 12, 'b');
  b.ground(51, 25).set(55, 12, 'T').plat(58, 5, 5).chains(58, 4, 5);
  b.rect(64, 12, 1, 1, '#').rect(65, 11, 1, 2, '#').rect(66, 10, 1, 3, '#').chains(66, 9, 1);
  b.set(69, 6, 'p').set(67, 12, 'W').set(73, 12, 'b');
  b.ground(79, 51).set(81, 12, 'C').set(84, 12, 'b').set(90, 12, 'b').set(95, 12, 'T').chains(95, 5, 2);
  b.plat(99, 8, 4).chains(99, 7, 4).set(104, 12, 'h').set(108, 6, 'p').set(112, 12, 'b').set(124, 12, 'E');
  return b.rows();
}

function jungleGym(): string[] {
  const b = new LB(130);
  b.ground(0, 30).set(2, 12, 'S').chains(7, 12, 4).set(24, 12, 'a');
  b.plat(18, 10, 5).plat(23, 7, 5).chains(23, 6, 5).set(27, 12, 'b');
  b.ground(33, 30).set(35, 12, 'C').set(40, 12, '3').laser(44).chains(47, 12, 4);
  b.set(50, 6, 'p').set(54, 12, 'a').plat(56, 9, 4).chains(56, 8, 4);
  b.ground(66, 64).set(68, 12, 'C').set(72, 12, 'a').set(76, 12, 'W').set(80, 12, 'b').set(84, 12, 'T').chains(84, 4, 2);
  b.set(88, 5, 'p').set(92, 12, '3').laser(96).set(99, 12, 'h').set(104, 12, 'a');
  b.plat(106, 9, 4).chains(106, 8, 4).set(112, 12, 'a').set(124, 12, 'E');
  // Secret: a room behind a laser that only a sneaking Cat gets into.
  b.room(114, 6, '!').set(117, 12, 'G').chains(115, 12, 2).chains(118, 12, 2).set(113, 6, '*');
  return b.rows();
}

function crocsHideout(): string[] {
  const b = new LB(140);
  b.ground(0, 24).set(2, 12, 'S').chains(5, 12, 3).set(9, 12, '2').dirtWall(13).set(18, 12, 'b');
  b.ground(27, 14).set(28, 12, 'C').set(31, 12, '1').set(34, 12, 'f');
  b.ground(41, 12, 5).chains(43, 4, 5);
  b.ground(53, 20).set(58, 12, 'a').set(62, 12, '3').laser(66).chains(68, 12, 3);
  b.ground(76, 64).set(78, 12, 'C').set(82, 12, 'b').set(86, 6, 'p').set(88, 12, 'a').plat(90, 9, 4).chains(90, 8, 4);
  // Secret: a chamber above a dirt ceiling that Dog digs up into.
  b.rect(83, 7, 7, 1, '#').rect(83, 8, 1, 3, '#').rect(89, 8, 1, 3, '#').rect(84, 10, 5, 1, 'D');
  b.set(86, 9, 'G').chains(84, 9, 2).chains(87, 9, 2).set(86, 11, '*');
  b.set(96, 12, '2').dirtWall(99).set(103, 12, 'h').set(106, 12, '3').laser(110);
  b.set(113, 12, 'a').set(117, 12, 'W').set(120, 12, 'b').chains(124, 12, 5).set(134, 12, 'E');
  return b.rows();
}

function bigSandbox(): string[] {
  const b = new LB(30);
  b.ground(0, 30).rect(0, 0, 1, 13, '#').rect(29, 0, 1, 13, '#');
  b.plat(3, 9, 4).plat(23, 9, 4).plat(11, 6, 8);
  b.set(3, 12, 'S').set(21, 12, 'B').set(15, 5, 'h');
  return b.rows();
}

// ---------------------------------------------------------------- World 3: Underwater Reef

function bubbleBay(): string[] {
  const b = new LB(110);
  b.ground(0, 110).set(2, 12, 'S').chains(6, 10, 4).chains(10, 6, 3).set(20, 6, 'p');
  b.ground(18, 4, 11).plat(24, 8, 4).chains(24, 7, 4).set(28, 12, 'k').set(32, 7, 'j');
  b.set(36, 12, 'C').chainsV(40, 3, 6).set(44, 5, 'j').set(48, 9, 'j');
  b.set(52, 12, '1').crackWall(56).chains(60, 12, 4).set(64, 5, 'p').set(66, 12, 'k');
  b.ground(70, 6, 10).chains(70, 9, 6).set(78, 12, 'C').set(82, 6, 'j').set(88, 4, 'p').set(96, 12, 'k');
  // Secret: a grotto behind cracked rock (Acorn).
  b.room(86, 5, 'X').set(89, 12, 'G').chains(87, 12, 2).set(90, 12, 'c').set(85, 9, '*');
  b.chains(95, 4, 5).set(104, 12, 'E');
  return b.rows();
}

function jellyfishJungle(): string[] {
  const b = new LB(120);
  b.ground(0, 120).set(2, 12, 'S').set(19, 8, 'j').chainsV(16, 2, 4);
  b.set(22, 12, '2').dirtWall(26).set(30, 12, 'k').set(33, 12, 'C').set(38, 5, 'p').plat(40, 8, 5).chains(40, 7, 5);
  b.set(46, 12, '3').laser(50).chains(53, 12, 3).set(56, 6, 'j').set(60, 10, 'j').set(58, 12, 'k');
  b.ground(64, 5, 10).chains(64, 9, 5).set(70, 12, 'C').set(74, 4, 'p').set(82, 8, 'p');
  // Secret: a cave behind a sand wall (Dog).
  b.room(75, 5, 'D').set(78, 12, 'G').chains(76, 12, 2).set(79, 12, 'c').set(74, 9, '*');
  b.set(84, 12, '1').crackWall(87).chains(91, 6, 4).set(95, 7, 'j').set(98, 12, 'k').chains(102, 12, 5).set(112, 12, 'E');
  // A big bloom of extra jellyfish, spread across the water with swim gaps between them.
  for (const [x, y] of [
    [20, 3], [23, 6], [31, 7], [35, 4], [36, 9], [43, 3], [44, 9], [47, 6], [54, 3], [62, 4],
    [67, 5], [72, 8], [79, 6], [85, 5], [93, 9], [101, 4], [105, 9], [108, 6], [110, 3],
  ]) b.set(x, y, 'j');
  return b.rows();
}

function sunkenShip(): string[] {
  const b = new LB(130);
  b.ground(0, 130).set(2, 12, 'S').chains(5, 9, 3).set(18, 3, 'p');
  b.ground(14, 30, 10).rect(20, 5, 8, 5, '#').chains(21, 4, 6).set(32, 9, 'k').set(38, 9, 'k');
  b.set(46, 12, '2').dirtWall(49).set(53, 12, 'C').set(57, 6, 'j').set(61, 9, 'j');
  b.set(64, 12, '3').laser(67).chains(70, 12, 4).set(74, 5, 'p').set(78, 12, 'k');
  b.set(82, 12, 'C').set(86, 12, '1').crackWall(89).chainsV(94, 3, 6).set(98, 5, 'j').set(102, 9, 'j').set(106, 6, 'p');
  b.plat(108, 8, 4).chains(108, 7, 4).set(122, 12, 'k').chains(118, 12, 4).set(124, 12, 'E');
  // Secret: the captain's cabin behind an electric barrier (Cat).
  b.room(112, 5, '!').set(115, 12, 'G').chains(113, 12, 2).set(110, 6, '*');
  return b.rows();
}

function sharkReef(): string[] {
  const b = new LB(30);
  b.ground(0, 30).rect(0, 0, 1, 13, '#').rect(29, 0, 1, 13, '#');
  b.plat(4, 9, 4).plat(22, 9, 4);
  b.set(3, 12, 'S').set(20, 6, 'B').set(15, 4, 'h');
  return b.rows();
}

// ---------------------------------------------------------------- World 4: Desert Pyramids

function desertDunes(): string[] {
  const b = new LB(125);
  b.ground(0, 24).set(2, 12, 'S').chains(6, 12, 4).chains(17, 10, 3);
  b.ground(27, 14, 12).set(35, 11, 'm').set(39, 11, 's').plat(30, 8, 3).chains(30, 7, 3);
  b.ground(44, 22).set(46, 12, 'C').set(52, 6, 'p').set(55, 12, 's').set(59, 12, 'm');
  b.rect(62, 12, 1, 1, '#').rect(63, 11, 1, 2, '#').rect(64, 10, 1, 3, '#').chains(64, 9, 1);
  b.ground(69, 10, 11).chains(70, 10, 6);
  b.ground(82, 43).set(84, 12, 'C').set(88, 12, '2').dirtWall(91).set(96, 12, 'm').set(102, 12, 's');
  b.set(105, 5, 'p').chains(108, 12, 5).set(118, 12, 'E');
  // Secret: a ledge high above the dunes that only Acorn's jetpack reaches.
  b.plat(97, 3, 4).set(98, 2, 'G').chains(99, 2, 2).set(99, 6, '*');
  return b.rows();
}

function pyramidSteps(): string[] {
  const b = new LB(130);
  b.ground(0, 30).set(2, 12, 'S').chains(6, 12, 3).set(20, 5, 'p');
  b.ground(18, 3, 12).ground(21, 3, 11).ground(24, 3, 10).ground(27, 3, 9).chains(19, 10, 2).chains(25, 8, 2).set(25, 9, 'm');
  b.ground(30, 8, 8).set(31, 7, 'C').set(34, 7, '1');
  b.ground(38, 10, 2).chains(39, 1, 8);
  b.ground(48, 25).set(52, 12, 'm').set(57, 12, 'm').set(61, 12, '3').laser(64).chains(66, 12, 4);
  b.ground(76, 54).set(78, 12, 'C').set(82, 12, 's').set(86, 5, 'p').set(90, 12, 'm').plat(92, 9, 4).chains(92, 8, 4);
  // Secret: a hollow under the floor (Dog digs down).
  b.pocket(84).set(85, 15, 'G').chains(83, 15, 2).chains(86, 15, 2).set(85, 11, '*');
  b.set(98, 12, '2').dirtWall(101).set(105, 12, 'h').set(110, 12, 'm').set(114, 12, 's').chains(117, 12, 5).set(124, 12, 'E');
  return b.rows();
}

function mummyTomb(): string[] {
  const b = new LB(130);
  b.rect(0, 0, 130, 2, '#');
  b.ground(0, 40).ground(43, 42).ground(88, 42);
  b.set(2, 12, 'S').chains(6, 12, 4).set(20, 12, 'm').set(37, 12, 's').plat(18, 6, 4).chains(18, 5, 4);
  b.set(24, 12, '2').dirtWall(27, 2, 13, 2).set(32, 12, 'm').set(34, 12, 'C');
  b.set(46, 12, '3').laser(49, 13, 2).chains(51, 12, 3).set(55, 12, 'm').set(58, 4, 'p').set(60, 12, 'm');
  b.set(64, 12, 'C').set(66, 12, 'f').set(67, 12, '1').ground(70, 8, 5).chains(71, 4, 6).set(80, 12, 's').set(83, 12, 'm');
  b.set(90, 12, 'C').set(92, 12, 'h').set(96, 12, 's').set(100, 12, 'm').plat(103, 9, 4).chains(103, 8, 4);
  b.set(110, 12, 'm').chains(112, 12, 4).set(124, 12, 'E');
  // Secret: a burial chamber behind cracked stone (Acorn).
  b.room(116, 5, 'X').set(119, 12, 'G').chains(117, 12, 2).set(115, 9, '*');
  return b.rows();
}

function sphinxSands(): string[] {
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
  { id: '3-1', world: 3, name: 'Bubble Bay', water: true, rows: bubbleBay() },
  { id: '3-2', world: 3, name: 'Jellyfish Jungle', water: true, rows: jellyfishJungle() },
  { id: '3-3', world: 3, name: 'Sunken Ship', water: true, theme: 'ship', rows: sunkenShip() },
  { id: '3-4', world: 3, name: 'Robo Shark!', boss: 'shark', water: true, rows: sharkReef() },
  { id: '4-1', world: 4, name: 'Desert Dunes', rows: desertDunes() },
  { id: '4-2', world: 4, name: 'Pyramid Steps', rows: pyramidSteps() },
  { id: '4-3', world: 4, name: 'Mummy Tomb', theme: 'tomb', rows: mummyTomb() },
  { id: '4-4', world: 4, name: 'Robo Sphinx!', boss: 'sphinx', rows: sphinxSands() },
];

export const BOSS_CHAINS = 10;
/** Each seesaw launches a bundle of this many chains the first time it flips. */
export const SEESAW_CHAINS = 3;

export function chainCount(def: LevelDef): number {
  const all = def.rows.join('');
  const inMap = all.split('c').length - 1;
  const seesaws = all.split('W').length - 1;
  return inMap + seesaws * SEESAW_CHAINS + (def.boss ? BOSS_CHAINS : 0);
}
