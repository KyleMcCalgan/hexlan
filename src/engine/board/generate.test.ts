import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { Rng, seedToState } from '../rng';
import { generateBoard, terrainsApart, validateBoard, type Board } from './generate';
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

  it('has no equal numbers together on either beginner island (D-122)', () => {
    for (const terrainApart of [undefined, true] as const) {
      const rng = new Rng(seedToState('x1234567'));
      const board = generateBoard(rng, { layout: 'beginner', balance: 'strict', terrainApart });
      expect(validateBoard(board, 'strict')).toEqual([]);
    }
  });

  describe('with the same terrain apart (D-120)', () => {
    const apart = (seed: string, layout: 'random' | 'beginner' = 'random') =>
      generateBoard(new Rng(seedToState(seed)), {
        layout,
        balance: 'standard',
        terrainApart: true,
      });

    it('never puts two tiles of one terrain together, on boards that are valid otherwise', async () => {
      await fc.assert(
        fc.property(fc.string({ minLength: 8, maxLength: 24 }), (seed) => {
          const board = apart(seed);
          expect(terrainsApart(board.hexes)).toBe(true);
          expect(validateBoard(board)).toEqual([]);
          expect(apart(seed)).toEqual(board);
        }),
        { numRuns: 500 },
      );
    });

    it('has a beginner island of its own, with the numbers of the other one', () => {
      const board = apart('x1234567', 'beginner');
      expect(terrainsApart(board.hexes)).toBe(true);
      expect(validateBoard(board)).toEqual([]);
      const before = generateBoard(new Rng(seedToState('x1234567')), {
        layout: 'beginner',
        balance: 'standard',
      });
      expect(terrainsApart(before.hexes)).toBe(false);
      const numbers = (b: Board) => Object.entries(b.hexes).map(([h, c]) => [h, c.token]);
      expect(numbers(board)).toEqual(numbers(before));
    });

    it('still puts every terrain in the middle and at the edge', () => {
      const runs = 1500;
      for (const place of ['h0,0', 'h0,-2']) {
        const counts: Record<string, number> = {};
        for (let i = 0; i < runs; i += 1) {
          const terrain = apart(`bias-${i}`).hexes[place]?.terrain ?? '';
          counts[terrain] = (counts[terrain] ?? 0) + 1;
        }
        // Not the plain shares: three tiles of a kind fit in the middle more easily than four.
        for (const terrain of ['forest', 'pasture', 'fields', 'hills', 'mountains'])
          expect((counts[terrain] ?? 0) / runs, `${terrain} at ${place}`).toBeGreaterThan(0.08);
        expect(counts.desert ?? 0, place).toBeGreaterThan(0);
      }
    });

    it('leaves the boards of games without it as they were', () => {
      // Replays are built again from the seed. This one was made by the app before the option.
      const names = Object.values(make('seed-one-aaaa').hexes).map((c) => c.terrain[0]);
      expect(names.join('')).toBe('ffdppfffmpmfhmhfpfh');
    });
  });

  /** The harbours of the owner's picture: row from the top, tile in the row from the left, side of the tile. */
  const FRAME = [
    [0, 0, 'NW'],
    [0, 1, 'NE'],
    [1, 3, 'NE'],
    [2, 4, 'E'],
    [3, 3, 'SE'],
    [4, 1, 'SE'],
    [4, 0, 'SW'],
    [3, 0, 'W'],
    [1, 0, 'W'],
  ] as const;
  const frameEdges = FRAME.map(([row, column, side]) => {
    const t = topology();
    const inRow = t.hexes
      .filter((h) => t.hexCoord[h]?.r === row - 2)
      .sort((a, b) => (t.hexCoord[a]?.q ?? 0) - (t.hexCoord[b]?.q ?? 0));
    const sides = ['NE', 'E', 'SE', 'SW', 'W', 'NW'];
    return t.hexEdges[inRow[column] ?? '']?.[sides.indexOf(side)];
  }).sort();

  it('always puts the harbours in the same nine places, on both layouts', () => {
    const edges = (b: Board) => b.harbours.map((h) => h.edge).sort();
    for (let i = 0; i < 200; i += 1) expect(edges(make(`frame-${i}`))).toEqual(frameEdges);
    const rng = new Rng(seedToState('x1234567'));
    const beginner = generateBoard(rng, { layout: 'beginner', balance: 'standard' });
    expect(edges(beginner)).toEqual(frameEdges);
  });

  it('shuffles the kinds of harbour over those places', () => {
    const at = new Set<string>();
    for (let i = 0; i < 200; i += 1)
      for (const h of make(`kinds-${i}`).harbours) at.add(`${h.edge} ${h.kind}`);
    expect(at.size).toBe(9 * 6);
  });

  it('calls a board invalid when a harbour stands elsewhere or twice in one place', () => {
    const board = make('seed-one-aaaa');
    const move = (edge: string) => ({
      ...board,
      harbours: board.harbours.map((h, i) => (i === 0 ? { ...h, edge } : h)),
    });
    expect(validateBoard(move(topology().coastRing[0] ?? ''))).toHaveLength(1);
    expect(validateBoard(move(board.harbours[1]?.edge ?? ''))).toEqual(['harbours share an edge']);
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
