import { expect, it } from 'vitest';
import { createGame, presetConfig, topology } from '../../src/engine';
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
