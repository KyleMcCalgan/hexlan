import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { EdgeId, SeatId, VertexId } from '../ids';
import { factsOf } from '../placement';
import { longestRouteThrough } from '../road-route';
import { longestRoadLength, publicVp } from '../scoring';
import { seatOf } from '../seats';
import type { GameState } from '../types';
import { defined } from '../util';
import { edit, giveHand, mainPhase, must, placeRoads } from '../testing/kit';
import {
  endsOf,
  harbourLine,
  landSides,
  placeShips,
  sailing,
  settle,
  topo,
  touchesLand,
  type Line,
} from '../testing/seas-kit';
import { regionOf } from './board';
import { shipTargets } from './ships';

/** The longest route with ships (rulebook 2025 page 2, publisher FAQ). */
const rich = (s: GameState, seat: SeatId = 's0') =>
  giveHand(s, seat, { brick: 2, lumber: 2, wool: 2, grain: 2 });
const e = (line: Line, i: number) => defined(line.edges[i]);
const c = (line: Line, i: number) => defined(line.corners[i]);
const holder = (s: GameState) => s.awards.longestRoad.holder;
const ship = (s: GameState, edge: EdgeId) => must(rich(s), { type: 'BUILD_SHIP', edge }).state;

/** A line of `n` ships from a settlement of `seat`, the last one built by an action so that the award is worked out. */
function built(s: GameState, line: Line, n: number, seat: SeatId = 's0'): GameState {
  const before = placeShips(settle(s, seat, c(line, 0)), seat, line.edges.slice(0, n - 1));
  const turn = { ...before, turn: { ...before.turn, activeSeat: seat } };
  const after = must(rich(turn, seat), { type: 'BUILD_SHIP', edge: e(line, n - 1) }).state;
  return edit(after, (d) => {
    delete d.turn.shipsBuilt;
    d.turn.activeSeat = 's0';
  });
}

/** A coastal line whose edges can take road or ship. */
const coastLine = (s: GameState, n: number) =>
  harbourLine(s, n, [], (l) => l.edges.every((x) => landSides(s, x) === 1));

describe('ships and roads in the longest route', () => {
  it('gives the award of 2 points for 5 ships, not for 4', () => {
    const s = sailing();
    const line = harbourLine(s, 5);
    const four = built(s, line, 4);
    expect(holder(four)).toBeNull();
    const five = ship(four, e(line, 4));
    expect(holder(five)).toBe('s0');
    expect(publicVp(five, seatOf(five, 's0'))).toBe(3);
  });

  it('does not join a road to a ship without a building', () => {
    const s = sailing();
    const line = coastLine(s, 5);
    const mixed = placeShips(
      placeRoads(s, 's0', line.edges.slice(0, 2)),
      's0',
      line.edges.slice(2),
    );
    expect(longestRoadLength(mixed, 's0')).toBe(3);
  });

  it('joins them at an own settlement, which then scores the award in the same action', () => {
    const s = sailing();
    const line = harbourLine(
      s,
      5,
      [],
      (l) =>
        l.edges.every((x) => landSides(s, x) === 1) &&
        touchesLand(s, c(l, 2)) &&
        regionOf(s.config, s.board, c(l, 2)) === 'M',
    );
    let state = placeRoads(settle(s, 's0', c(line, 0)), 's0', line.edges.slice(0, 2));
    state = placeShips(settle(state, 's0', c(line, 5)), 's0', line.edges.slice(2));
    const after = must(rich(state), { type: 'BUILD_SETTLEMENT', vertex: c(line, 2) }).state;
    expect(longestRoadLength(after, 's0')).toBe(5);
    expect(holder(after)).toBe('s0');
    expect(publicVp(after, seatOf(after, 's0'))).toBe(5);
  });

  it('does not join them at another player’s settlement', () => {
    const s = sailing();
    const line = coastLine(s, 4);
    const mixed = placeShips(
      placeRoads(s, 's0', line.edges.slice(0, 2)),
      's0',
      line.edges.slice(2),
    );
    expect(longestRoadLength(settle(mixed, 's1', c(line, 2)), 's0')).toBe(2);
  });

  it('is cut by another player’s settlement on a line of ships, and the award is lost', () => {
    const s = sailing();
    const line = harbourLine(s, 6, [], (l) => touchesLand(s, c(l, 3)));
    let state = built(s, line, 6);
    expect(holder(state)).toBe('s0');
    // The rival arrives by a ship of its own at the middle corner and builds there.
    const way = defined(
      (topo(state).vertexEdges[c(line, 3)] ?? []).find(
        (x) => topo(state).seaEdges.has(x) && !line.edges.includes(x),
      ),
    );
    state = placeShips(state, 's1', [way]);
    state = { ...state, turn: { ...state.turn, activeSeat: 's1' } };
    const after = must(rich(state, 's1'), { type: 'BUILD_SETTLEMENT', vertex: c(line, 3) }).state;
    expect(longestRoadLength(after, 's0')).toBe(3);
    expect(holder(after)).toBeNull();
  });

  it('keeps the award for the holder when another player ties', () => {
    const s = sailing();
    const a = harbourLine(s, 5);
    const b = harbourLine(s, 5, a.corners);
    const state = built(built(s, a, 5, 's0'), b, 5, 's1');
    expect(holder(state)).toBe('s0');
  });
});

