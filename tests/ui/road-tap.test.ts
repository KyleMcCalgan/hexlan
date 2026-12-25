import { describe, expect, it } from 'vitest';
import { edgeEnds, hexPoint, vertexPoint } from '../../src/ui/game/board-geometry';
import { roadMeant } from '../../src/ui/game/road-tap';
import { routePoints } from '../../src/ui/game/RouteGlow';

const ROAD = 'e0,0E';
const [top, bottom] = edgeEnds(ROAD, 1);
/** A point this far along the road, and this far beside it, in tile sizes. */
const on = (along: number, beside = 0) => ({
  x: top.x + beside,
  y: top.y + (bottom.y - top.y) * along,
});
const plain = { unit: 1, pixels: 40, at: (p: { x: number; y: number }) => p };

describe('a tap on a road piece', () => {
  it('counts anywhere along the piece and a finger beside it', () => {
    for (const along of [0.15, 0.3, 0.5, 0.85])
      expect(roadMeant(on(along, 0.3), [ROAD], [], plain)).toBe(ROAD);
    expect(roadMeant(on(0.5, 0.6), [ROAD], [], plain)).toBeNull();
    expect(roadMeant(hexPoint('h0,0', 1), [ROAD], [], plain)).toBeNull();
    // Zoomed in, a finger covers less of the board.
    expect(roadMeant(on(0.5, 0.3), [ROAD], [], { ...plain, pixels: 100 })).toBeNull();
  });

  it('goes to the nearest road', () => {
    expect(roadMeant(on(0.9), ['e0,0SE', ROAD, 'e0,0NE'], [], plain)).toBe(ROAD);
  });

  it('leaves a spot at its end to be built on, but not the road itself', () => {
    const corner = { ends: [top] };
    expect(roadMeant(on(0), [ROAD], [corner], plain)).toBeNull();
    expect(roadMeant(on(0.24), [ROAD], [corner], plain)).toBeNull();
    expect(roadMeant(on(0.4), [ROAD], [corner], plain)).toBe(ROAD);
    const next = { ends: edgeEnds('e0,0NE', 1) };
    expect(roadMeant({ x: top.x - 0.4, y: top.y - 0.25 }, [ROAD], [next], plain)).toBeNull();
    expect(roadMeant(on(0.5), [ROAD], [next], plain)).toBe(ROAD);
  });
});

describe('the line along a route', () => {
  it('passes the corners in order and stops a little short at both ends', () => {
    // North-east side, then east, then south-east: three roads round one tile.
    const points = routePoints(['e0,0NE', 'e0,0E', 'e0,0SE']);
    expect(points).toHaveLength(4);
    expect(points[1]).toEqual(top);
    expect(points[2]).toEqual(bottom);
    const start = vertexPoint('v0,0N', 1);
    const first = points[0] ?? start;
    expect(Math.hypot(first.x - start.x, first.y - start.y)).toBeCloseTo(0.1);
    const back = routePoints(['e0,0SE', 'e0,0E', 'e0,0NE']);
    back.reverse().forEach((p, i) => {
      expect(p.x).toBeCloseTo(points[i]?.x ?? NaN);
      expect(p.y).toBeCloseTo(points[i]?.y ?? NaN);
    });
    expect(routePoints([ROAD])).toHaveLength(2);
    expect(routePoints([])).toEqual([]);
  });
});
