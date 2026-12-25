import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { topology, topologyOf } from './board/topology';
import { presetConfig } from './config';
import { createGame } from './create';
import type { EdgeId, SeatId, VertexId } from './ids';
import { Rng, seedToState } from './rng';
import { longestRouteThrough } from './road-route';
import { longestRoadLength } from './scoring';
import { edit, players } from './testing/kit';
import type { GameState } from './types';

const start = createGame(presetConfig('standard', 2), 'long-road-1', players(2));
const t = topology();
const ring = t.hexEdges['h0,0'] ?? [];
const cornersOf = (e: EdgeId): readonly VertexId[] => t.edgeVertices[e] ?? [];
const shared = (a: EdgeId, b: EdgeId): VertexId =>
  cornersOf(a).find((v) => cornersOf(b).includes(v)) ?? '';
/** The road that leads away from the ring at the corner between two of its roads. */
const spoke = (a: EdgeId, b: EdgeId): EdgeId =>
  (t.vertexEdges[shared(a, b)] ?? []).find((e) => !ring.includes(e)) ?? '';
/** The ring's roads in the order in which they are passed on the way round. */
const round = ring.reduce<EdgeId[]>(
  (way) => {
    const last = way.at(-1) ?? '';
    const next = ring.find((e) => !way.includes(e) && shared(last, e) !== '');
    return next === undefined ? way : [...way, next];
  },
  [ring[0] ?? ''],
);
const [r0 = '', r1 = '', r2 = '', r3 = ''] = round;

const withRoads = (
  mine: readonly EdgeId[],
  theirs: readonly VertexId[] = [],
  other: readonly EdgeId[] = [],
) =>
  edit(start, (d) => {
    for (const e of mine) d.pieces.roads[e] = 's0';
    for (const e of other) d.pieces.roads[e] = 's1';
    for (const v of theirs) d.pieces.buildings[v] = { seat: 's1', kind: 'settlement' };
  });

/** Whether these roads can be passed in this order without going through an opponent's building. */
function isRoute(state: GameState, route: readonly EdgeId[], seat: SeatId): boolean {
  const { edgeVertices } = topologyOf(state.board);
  if (route.length === 0 || new Set(route).size !== route.length) return false;
  if (route.some((e) => state.pieces.roads[e] !== seat)) return false;
  return (edgeVertices[route[0] ?? ''] ?? []).some((begin) => {
    let at = begin;
    return route.every((e, i) => {
      const building = state.pieces.buildings[at];
      if (i > 0 && building !== undefined && building.seat !== seat) return false;
      const ends: readonly VertexId[] = edgeVertices[e] ?? [];
      if (!ends.includes(at)) return false;
      at = ends.find((v) => v !== at) ?? '';
      return true;
    });
  });
}

describe('the longest route through one road', () => {
  it('is that road alone when nothing is connected, and nothing without a road', () => {
    const state = withRoads([r0]);
    expect(longestRouteThrough(state, r0)).toEqual([r0]);
    expect(longestRouteThrough(state, r1)).toEqual([]);
  });

  it('gives a chain in the order of the way, whichever road is asked about', () => {
    const chain = [r0, r1, r2, r3];
    const state = withRoads(chain);
    for (const e of chain) {
      const route = longestRouteThrough(state, e);
      expect([chain, [...chain].reverse()]).toContainEqual(route);
    }
  });

  it('goes all the way round a loop and out along a branch', () => {
    const branch = spoke(r0, r1);
    const state = withRoads([...round, branch]);
    for (const e of [...round, branch]) {
      const route = longestRouteThrough(state, e);
      expect(route).toHaveLength(7);
      expect(isRoute(state, route, 's0')).toBe(true);
    }
  });

  it('includes the tapped road, also when a longer route goes past it', () => {
    // A trunk of four with a branch of one after the first: 1 + 3 is the longest with the branch in it.
    const branch = spoke(r0, r1);
    const state = withRoads([r0, r1, r2, r3, branch]);
    expect(longestRouteThrough(state, r0)).toHaveLength(4);
    const route = longestRouteThrough(state, branch);
    expect(route).toHaveLength(4);
    expect(route).toContain(branch);
    expect(route).not.toContain(r0);
  });

  it("does not pass an opponent's building, but may end at it; the player's own does not matter", () => {
    const corner = shared(r1, r2);
    const state = withRoads([r0, r1, r2, r3], [corner]);
    expect([...longestRouteThrough(state, r0)].sort()).toEqual([r0, r1].sort());
    expect([...longestRouteThrough(state, r2)].sort()).toEqual([r2, r3].sort());
    const own = edit(state, (d) => {
      d.pieces.buildings[corner] = { seat: 's0', kind: 'city' };
    });
    expect(longestRouteThrough(own, r0)).toHaveLength(4);
  });

  it("follows the roads of the tapped road's owner only", () => {
    const state = withRoads([r0, r1], [], [r2, r3]);
    expect([...longestRouteThrough(state, r0)].sort()).toEqual([r0, r1].sort());
    expect([...longestRouteThrough(state, r3)].sort()).toEqual([r2, r3].sort());
  });

  it('gives the same one of several equal routes, in whatever order the roads were built', () => {
    const roads = [r0, r1, spoke(r0, r1), ...(t.vertexEdges[cornersOf(r0)[0] ?? ''] ?? [])];
    const wanted = longestRouteThrough(withRoads(roads), r0);
    expect(longestRouteThrough(withRoads([...roads].reverse()), r0)).toEqual(wanted);
    expect(longestRouteThrough(withRoads(roads), r0)).toEqual(wanted);
  });

  it('is always a real route with the road in it, and the best of them is the longest road', async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 1_000_000 }),
        fc.integer({ min: 1, max: 26 }),
        fc.integer({ min: 0, max: 4 }),
        (n, roads, houses) => {
          const rng = new Rng(seedToState(`route-${n}-xx`));
          // Grown road by road, so that most of them hang together.
          const mine = [t.edges[rng.int(t.edges.length)] ?? ''];
          while (mine.length < roads) {
            const near = cornersOf(mine[rng.int(mine.length)] ?? '').flatMap(
              (v) => t.vertexEdges[v] ?? [],
            );
            const next = near[rng.int(near.length)];
            if (next !== undefined && !mine.includes(next)) mine.push(next);
          }
          const theirs = Array.from(
            { length: houses },
            () => t.vertices[rng.int(t.vertices.length)] ?? '',
          );
          const state = withRoads(mine, theirs);
          const routes = mine.map((e) => {
            const route = longestRouteThrough(state, e);
            expect(route).toContain(e);
            expect(isRoute(state, route, 's0')).toBe(true);
            return route.length;
          });
          expect(Math.max(...routes)).toBe(longestRoadLength(state, 's0'));
        },
      ),
      { numRuns: 200 },
    );
  });
});