describe('moving a ship and the longest route', () => {
  /** A settlement with a short second line elsewhere: one loose ship that may move. */
  function twoHarbours(long: number) {
    const s = sailing();
    const a = harbourLine(s, long + 1);
    const b = harbourLine(s, 1, a.corners);
    return { s, a, b };
  }
  const move = (s: GameState, from: EdgeId, to: EdgeId) =>
    must(mainPhase(s), { type: 'MOVE_SHIP', from, to }).state;

  it('loses the award when the route gets too short', () => {
    const { s, a, b } = twoHarbours(5);
    const state = built(settle(s, 's0', c(b, 0)), a, 5);
    expect(holder(state)).toBe('s0');
    const after = move(state, e(a, 4), e(b, 0));
    expect(holder(after)).toBeNull();
    expect(publicVp(after, seatOf(after, 's0'))).toBe(2);
  });

  it('keeps the award when the route is as long after the move as before (publisher FAQ)', () => {
    const s = sailing();
    const a = harbourLine(s, 5, [], (l) =>
      (topo(s).vertexEdges[c(l, 0)] ?? []).some(
        (x) => topo(s).seaEdges.has(x) && !l.edges.includes(x),
      ),
    );
    const other = defined(
      (topo(s).vertexEdges[c(a, 0)] ?? []).find((x) => topo(s).seaEdges.has(x) && x !== e(a, 0)),
    );
    const state = built(s, a, 5);
    const r = must(state, { type: 'MOVE_SHIP', from: e(a, 4), to: other });
    expect(holder(r.state)).toBe('s0');
    expect(r.events.map((x) => x.type)).not.toContain('AWARD_CHANGED');
  });

  it('keeps it for the holder when the move leaves a tie at the top', () => {
    const s = sailing();
    const a = harbourLine(s, 6);
    const b = harbourLine(s, 5, a.corners);
    const spare = harbourLine(s, 1, [...a.corners, ...b.corners]);
    let state = built(settle(s, 's0', c(spare, 0)), a, 6);
    state = built(state, b, 5, 's1');
    const after = move(state, e(a, 5), e(spare, 0));
    expect(longestRoadLength(after, 's0')).toBe(5);
    expect(holder(after)).toBe('s0');
  });

  it('takes the award to the mover when the moved ship makes the longer route', () => {
    const s = sailing();
    const a = harbourLine(s, 6);
    const b = harbourLine(s, 5, a.corners);
    const spare = harbourLine(s, 1, [...a.corners, ...b.corners]);
    let state = built(s, b, 5, 's1');
    state = placeShips(settle(state, 's0', c(a, 0), c(spare, 0)), 's0', a.edges.slice(0, 5));
    state = placeShips(state, 's0', [e(spare, 0)]);
    expect(holder(state)).toBe('s1');
    expect(shipTargets(factsOf(state), 's0', e(spare, 0))).toContain(e(a, 5));
    const after = move(state, e(spare, 0), e(a, 5));
    expect(holder(after)).toBe('s0');
  });

  it('gives it to the other player when the holder’s route falls behind', () => {
    const s = sailing();
    const a = harbourLine(s, 5);
    const b = harbourLine(s, 5, a.corners);
    const spare = harbourLine(s, 1, [...a.corners, ...b.corners]);
    let state = built(settle(s, 's0', c(spare, 0)), a, 5);
    state = built(state, b, 5, 's1');
    expect(holder(state)).toBe('s0');
    const r = must(state, { type: 'MOVE_SHIP', from: e(a, 4), to: e(spare, 0) });
    expect(holder(r.state)).toBe('s1');
    expect(r.events).toContainEqual(
      expect.objectContaining({ type: 'AWARD_CHANGED', from: 's0', to: 's1' }),
    );
  });
});

