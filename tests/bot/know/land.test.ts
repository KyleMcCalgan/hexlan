import { describe, expect, it } from 'vitest';
import { applyConfigPatch, createGame, projectFor, topologyOf } from '../../../src/engine';
import { landOf, yieldsAt } from '../../../src/bot/know/land';
import { scarcity } from '../../../src/bot/know/places';
import { computerGameConfig } from '../../../src/session/computer';

const PEOPLE = [
  { id: 's0' as const, name: 'A', colour: 'c1' as const },
  { id: 's1' as const, name: 'B', colour: 'c2' as const },
];
function boardWith(fog: { tiles?: boolean; numbers?: boolean }, seed = 'land-seed-01') {
  const config = applyConfigPatch(computerGameConfig(), { board: { fog } });
  if (!config.ok) throw new Error('refused');
  const state = createGame(config.config, seed, PEOPLE);
  return { state, view: projectFor(state, 's0') };
}

describe('what the computer expects of a tile', () => {
  it('is what it says when it lies open', () => {
    const { view, state } = boardWith({});
    for (const [hex, yields] of landOf(view.board)) {
      const cell = state.board.hexes[hex];
      expect(yields).toHaveLength(cell?.terrain === 'desert' ? 0 : 1);
      for (const y of yields) expect(y).toMatchObject({ chance: 1, token: cell?.token });
    }
  });

  it('is the share of each kind that has not been found, in fog', () => {
    const { view } = boardWith({ tiles: true, numbers: true });
    const all = [...landOf(view.board).values()].filter((y) => y.length > 0);
    expect(all).toHaveLength(18);
    for (const yields of all) {
      expect(yields.reduce((n, y) => n + y.chance, 0)).toBeCloseTo(1);
      expect(yields.find((y) => y.resource === 'wool')?.chance).toBeCloseTo(4 / 18);
      expect(yields.find((y) => y.resource === 'ore')?.chance).toBeCloseTo(3 / 18);
      for (const y of yields) expect(y.ways).toBeCloseTo(58 / 18);
    }
    // No kind looks rarer than it is known to be.
    expect(Math.max(...Object.values(scarcity(view)))).toBeLessThan(1.3);
  });

  it('uses the numbers that can be seen, and prefers a good one', () => {
    const { view, state } = boardWith({ tiles: true });
    const t = topologyOf(view.board);
    const ways = (v: string) => yieldsAt(view.board, v).reduce((n, y) => n + y.chance * y.ways, 0);
    const pips = (v: string) =>
      (t.vertexHexes[v] ?? []).reduce((n, h) => {
        const token = state.board.hexes[h]?.token ?? null;
        return n + (token === null ? 0 : 6 - Math.abs(7 - token));
      }, 0);
    for (const v of t.vertices) expect(ways(v)).toBeCloseTo(pips(v));
  });

  it('is the same for two islands that look the same', () => {
    const { view } = boardWith({ tiles: true, numbers: true });
    const copy = structuredClone(view.board);
    expect([...landOf(copy)]).toEqual([...landOf(view.board)]);
  });
});
