import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { REST, follow, zoomAt, type FlatView } from '../../src/ui/game/flat-view';
import { newlyBuilt } from '../../src/ui/game/use-placed';

const box = { width: 400, height: 300 };
const under = (v: FlatView, p: { x: number; y: number }) => ({
  x: (p.x - v.x) / v.scale,
  y: (p.y - v.y) / v.scale,
});

describe('moving the flat board', () => {
  it('follows one finger', () => {
    expect(follow(REST, [{ x: 100, y: 100 }], [{ x: 130, y: 80 }], box)).toEqual({
      x: 30,
      y: -20,
      scale: 1,
    });
  });

  it('keeps what lies between two fingers there while it grows', () => {
    const before = [
      { x: 150, y: 150 },
      { x: 250, y: 150 },
    ];
    const after = [
      { x: 110, y: 160 },
      { x: 310, y: 160 },
    ];
    const v = follow(REST, before, after, box);
    expect(v.scale).toBeCloseTo(2);
    expect(under(v, { x: 210, y: 160 }).x).toBeCloseTo(200);
    expect(under(v, { x: 210, y: 160 }).y).toBeCloseTo(150);
  });

  it('never loses the board, whatever the fingers do', async () => {
    const p = fc.record({
      x: fc.integer({ min: -500, max: 900 }),
      y: fc.integer({ min: -500, max: 900 }),
    });
    const some = fc.array(p, { minLength: 1, maxLength: 3 });
    await fc.assert(
      fc.property(fc.array(fc.tuple(some, some), { maxLength: 12 }), (moves) => {
        const v = moves.reduce((acc, [a, b]) => follow(acc, a, b, box), REST);
        const middle = under(v, { x: 200, y: 150 });
        expect(middle.x).toBeGreaterThanOrEqual(-0.01);
        expect(middle.x).toBeLessThanOrEqual(400.01);
        expect(middle.y).toBeGreaterThanOrEqual(-0.01);
        expect(middle.y).toBeLessThanOrEqual(300.01);
        expect(v.scale).toBeGreaterThanOrEqual(0.7);
        expect(v.scale).toBeLessThanOrEqual(4);
      }),
    );
  });

  it('stops zooming at its limits', () => {
    expect(zoomAt(REST, { x: 0, y: 0 }, 100, box).scale).toBe(4);
    expect(zoomAt(REST, { x: 0, y: 0 }, 0.01, box).scale).toBe(0.7);
  });
});

describe('what drops onto the board', () => {
  it('is a new road, a new house or a house that became a city, and nothing else', () => {
    const a = { seat: 's0', kind: 'settlement' } as const;
    const city = { seat: 's0', kind: 'city' } as const;
    type Pieces = Parameters<typeof newlyBuilt>[0];
    const at = (buildings: Pieces['buildings'], roads: Pieces['roads'] = {}) => ({
      buildings,
      roads,
    });
    expect(newlyBuilt(at({ v1: a }), at({ v1: { ...a } }))).toEqual([]);
    expect(newlyBuilt(at({ v1: a }), at({ v1: a, v2: a }))).toEqual(['v2']);
    expect(newlyBuilt(at({ v1: a, v2: a }), at({ v1: city, v2: a }))).toEqual(['v1']);
    expect(newlyBuilt(at({ v1: a }, { e1: 's0' }), at({ v1: a }, { e1: 's0', e2: 's1' }))).toEqual([
      'e2',
    ]);
  });
});
