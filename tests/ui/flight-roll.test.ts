import { describe, expect, it } from 'vitest';
import { roll } from '../../src/ui/flight/roll';

/** The same numbers on every run, spread like Math.random. */
function numbers(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let n = Math.imul(a ^ (a >>> 15), 1 | a);
    n = (n + Math.imul(n ^ (n >>> 7), 61 | n)) ^ n;
    return ((n ^ (n >>> 14)) >>> 0) / 2 ** 32;
  };
}
const sum = ([a, b]: readonly [number, number]) => a + b;

describe('the dice of the home screen', () => {
  it('shows only sides that a die has, at both ends of the range', () => {
    expect(roll(() => 0, 0)).toEqual([1, 1]);
    expect(roll(() => 1 - Number.EPSILON, 0)).toEqual([6, 6]);
    expect(roll(() => 0, 5)).toEqual([1, 6]);
    expect(roll(() => 1 - Number.EPSILON, 5)).toEqual([6, 1]);
  });

  it('can show every pair, and a seven about once in six', () => {
    const random = numbers(7);
    const seen = new Map<string, number>();
    let sevens = 0;
    const rolls = 36_000;
    for (let n = 0; n < rolls; n += 1) {
      const dice = roll(random, n % 5);
      seen.set(dice.join(), (seen.get(dice.join()) ?? 0) + 1);
      if (sum(dice) === 7) sevens += 1;
    }
    expect(seen.size).toBe(36);
    for (const times of seen.values()) expect(Math.abs(times - 1000)).toBeLessThan(200);
    expect(sevens / rolls).toBeCloseTo(1 / 6, 1);
    expect(Math.abs(sevens - rolls / 6)).toBeLessThan(350);
  });

  it('is always a seven at the sixth roll in a row, in all six ways', () => {
    const random = numbers(3);
    const seen = new Set<string>();
    for (let n = 0; n < 500; n += 1) {
      const dice = roll(random, 5 + (n % 3));
      expect(sum(dice)).toBe(7);
      seen.add(dice.join());
    }
    expect(seen.size).toBe(6);
  });
});
