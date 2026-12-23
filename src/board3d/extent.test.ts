import { describe, expect, it } from 'vitest';
import { STANDARD_RADIUS, extentOf, shadowBox } from './extent';
import { hexToWorld, hexesWithin } from './layout';

describe('how far a board reaches', () => {
  it('is two rings around the middle on the standard island', () => {
    const { x, z, radius } = extentOf(hexesWithin(2));
    expect([x, z]).toEqual([0, 0]);
    expect(radius).toBeCloseTo(STANDARD_RADIUS, 9);
    expect(extentOf([]).radius).toBe(STANDARD_RADIUS);
  });

  it('is measured from the middle of the land, wherever that lies', () => {
    const row = Array.from({ length: 15 }, (_, q) => ({ q, r: 0 }));
    const { x, z, radius } = extentOf(row);
    expect(x).toBeCloseTo(7 * Math.sqrt(3), 9);
    expect(z).toBe(0);
    expect(radius).toBeCloseTo(7.5 * Math.sqrt(3), 9);
    for (const tile of row)
      expect(Math.hypot(hexToWorld(tile, 1).x - x)).toBeLessThanOrEqual(radius);
  });
});

describe('the shadow map', () => {
  const corners = (w: number, h: number) =>
    [-1, 1].flatMap((i) => [-1, 1].map((k) => ({ x: (i * w) / 2, y: (k * h) / 2 })));

  it('is the same as ever for a board as small as the standard one', () => {
    const standard = {
      left: -6.5,
      right: 6.5,
      bottom: -6.5,
      top: 6.5,
      width: 2048,
      height: 2048,
    };
    expect(shadowBox(corners(11, 9))).toEqual(standard);
    expect(shadowBox([])).toEqual(standard);
  });

  it('covers a bigger board, as sharp where memory allows it', () => {
    const wide = shadowBox(corners(24, 8));
    expect(wide.left).toBeLessThan(-12);
    expect(wide.right).toBeGreaterThan(12);
    expect(wide.width).toBeLessThanOrEqual(4096);
    expect(wide.width / (wide.right - wide.left)).toBeGreaterThan(140);
    const huge = shadowBox(corners(28, 26));
    expect(huge.width * huge.height).toBeLessThan(9_100_000);
    expect(shadowBox(corners(28, 26), 2048).width).toBeLessThanOrEqual(2048);
  });
});
