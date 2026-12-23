import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { paintSchema } from '../../src/engine';
import {
  CLASSIC_PAINT,
  PAINT_LIMIT,
  isPaintFree,
  nearestFreePaint,
  paintDistance,
  paintOf,
} from '../../src/protocol';

const paint = fc
  .integer({ min: 0, max: 0xffffff })
  .map((n) => `#${n.toString(16).padStart(6, '0')}`);

describe('how different two player colours look', () => {
  it('goes from 0 for the same to 1 from black to white', () => {
    expect(paintDistance('#123456', '#123456')).toBe(0);
    expect(paintDistance('#000000', '#ffffff')).toBeCloseTo(1, 3);
  });

  it('is the same both ways', async () => {
    await fc.assert(
      fc.property(paint, paint, (a, b) => {
        expect(paintDistance(a, b)).toBeCloseTo(paintDistance(b, a), 12);
      }),
    );
  });

  it('refuses what looks alike and allows what does not', () => {
    const free = (a: string, b: string) => isPaintFree(a, [b]);
    expect(free('#2f62d8', '#3a70e0')).toBe(false); // two close blues
    expect(free('#e2502b', '#d0409a')).toBe(true); // the closest two of the classic four
    expect(free('#2f62d8', '#e2502b')).toBe(true);
  });

  it('keeps the classic four apart', () => {
    const all = Object.values(CLASSIC_PAINT);
    all.forEach((p, i) => {
      expect(isPaintFree(p, all.slice(i + 1))).toBe(true);
    });
  });
});

describe('the nearest free colour', () => {
  it('is always free, valid, and the wish itself when that is free', async () => {
    await fc.assert(
      fc.property(paint, fc.array(paint, { maxLength: 3 }), (wanted, taken) => {
        const got = nearestFreePaint(wanted, taken);
        expect(paintSchema.safeParse(got).success).toBe(true);
        expect(isPaintFree(got, taken)).toBe(true);
        if (isPaintFree(wanted, taken)) expect(got).toBe(wanted);
      }),
    );
  });

  it('stays close to the wish', async () => {
    await fc.assert(
      fc.property(paint, paint, (wanted, taken) => {
        // Out of the other colour's reach and one step of the search, wherever the wish lies.
        expect(paintDistance(wanted, nearestFreePaint(wanted, [taken]))).toBeLessThan(
          PAINT_LIMIT * 2,
        );
      }),
    );
  });
});

describe('the colour of a player', () => {
  it('is their own, or the one of their shape in games from before there was a choice', () => {
    expect(paintOf({ colour: 'c3', paint: '#123456' })).toBe('#123456');
    expect(paintOf({ colour: 'c3' })).toBe(CLASSIC_PAINT.c3);
  });
});
