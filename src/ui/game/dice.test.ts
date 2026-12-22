import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { dieSides } from './dice';

const value = fc.integer({ min: 1, max: 6 });
const lean = fc.constantFrom(1 as const, -1 as const);

describe('the dice', () => {
  it('lies still with the rolled value towards the player and upright', async () => {
    await fc.assert(
      fc.property(value, lean, (n, way) => {
        const sides = dieSides(n, 0, 24, way);
        const front = sides.reduce((a, b) => (b.facing > a.facing ? b : a));
        expect(front.value).toBe(n);
        expect(front.facing).toBeGreaterThan(0.85);
        expect(front.shade).toBe(
          Math.min(...sides.filter((s) => s.facing > 0).map((s) => s.shade)),
        );
      }),
    );
  });

  it('is a cube all the way: opposite sides add up to 7 and at most three can be seen', async () => {
    await fc.assert(
      fc.property(value, lean, fc.double({ min: 0, max: 1, noNaN: true }), (n, way, left) => {
        const sides = dieSides(n, left, 24, way);
        const by = new Map(sides.map((s) => [s.value, s]));
        for (const s of sides) {
          const back = by.get(7 - s.value);
          expect(s.facing + (back?.facing ?? NaN)).toBeCloseTo(0);
          expect(s.matrix[4] + (back?.matrix[4] ?? NaN)).toBeCloseTo(0);
          // A side that can be seen is never drawn as a mirror image.
          const [a, b, c, d] = s.matrix;
          expect(a * d - b * c).toBeCloseTo(s.facing);
        }
        expect(sides.filter((s) => s.facing > 1e-9).length).toBeLessThanOrEqual(3);
      }),
    );
  });
});
