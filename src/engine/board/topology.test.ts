import { describe, expect, it } from 'vitest';
import { topology } from './topology';

describe('board topology (board-representation.md)', () => {
  const t = topology();

  it('has 19 hexes, 54 vertices, 72 edges and a 30-edge coast', () => {
    expect(t.hexes).toHaveLength(19);
    expect(t.vertices).toHaveLength(54);
    expect(t.edges).toHaveLength(72);
    expect(t.edges.filter((e) => t.edgeHexes[e]?.length === 1)).toHaveLength(30);
    const coastVertices = t.vertices.filter((v) => (t.vertexHexes[v]?.length ?? 0) < 3);
    expect(coastVertices).toHaveLength(30);
  });

  it('gives every hex 6 distinct corners and edges, every edge 2 endpoints', () => {
    for (const h of t.hexes) {
      expect(new Set(t.hexVertices[h]).size).toBe(6);
      expect(new Set(t.hexEdges[h]).size).toBe(6);
    }
    for (const e of t.edges) {
      const [a, b] = t.edgeVertices[e] ?? [];
      expect(a).not.toBe(b);
      expect(t.vertexNeighbours[a ?? '']).toContain(b);
    }
  });

  it('gives every vertex 2 or 3 edges and neighbours, and 1 to 3 hexes', () => {
    for (const v of t.vertices) {
      expect([2, 3]).toContain(t.vertexEdges[v]?.length);
      expect(t.vertexNeighbours[v]?.length).toBe(t.vertexEdges[v]?.length);
      expect([1, 2, 3]).toContain(t.vertexHexes[v]?.length);
    }
  });

  it('has 42 hex adjacency pairs', () => {
    const total = t.hexes.reduce((n, h) => n + (t.hexNeighbours[h]?.length ?? 0), 0);
    expect(total / 2).toBe(42);
  });

  it('has a coast that is one closed cycle of 30 edges', () => {
    expect(t.coastRing).toHaveLength(30);
    expect(new Set(t.coastRing).size).toBe(30);
    for (let i = 0; i < 30; i += 1) {
      const a: string[] = t.edgeVertices[t.coastRing[i] ?? ''] ?? [];
      const b: string[] = t.edgeVertices[t.coastRing[(i + 1) % 30] ?? ''] ?? [];
      expect(a.some((v) => b.includes(v))).toBe(true);
    }
  });
});
