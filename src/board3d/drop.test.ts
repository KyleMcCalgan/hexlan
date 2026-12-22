import { describe, expect, it } from 'vitest';
import { DROP_MS, dropAt } from './drop';

describe('a piece dropping onto the board', () => {
  it('only comes down, squashes when it lands, and ends exactly as built', () => {
    const steps = Array.from({ length: 57 }, (_, i) => dropAt(i * 10));
    for (const [i, s] of steps.entries()) {
      expect(s.lift).toBeGreaterThanOrEqual(0);
      expect(s.lift).toBeLessThanOrEqual(steps[i - 1]?.lift ?? Infinity);
    }
    expect(steps[0]?.lift).toBeGreaterThan(1);
    expect(Math.min(...steps.map((s) => s.tall))).toBeLessThan(0.8);
    expect(dropAt(DROP_MS)).toEqual({ lift: 0, tall: 1, wide: 1 });
    // No jump at the end.
    expect(dropAt(DROP_MS - 1).tall).toBeCloseTo(1, 2);
  });
});
