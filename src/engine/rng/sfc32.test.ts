import { describe, expect, it } from 'vitest';
import { Rng, seedToState } from './sfc32';

describe('sfc32', () => {
  it('is deterministic for a seed and differs between seeds', () => {
    const a = new Rng(seedToState('alpha-seed'));
    const b = new Rng(seedToState('alpha-seed'));
    const c = new Rng(seedToState('other-seed'));
    const run = (r: Rng) => Array.from({ length: 8 }, () => r.nextU32());
    expect(run(a)).toEqual(run(b));
    expect(run(new Rng(seedToState('alpha-seed')))).not.toEqual(run(c));
  });

  // Frozen vectors: changing the algorithm changes outcomes and needs a RULES_VERSION bump.
  it('matches its frozen test vector', () => {
    const r = new Rng(seedToState('hexlan-vector'));
    expect(Array.from({ length: 4 }, () => r.nextU32())).toMatchInlineSnapshot(`
      [
        2563459730,
        2127381100,
        1668780213,
        1262817306,
      ]
    `);
  });

  it('draws dice in 1..6 and ints in range, roughly uniformly', () => {
    const r = new Rng(seedToState('dice'));
    const counts = [0, 0, 0, 0, 0, 0];
    for (let i = 0; i < 6000; i += 1) {
      const d = r.die();
      expect(d).toBeGreaterThanOrEqual(1);
      expect(d).toBeLessThanOrEqual(6);
      counts[d - 1] = (counts[d - 1] ?? 0) + 1;
    }
    for (const c of counts) expect(Math.abs(c - 1000)).toBeLessThan(150);
  });

  it('shuffles without losing or duplicating items, and leaves the input alone', () => {
    const r = new Rng(seedToState('shuffle'));
    const input = [1, 2, 3, 4, 5, 6, 7, 8];
    const out = r.shuffle(input);
    expect(input).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect([...out].sort()).toEqual(input);
  });

  it('resumes from a saved state', () => {
    const a = new Rng(seedToState('resume'));
    a.nextU32();
    const b = new Rng(a.state());
    expect(b.nextU32()).toBe(a.nextU32());
  });
});
