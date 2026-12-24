// Small things both the simple player and the shared knowledge (know/) use.
import type { Random } from './types';

/** The best of a list; ties go to chance, so that games differ. */
export function best<T>(list: readonly T[], score: (item: T) => number, random: Random): T | null {
  let found: T[] = [];
  let top = -Infinity;
  for (const item of list) {
    const value = score(item);
    if (value > top) [top, found] = [value, [item]];
    else if (value === top) found.push(item);
  }
  return found[Math.floor(random() * found.length)] ?? null;
}

/** Ways in 36 to roll a number. */
export function pips(token: number | null | undefined): number {
  return token === null || token === undefined ? 0 : 6 - Math.abs(7 - token);
}
