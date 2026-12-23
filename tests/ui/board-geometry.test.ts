import { describe, expect, it } from 'vitest';
import { topology } from '../../src/engine';
import {
  coastlines,
  edgeEnds,
  edgeHexIds,
  hexPoint,
  hexPolygonCorners,
  vertexHexIds,
  vertexPoint,
} from '../../src/ui/game/board-geometry';
import { SHAPES } from '../kit/board-map-kit';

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

  it('goes once around the standard island, a little out to sea', () => {
    const coast = t.vertices.filter((v) => (t.vertexHexes[v] ?? []).length < 3);
    const [line = [], ...others] = coastlines(t.hexes, 1);
    expect(others).toEqual([]);
    expect(line).toHaveLength(coast.length);
    for (const v of coast) {
      const p = vertexPoint(v, 1);
      const out = line.filter((q) => Math.abs(Math.hypot(p.x - q.x, p.y - q.y) - 0.23) < 1e-6);
      // Further from the middle than the corner itself.
      expect(out.some((q) => Math.hypot(q.x, q.y) > Math.hypot(p.x, p.y) + 0.15)).toBe(true);
    }
    expect(coastlines([])).toEqual([]);
  });

  it.each(Object.entries(SHAPES))('goes around every island of an odd map: %s', (_, shape) => {
    const map = topology(shape.tiles);
    const islands: string[][] = [];
    const left = new Set(map.hexes);
    for (const first of map.hexes) {
      if (!left.delete(first)) continue;
      const island = [first];
      for (const h of island)
        for (const n of map.hexNeighbours[h] ?? []) if (left.delete(n)) island.push(n);
      islands.push(island);
    }
    const lines = coastlines(shape.tiles, 1);
    expect(lines).toHaveLength(islands.length);
    for (const line of lines) {
      // In the sea all the way, and one island only.
      for (const p of line)
        for (const h of map.hexes) {
          const c = hexPoint(h, 1);
          expect(Math.hypot(p.x - c.x, p.y - c.y)).toBeGreaterThan(0.86);
        }
      expect(line.length).toBeGreaterThanOrEqual(6);
    }
  });
});