/** My own count: try every path that uses no piece twice. */
function brute(s: GameState, seat: SeatId, through?: EdgeId): number {
  const roads = Object.keys(s.pieces.roads).filter((x) => s.pieces.roads[x] === seat);
  const ships = Object.keys(s.pieces.ships ?? {}).filter((x) => s.pieces.ships?.[x] === seat);
  const all = [...roads, ...ships];
  let best = 0;
  const walk = (at: VertexId, used: EdgeId[]) => {
    if (through === undefined || used.includes(through)) best = Math.max(best, used.length);
    const last = used[used.length - 1];
    for (const next of all) {
      if (used.includes(next) || !endsOf(s, next).includes(at)) continue;
      if (last !== undefined && !mayPass(s, seat, at, last, next)) continue;
      walk(defined(endsOf(s, next).find((v) => v !== at)), [...used, next]);
    }
  };
  for (const v of new Set(all.flatMap((x) => endsOf(s, x)))) walk(v, []);
  return best;
}

/** A route goes on from one piece to the next through this corner. */
function mayPass(s: GameState, seat: SeatId, at: VertexId, from: EdgeId, to: EdgeId): boolean {
  const building = s.pieces.buildings[at];
  if (building !== undefined) return building.seat === seat;
  return (s.pieces.ships?.[from] === undefined) === (s.pieces.ships?.[to] === undefined);
}

describe('the longest route on random boards, against a count of my own', () => {
  const board = sailing();
  const t = topo(board);
  const starts = t.vertices.filter((v) => touchesLand(board, v));

  /** Up to 12 roads and ships of two players, grown from one corner, with buildings of both on their corners. */
  const positions = fc
    .record({
      start: fc.nat(starts.length - 1),
      pieces: fc.array(fc.record({ pick: fc.nat(1000), ship: fc.boolean(), rival: fc.nat(5) }), {
        minLength: 3,
        maxLength: 12,
      }),
      towns: fc.array(fc.record({ pick: fc.nat(1000), rival: fc.boolean() }), { maxLength: 4 }),
    })
    .map(({ start, pieces, towns }) => {
      const corners = new Set<VertexId>([defined(starts[start])]);
      const roads: Record<SeatId, EdgeId[]> = { s0: [], s1: [], s2: [], s3: [] };
      const ships: Record<SeatId, EdgeId[]> = { s0: [], s1: [], s2: [], s3: [] };
      const taken = new Set<EdgeId>();
      for (const p of pieces) {
        const near = t.edges.filter(
          (x) => !taken.has(x) && endsOf(board, x).some((v) => corners.has(v)),
        );
        const edge = near[p.pick % near.length];
        if (edge === undefined) continue;
        taken.add(edge);
        endsOf(board, edge).forEach((v) => corners.add(v));
        const sides = landSides(board, edge);
        const water = sides === 0 || (sides === 1 && p.ship);
        (water ? ships : roads)[p.rival === 0 ? 's1' : 's0'].push(edge);
      }
      let s = placeShips(placeRoads(board, 's0', roads.s0), 's0', ships.s0);
      s = placeShips(placeRoads(s, 's1', roads.s1), 's1', ships.s1);
      const list = [...corners].sort();
      const homes: VertexId[] = [];
      for (const town of towns) {
        const v = defined(list[town.pick % list.length]);
        if (homes.some((h) => h === v || t.vertexNeighbours[h]?.includes(v) === true)) continue;
        homes.push(v);
        s = settle(s, town.rival ? 's1' : 's0', v);
      }
      return s;
    });

  it('counts the same length', async () => {
    await fc.assert(
      fc.property(positions, (s) => {
        for (const seat of ['s0', 's1'] as const)
          expect(longestRoadLength(s, seat)).toBe(brute(s, seat));
      }),
      { numRuns: 400, seed: 3 },
    );
  });

  it('shows on a tap a real route through that piece, as long as the longest through it', async () => {
    await fc.assert(
      fc.property(positions, (s) => {
        let longest = 0;
        const mine = [...Object.keys(s.pieces.roads), ...Object.keys(s.pieces.ships ?? {})].filter(
          (x) => (s.pieces.roads[x] ?? s.pieces.ships?.[x]) === 's0',
        );
        for (const edge of mine) {
          const route = longestRouteThrough(s, edge);
          expect(route).toContain(edge);
          expect(new Set(route).size).toBe(route.length);
          expect(route).toHaveLength(brute(s, 's0', edge));
          expect(isPath(s, route)).toBe(true);
          longest = Math.max(longest, route.length);
        }
        expect(longest).toBe(longestRoadLength(s, 's0'));
      }),
      { numRuns: 200, seed: 4 },
    );
  });

  /** The pieces can be passed one after the other in this order. */
  function isPath(s: GameState, route: EdgeId[]): boolean {
    return endsOf(s, defined(route[0])).some((start) => {
      let at = start;
      for (const [i, edge] of route.entries()) {
        if (!endsOf(s, edge).includes(at)) return false;
        if (i > 0 && !mayPass(s, 's0', at, defined(route[i - 1]), edge)) return false;
        at = defined(endsOf(s, edge).find((v) => v !== at));
      }
      return true;
    });
  }
});
