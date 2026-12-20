import { describe, expect, it } from 'vitest';
import { hexCenter, hexCorners, landHexes, neighbours } from './geometry';
import { PREVIEW_HEXES } from './preview-data';

const count = <T>(
  items: T[],
  pick: (item: T) => string | number | null,
): Map<string | number | null, number> => {
  const out = new Map<string | number | null, number>();
  for (const item of items) out.set(pick(item), (out.get(pick(item)) ?? 0) + 1);
  return out;
};

describe('geometry', () => {
  it('has 19 land hexes at radius 2', () => {
    expect(landHexes(2)).toHaveLength(19);
  });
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

describe('preview board fixture', () => {
  it('covers exactly the 19 land hexes', () => {
    const keys = new Set(PREVIEW_HEXES.map((h) => `${h.q},${h.r}`));
    expect(keys).toEqual(new Set(landHexes(2).map((h) => `${h.q},${h.r}`)));
  });
  it('uses the standard terrain mix', () => {
    const terrain = count(PREVIEW_HEXES, (h) => h.terrain);
    expect(terrain.get('timber')).toBe(4);
    expect(terrain.get('fleece')).toBe(4);
    expect(terrain.get('grain')).toBe(4);
    expect(terrain.get('clay')).toBe(3);
    expect(terrain.get('stone')).toBe(3);
    expect(terrain.get('barren')).toBe(1);
  });
  it('uses the standard token multiset on the 18 non-barren hexes', () => {
    const tokens = count(PREVIEW_HEXES, (h) => h.token);
    expect(tokens.get(null)).toBe(1);
    expect(tokens.get(2)).toBe(1);
    expect(tokens.get(12)).toBe(1);
    for (const n of [3, 4, 5, 6, 8, 9, 10, 11]) expect(tokens.get(n), `token ${n}`).toBe(2);
  });
  it('never puts a 6 or 8 next to another 6 or 8', () => {
    const byKey = new Map(PREVIEW_HEXES.map((h) => [`${h.q},${h.r}`, h]));
    for (const hex of PREVIEW_HEXES) {
      if (hex.token !== 6 && hex.token !== 8) continue;
      for (const n of neighbours(hex)) {
        const other = byKey.get(`${n.q},${n.r}`);
        expect(other?.token === 6 || other?.token === 8, `${hex.q},${hex.r}`).toBe(false);
      }
    }
  });
});
