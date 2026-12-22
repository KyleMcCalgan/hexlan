import { describe, expect, it } from 'vitest';
import { topology } from '../../src/engine';
import {
  coastline,
  edgeEnds,
  edgeHexIds,
  hexPolygonCorners,
  vertexHexIds,
  vertexPoint,
} from '../../src/ui/game/board-geometry';

const near = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.hypot(a.x - b.x, a.y - b.y) < 1e-6;

describe('board geometry from ids matches the engine topology', () => {
  const t = topology();

  it('puts every vertex on a corner of each hex the engine says it touches', () => {
    for (const v of t.vertices) {
      const p = vertexPoint(v);
      for (const h of t.vertexHexes[v] ?? []) {
        expect(hexPolygonCorners(h).some((c) => near(c, p))).toBe(true);
      }
    }
  });

  it('finds the same hexes around a vertex as the engine', () => {
    for (const v of t.vertices) {
      const fromId = vertexHexIds(v)
        .filter((h) => t.hexCoord[h] !== undefined)
        .sort();
      expect(fromId).toEqual([...(t.vertexHexes[v] ?? [])].sort());
    }
  });

  it('draws every edge between the points of its two endpoints', () => {
    for (const e of t.edges) {
      const [a, b] = edgeEnds(e);
      const [va, vb] = t.edgeVertices[e] ?? ['', ''];
      const ends = [vertexPoint(va), vertexPoint(vb)];
      expect(ends.some((p) => near(p, a))).toBe(true);
      expect(ends.some((p) => near(p, b))).toBe(true);
    }
  });

  it('finds the same land hexes beside an edge as the engine', () => {
    for (const e of t.edges) {
      const fromId = edgeHexIds(e)
        .filter((h) => t.hexCoord[h] !== undefined)
        .sort();
      expect(fromId).toEqual([...(t.edgeHexes[e] ?? [])].sort());
    }
  });

  it('goes once around the island, through every corner of the coast', () => {
    const land = Object.keys(t.hexCoord);
    const coast = t.vertices.filter((v) => (t.vertexHexes[v] ?? []).length < 3);
    const line = coastline(land);
    expect(line).toHaveLength(coast.length);
    // Drawn a little out to sea around the middle of the island, which is tile 0,0.
    const back = line.map((p) => ({ x: p.x / 1.05, y: p.y / 1.05 }));
    for (const v of coast) expect(back.some((p) => near(p, vertexPoint(v)))).toBe(true);
    // Neighbours in the line are one side apart, also from the last to the first.
    back.forEach((p, i) => {
      const next = back[(i + 1) % back.length] ?? p;
      expect(Math.hypot(p.x - next.x, p.y - next.y)).toBeCloseTo(40);
    });
    expect(coastline([])).toEqual([]);
  });
});
