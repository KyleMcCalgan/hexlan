import { describe, expect, it } from 'vitest';
import { topology } from '../../src/engine';
import {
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
});
