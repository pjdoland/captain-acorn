import { GAME_W, GAME_H } from './constants';

/*
 * Small pure timing and geometry helpers pulled out of scenes and entities so they can be unit tested:
 * the hero's idle animation, the iris wipe, and the level-complete tally.
 */

// ---------------------------------------------------------------- hero idle

/** Standing still this long starts a little fidget (and again every FIDGET_EVERY after that). */
export const FIDGET_AFTER = 4000;
export const FIDGET_EVERY = 7000;
export const FIDGET_MS = 960;

/**
 * The idle pose texture suffix for a hero that has stood still for `idleFor` ms: a fidget now and then,
 * a blink while `time` is before `blinkUntil`, otherwise the plain idle pose.
 */
export function idleFrame(idleFor: number, time: number, blinkUntil: number): 'idle' | 'blink' | 'fidget' {
  if (idleFor > FIDGET_AFTER) {
    const t = (idleFor - FIDGET_AFTER) % FIDGET_EVERY;
    if (t < FIDGET_MS) return Math.floor(t / 160) % 2 ? 'idle' : 'fidget';
  }
  return time < blinkUntil ? 'blink' : 'idle';
}

// ---------------------------------------------------------------- iris wipe

/** Time for a full iris close or open. */
export const WIPE_MS = 400;

/** The iris radius that uncovers the whole screen from (x, y), plus a little margin. */
export function irisMaxRadius(x: number, y: number): number {
  return Math.hypot(Math.max(x, GAME_W - x), Math.max(y, GAME_H - y)) + 8;
}

/** How long the iris takes to go from one radius to another: a full sweep takes WIPE_MS. */
export function irisDuration(from: number, to: number, maxRadius: number): number {
  return WIPE_MS * (Math.abs(to - from) / Math.max(1, maxRadius));
}

// ---------------------------------------------------------------- level-complete tally

export interface TallySchedule {
  /** When each chain ticks up (ms after the card opens); one entry per chain. */
  ticks: number[];
  /** When the "ALL CHAINS!" / "NEW BEST!" callout shows (if there is one). */
  callout: number | null;
  /** When the crown drops in (perfect runs only). */
  crown: number | null;
  /** When the gem slides in (secret found only). */
  gem: number | null;
  /** When the tally is finished and a tap moves on. */
  done: number;
}

const TALLY_START = 350;

/** Timings of the level-complete tally: chains count up, then the crown drops in, then the gem slides in. */
export function tallySchedule(chainsGot: number, hasCallout: boolean, perfect: boolean, secretFound: boolean): TallySchedule {
  const tickMs = chainsGot > 0 ? Math.min(90, 700 / chainsGot) : 0;
  const ticks: number[] = [];
  for (let i = 1; i <= chainsGot; i++) ticks.push(TALLY_START + i * tickMs);
  let t = TALLY_START + chainsGot * tickMs + 200;
  const callout = hasCallout ? t : null;
  let crown: number | null = null;
  let gem: number | null = null;
  if (perfect) {
    crown = t;
    t += 450;
  }
  if (secretFound) {
    gem = t;
    t += 300;
  }
  return { ticks, callout, crown, gem, done: t };
}
