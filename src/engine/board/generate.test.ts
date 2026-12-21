import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { Rng, seedToState } from '../rng';
import { generateBoard, validateBoard } from './generate';
import { topology } from './topology';

const make = (seed: string, balance: 'standard' | 'strict' = 'standard') =>
  generateBoard(new Rng(seedToState(seed)), { layout: 'random', balance });

describe('board generation', () => {
  it('is identical for the same seed and different for another', () => {
    expect(make('seed-one-aaaa')).toEqual(make('seed-one-aaaa'));
    expect(make('seed-one-aaaa')).not.toEqual(make('seed-two-bbbb'));
  });

  it('makes valid boards for many seeds (standard and strict)', async () => {
    await fc.assert(
      fc.property(fc.string({ minLength: 8, maxLength: 24 }), (seed) => {
        expect(validateBoard(make(seed), 'standard')).toEqual([]);
      }),
      { numRuns: 300 },
    );
    for (let i = 0; i < 40; i += 1) {
      expect(validateBoard(make(`strict-seed-${i}`, 'strict'), 'strict')).toEqual([]);
    }
  });

  it('has the fixed beginner layout, valid and independent of the seed', () => {
    const a = generateBoard(new Rng(seedToState('x1234567')), {
      layout: 'beginner',
      balance: 'standard',
    });
    const b = generateBoard(new Rng(seedToState('y7654321')), {
      layout: 'beginner',
      balance: 'standard',
    });
    expect(a).toEqual(b);
    expect(validateBoard(a)).toEqual([]);
  });

  it('places terrain roughly uniformly over positions (shuffle bias check)', () => {
    const t = topology();
    const centre = 'h0,0';
    const counts: Record<string, number> = {};
    const runs = 1900;
    for (let i = 0; i < runs; i += 1) {
      const terrain = make(`bias-${i}`).hexes[centre]?.terrain ?? 'desert';
      counts[terrain] = (counts[terrain] ?? 0) + 1;
    }
    expect(t.hexes).toContain(centre);
    // Expected shares: forest/pasture/fields 4/19, hills/mountains 3/19, desert 1/19.
    expect(Math.abs((counts.forest ?? 0) / runs - 4 / 19)).toBeLessThan(0.04);
    expect(Math.abs((counts.hills ?? 0) / runs - 3 / 19)).toBeLessThan(0.04);
    expect(Math.abs((counts.desert ?? 0) / runs - 1 / 19)).toBeLessThan(0.03);
  });
});
