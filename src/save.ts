export interface SaveData {
  version: number;
  unlocked: number;
  best: Record<string, number>;
  /** Levels whose secret gem has been found. */
  secrets: Record<string, boolean>;
  muted: boolean;
  lastPlayed: number;
  /** 'easy' | 'medium' | 'hard' (see difficulty.ts). */
  difficulty: string;
}

const KEY = 'captain-acorn-save-v1';
/** Written first, so a save interrupted halfway through never leaves only a broken copy. */
const BACKUP_KEY = `${KEY}.backup`;
const VERSION = 2;
/** Highest level index (there are 16 levels, 0 to 15). */
const MAX_LEVEL = 15;

function defaults(): SaveData {
  return { version: VERSION, unlocked: 0, best: {}, secrets: {}, muted: false, lastPlayed: 0, difficulty: 'easy' };
}

const isInt = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;

/** Checks every field and falls back to its default when it is missing or wrong. */
function sanitize(raw: unknown): SaveData {
  const d = defaults();
  if (!raw || typeof raw !== 'object') return d;
  const r = raw as Record<string, unknown>;
  const best: Record<string, number> = {};
  if (r.best && typeof r.best === 'object') {
    for (const [k, v] of Object.entries(r.best as Record<string, unknown>)) {
      if (/^\d-\d$/.test(k) && isInt(v, 0, 999)) best[k] = v;
    }
  }
  const secrets: Record<string, boolean> = {};
  if (r.secrets && typeof r.secrets === 'object') {
    for (const [k, v] of Object.entries(r.secrets as Record<string, unknown>)) {
      if (/^\d-\d$/.test(k) && v === true) secrets[k] = true;
    }
  }
  return {
    version: VERSION,
    unlocked: isInt(r.unlocked, 0, MAX_LEVEL + 1) ? r.unlocked : d.unlocked,
    best,
    secrets,
    muted: typeof r.muted === 'boolean' ? r.muted : d.muted,
    lastPlayed: isInt(r.lastPlayed, 0, MAX_LEVEL + 1) ? r.lastPlayed : d.lastPlayed,
    difficulty: ['easy', 'medium', 'hard'].includes(r.difficulty as string) ? (r.difficulty as string) : d.difficulty,
  };
}

function read(key: string): unknown {
  const raw = localStorage.getItem(key);
  return raw ? JSON.parse(raw) : null;
}

export function loadSave(): SaveData {
  try {
    const main = read(KEY);
    if (main) return sanitize(main);
  } catch {
    // The main copy is unreadable: fall through to the backup.
  }
  try {
    const backup = read(BACKUP_KEY);
    if (backup) return sanitize(backup);
  } catch {
    // Storage can be blocked (private mode); the game still works without it.
  }
  return defaults();
}

export function writeSave(data: SaveData): void {
  try {
    const json = JSON.stringify(sanitize(data));
    localStorage.setItem(BACKUP_KEY, json);
    localStorage.setItem(KEY, json);
  } catch {
    // Ignore: progress just won't persist.
  }
}

export interface LevelResult {
  /** More chains than ever before on this level. */
  newBest: boolean;
  /** This finish opened a level that was locked. */
  unlockedNew: boolean;
}

export function recordLevel(index: number, id: string, chains: number, secretFound: boolean): LevelResult {
  const s = loadSave();
  const before = s.best[id];
  const newBest = before !== undefined && chains > before;
  s.best[id] = Math.max(before ?? 0, chains);
  if (secretFound) s.secrets[id] = true;
  const unlockedNew = index + 1 > s.unlocked && index + 1 <= MAX_LEVEL;
  s.unlocked = Math.max(s.unlocked, index + 1);
  s.lastPlayed = Math.min(index + 1, MAX_LEVEL);
  writeSave(s);
  return { newBest, unlockedNew };
}

export function totalChains(): number {
  return Object.values(loadSave().best).reduce((a, b) => a + b, 0);
}
