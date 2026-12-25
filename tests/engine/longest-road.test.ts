import { expect, it } from 'vitest';
import { createGame, longestRouteThrough, presetConfig, topology } from '../../src/engine';
import { longestRoadLength } from '../../src/engine/scoring';
import { edit, players } from '../../src/engine/testing/kit';

it('finds the longest of 50 roads in a tangle without making anybody wait', () => {
  const start = createGame(presetConfig('standard', 2), 'long-road-1', players(2));
  const { edges } = topology();
  for (let from = 0; from + 50 <= edges.length; from += 5) {
    const state = edit(start, (d) => {
      for (const e of edges.slice(from, from + 50)) d.pieces.roads[e] = 's0';
    });
    const before = performance.now();
    expect(longestRoadLength(state, 's0')).toBeGreaterThan(20);
    expect(performance.now() - before).toBeLessThan(1_000);
  }
});

it('finds the longest route through each of 50 roads quickly', () => {
  const start = createGame(presetConfig('standard', 2), 'long-road-1', players(2));
  const { edges, edgeVertices } = topology();
  for (let from = 0; from + 50 <= edges.length; from += 5) {
    const mine = edges.slice(from, from + 50);
    const state = edit(start, (d) => {
      for (const e of mine) d.pieces.roads[e] = 's0';
    });
    const before = performance.now();
    const routes = mine.map((e) => longestRouteThrough(state, e));
    // One answer takes a few milliseconds; the search is bounded, so none can take long.
    expect((performance.now() - before) / mine.length).toBeLessThan(200);
    routes.forEach((route, i) => {
      expect(route).toContain(mine[i]);
      expect(new Set(route).size).toBe(route.length);
      route.slice(1).forEach((e, k) => {
        const last: readonly string[] = edgeVertices[route[k] ?? ''] ?? [];
        expect((edgeVertices[e] ?? []).some((v) => last.includes(v))).toBe(true);
      });
    });
    expect(Math.max(...routes.map((r) => r.length))).toBe(longestRoadLength(state, 's0'));
  }
});
