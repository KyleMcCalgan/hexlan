import { describe, expect, it } from 'vitest';
import { hexCenter, hexCorners } from './geometry';

describe('geometry', () => {
  it('places corner 0 at the top of a pointy-top hex', () => {
    const corners = hexCorners({ x: 0, y: 0 }, 10);
    expect(corners[0]?.x).toBeCloseTo(0);
    expect(corners[0]?.y).toBeCloseTo(-10);
    expect(corners[3]?.y).toBeCloseTo(10);
  });
  it('spaces neighbouring hexes by sqrt(3) * size', () => {
    const a = hexCenter({ q: 0, r: 0 }, 10);
    const b = hexCenter({ q: 1, r: 0 }, 10);
    expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeCloseTo(Math.sqrt(3) * 10);
  });
});
