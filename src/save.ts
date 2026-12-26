export interface SaveData {
  unlocked: number;
  best: Record<string, number>;
  muted: boolean;
  lastPlayed: number;
  /** 'easy' | 'medium' | 'hard' (see difficulty.ts). */
  difficulty: string;
}

const KEY = 'captain-acorn-save-v1';

function defaults(): SaveData {
  return { unlocked: 0, best: {}, muted: false, lastPlayed: 0, difficulty: 'easy' };
}

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...defaults(), ...(JSON.parse(raw) as Partial<SaveData>) };
  } catch {
    // Storage can be blocked (private mode); the game still works without it.
  }
  return defaults();
}

export function writeSave(data: SaveData): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    // Ignore: progress just won't persist.
  }
}

export function recordLevel(index: number, id: string, chains: number): void {
  const s = loadSave();
  s.best[id] = Math.max(s.best[id] ?? 0, chains);
  s.unlocked = Math.max(s.unlocked, index + 1);
  s.lastPlayed = index + 1;
  writeSave(s);
}

export function totalChains(): number {
  return Object.values(loadSave().best).reduce((a, b) => a + b, 0);
}
