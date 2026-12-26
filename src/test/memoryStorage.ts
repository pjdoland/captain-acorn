import { vi } from 'vitest';

/** An in-memory localStorage, installed as a global. Set `failWrites` / `failReads` to act like blocked storage. */
export class MemoryStorage {
  data = new Map<string, string>();
  failWrites = false;
  failReads = false;
  get length(): number {
    return this.data.size;
  }
  key(i: number): string | null {
    return [...this.data.keys()][i] ?? null;
  }
  getItem(k: string): string | null {
    if (this.failReads) throw new Error('SecurityError: storage is blocked');
    return this.data.has(k) ? this.data.get(k)! : null;
  }
  setItem(k: string, v: string): void {
    if (this.failWrites) throw new Error('QuotaExceededError');
    this.data.set(k, String(v));
  }
  removeItem(k: string): void {
    this.data.delete(k);
  }
  clear(): void {
    this.data.clear();
  }
}

/** Installs a fresh MemoryStorage as `localStorage` (undo with vi.unstubAllGlobals). */
export function installStorage(): MemoryStorage {
  const s = new MemoryStorage();
  vi.stubGlobal('localStorage', s);
  return s;
}
