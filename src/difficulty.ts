import { loadSave, writeSave } from './save';

export type Difficulty = 'easy' | 'medium' | 'hard';
export const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];

export interface DifficultySettings {
  label: string;
  /** Button color on the map. */
  color: number;
  maxHearts: number;
  /** Multiplier on small enemies' speed. */
  enemySpeed: number;
  /** Multiplier on bosses' movement speed. */
  bossSpeed: number;
  /** Multiplier on bosses' health. */
  bossHp: number;
  /** How long a boss stays dizzy (the window when it can be hurt). */
  bossRestMs: number;
  /** Multiplier on the time between boss shots (lower shoots more often). */
  shotDelay: number;
  /** Multiplier on boss projectile speed. */
  projectileSpeed: number;
  /** Flashing safe time after getting hurt. */
  invulnMs: number;
  /** Touching a checkpoint refills hearts. */
  checkpointRefill: boolean;
  /** Running out of hearts sends you back to the start of the level instead of the last checkpoint. */
  restartOnOut: boolean;
  /** Lasers and electric barriers cost a heart (otherwise they only push back). */
  lasersHurt: boolean;
  /** Falling into a pit floats you back to the last ground you stood on, with no heart lost. */
  pitRescue: boolean;
  /** How close (px) chains drift toward the hero. */
  magnetRadius: number;
}

export const DIFFICULTY: Record<Difficulty, DifficultySettings> = {
  // Easy is the original game, tuned for a 5-year-old.
  easy: {
    label: 'Easy', color: 0x22c55e, maxHearts: 3, enemySpeed: 1, bossSpeed: 1, bossHp: 1, bossRestMs: 3200,
    shotDelay: 1, projectileSpeed: 1, invulnMs: 1500, checkpointRefill: true, restartOnOut: false,
    lasersHurt: false, pitRescue: true, magnetRadius: 56,
  },
  medium: {
    label: 'Medium', color: 0xf59e0b, maxHearts: 3, enemySpeed: 1.25, bossSpeed: 1.12, bossHp: 1.3, bossRestMs: 2500,
    shotDelay: 0.8, projectileSpeed: 1.15, invulnMs: 1300, checkpointRefill: true, restartOnOut: false,
    lasersHurt: true, pitRescue: false, magnetRadius: 40,
  },
  hard: {
    label: 'Hard', color: 0xef4444, maxHearts: 2, enemySpeed: 1.5, bossSpeed: 1.25, bossHp: 1.6, bossRestMs: 1900,
    shotDelay: 0.65, projectileSpeed: 1.3, invulnMs: 1000, checkpointRefill: false, restartOnOut: true,
    lasersHurt: true, pitRescue: false, magnetRadius: 40,
  },
};

export function getDifficulty(): Difficulty {
  const d = loadSave().difficulty as Difficulty;
  return DIFFICULTIES.includes(d) ? d : 'easy';
}

export function setDifficulty(d: Difficulty): void {
  const s = loadSave();
  s.difficulty = d;
  writeSave(s);
}

export function difficultySettings(): DifficultySettings {
  return DIFFICULTY[getDifficulty()];
}
