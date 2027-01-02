import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { applyAction } from '../apply';
import { factsOfView, hintsFromView, shipTargetsIn } from '../hints';
import type { DevCardType, EdgeId, SeatId, VertexId } from '../ids';
import { factsOf, legalRoadEdges } from '../placement';
import { projectFor } from '../project';
import { seatOf } from '../seats';
import type { GameState } from '../types';
import { defined } from '../util';
import { edit, giveHand, mainPhase, must, placeRoads, rejected } from '../testing/kit';
import {
  endsOf,
  harbourLine,
  landSides,
  placeShips,
  sailing,
  seaRing,
  seasGame,
  settle,
  topo,
  touchesLand,
  type Line,
} from '../testing/seas-kit';
import { regionOf } from './board';
import { isOpen, legalShipEdges, movableShips, shipTargets } from './ships';

/**
 * Ships against the published rules (rulebook 2025 page 2, publisher FAQ, and the rulings XR-10 and XR-11).
 */
const SHIP = { lumber: 1, wool: 1 } as const;
const rich = (s: GameState, seat: SeatId = 's0') =>
  giveHand(s, seat, { brick: 3, lumber: 5, wool: 5, grain: 3, ore: 3 });
const build = (s: GameState, edge: EdgeId) => must(s, { type: 'BUILD_SHIP', edge }).state;
const noShip = (s: GameState, edge: EdgeId) => rejected(s, { type: 'BUILD_SHIP', edge });
const road = (s: GameState, edge: EdgeId) => must(s, { type: 'BUILD_ROAD', edge }).state;
const move = (s: GameState, from: EdgeId, to: EdgeId) =>
  applyAction(s, { type: 'MOVE_SHIP', from, to }, s.turn.activeSeat);

/** The ships of the active seat that an actual move accepts, whatever the target. */
const movable = (s: GameState): EdgeId[] =>
  Object.keys(s.pieces.ships ?? {})
    .filter((from) => s.pieces.ships?.[from] === s.turn.activeSeat)
    .filter((from) => topo(s).edges.some((to) => move(s, from, to).ok))
    .sort();

/** Settlement of s0 at the start of a sea line with `n` ships along it. */
function fleet(n: number, extra = 2): { state: GameState; line: Line } {
  const s = sailing();
  const line = harbourLine(s, n + extra);
  const state = placeShips(settle(s, 's0', defined(line.corners[0])), 's0', line.edges.slice(0, n));
  return { state, line };
}
const e = (line: Line, i: number) => defined(line.edges[i]);
const c = (line: Line, i: number) => defined(line.corners[i]);

const withCard = (s: GameState, type: DevCardType): GameState =>
  edit(s, (d) => {
    seatOf(d, s.turn.activeSeat).devCards.push({ type, boughtOnTurn: 1, played: false });
    d.devDeck.splice(d.devDeck.indexOf(type), 1);
  });

/** A coastal corner with a sea edge along the coast, and one across open water beyond. */
const coastalStart = (s: GameState) => harbourLine(s, 1, [], (l) => landSides(s, e(l, 0)) === 1);

describe('building a ship', () => {
  it('costs 1 lumber and 1 wool, paid to the bank', () => {
    const { state, line } = fleet(0);
    const s = giveHand(state, 's0', SHIP);
    const after = build(s, e(line, 0));
    expect(seatOf(after, 's0').hand).toMatchObject({ lumber: 0, wool: 0 });
    expect(after.bank.lumber).toBe(s.bank.lumber + 1);
    expect(after.bank.wool).toBe(s.bank.wool + 1);
    expect(seatOf(after, 's0').remaining.ships).toBe(14);
  });

  it.each([{ lumber: 1, brick: 1 }, { wool: 1 }, { lumber: 1 }])(
    'cannot be paid with %o',
    (hand) => {
      const { state, line } = fleet(0);
      expect(noShip(giveHand(state, 's0', hand), e(line, 0))).toBe('INSUFFICIENT_RESOURCES');
    },
  );

  it('is only possible for the player on turn, after the dice', () => {
    const { state, line } = fleet(0);
    const action = { type: 'BUILD_SHIP', edge: e(line, 0) } as const;
    expect(rejected(rich(state, 's1'), action, 's1')).toBe('NOT_YOUR_TURN');
    const before = edit(rich(state), (d) => {
      d.turn.phase = 'PRE_ROLL';
      d.turn.diceRolled = false;
    });
    expect(rejected(before, action)).toBe('MUST_ROLL_FIRST');
  });

  it('can go along a coast and over open water', () => {
    const s = sailing();
    let coast = 0;
    let open = 0;
    for (const v of topo(s).vertices.filter((x) => touchesLand(s, x))) {
      const here = legalShipEdges(factsOf(settle(s, 's0', v)), 's0');
      coast += here.filter((x) => landSides(s, x) === 1).length;
      open += here.filter((x) => landSides(s, x) === 0).length;
      expect(here.sort()).toEqual(
        (topo(s).vertexEdges[v] ?? []).filter((x) => landSides(s, x) < 2).sort(),
      );
    }
    expect(coast).toBeGreaterThan(0);
    expect(open).toBeGreaterThan(0);
  });

  it('cannot go inland, between two land hexes', () => {
    const s = sailing();
    for (const edge of topo(s).edges.filter((x) => landSides(s, x) === 2)) {
      const at = rich(settle(s, 's0', endsOf(s, edge)[0]));
      expect(noShip(at, edge)).toBe('INVALID_LOCATION');
    }
  });

  it('can go on the edge of the map where water lies beyond (ruling XR-11), but nowhere off the map', () => {
    const s = sailing();
    const rim = topo(s).edges.filter((x) => (topo(s).edgeHexes[x] ?? []).length === 1);
    expect(rim.some((x) => landSides(s, x) === 0)).toBe(true);
    for (const edge of rim) {
      const v = endsOf(s, edge)[0];
      const prepared = rich(
        touchesLand(s, v) ? settle(s, 's0', v) : placeShips(s, 's0', otherAt(s, v, edge)),
      );
      expect(applyAction(prepared, { type: 'BUILD_SHIP', edge }, 's0').ok).toBe(true);
    }
    expect(noShip(rich(s), 'e40,40E')).toBe('INVALID_LOCATION');
  });

  it('cannot share an edge with a road, of either owner, nor with another ship', () => {
    const s = sailing();
    const line = coastalStart(s);
    const at = rich(settle(s, 's0', c(line, 0)));
    expect(noShip(placeRoads(at, 's0', [e(line, 0)]), e(line, 0))).toBe('OCCUPIED');
    expect(noShip(placeRoads(at, 's1', [e(line, 0)]), e(line, 0))).toBe('OCCUPIED');
    expect(noShip(placeShips(at, 's1', [e(line, 0)]), e(line, 0))).toBe('OCCUPIED');
    expect(noShip(build(at, e(line, 0)), e(line, 0))).toBe('OCCUPIED');
  });

  it('keeps a road off a coast where a ship lies', () => {
    const s = sailing();
    const line = coastalStart(s);
    const at = rich(settle(s, 's0', c(line, 0)));
    expect(rejected(build(at, e(line, 0)), { type: 'BUILD_ROAD', edge: e(line, 0) })).toBe(
      'OCCUPIED',
    );
  });

  it('can start at an own city as well as at a settlement, and continue from an own ship', () => {
    const { state, line } = fleet(0);
    const city = edit(state, (d) => {
      defined(d.pieces.buildings[c(line, 0)]).kind = 'city';
      seatOf(d, 's0').remaining.cities -= 1;
      seatOf(d, 's0').remaining.settlements += 1;
    });
    const one = build(rich(city), e(line, 0));
    expect(build(one, e(line, 1)).pieces.ships?.[e(line, 1)]).toBe('s0');
  });

  it('must be connected: not to empty water, nor to the ship or building of another player', () => {
    const { state, line } = fleet(0);
    expect(noShip(rich(state), e(line, 1))).toBe('NOT_CONNECTED');
    const others = placeShips(settle(sailing(), 's1', c(line, 0)), 's1', [e(line, 0)]);
    expect(noShip(rich(others), e(line, 1))).toBe('NOT_CONNECTED');
  });

  it('cannot continue from a bare road end, until a settlement is built there', () => {
    const s = sailing();
    const line = harbourLine(
      s,
      3,
      [],
      (l) => landSides(s, e(l, 0)) === 1 && touchesLand(s, c(l, 2)) && landSides(s, e(l, 1)) === 1,
    );
    const roads = rich(placeRoads(settle(s, 's0', c(line, 0)), 's0', [e(line, 0), e(line, 1)]));
    expect(noShip(roads, e(line, 2))).toBe('NOT_CONNECTED');
    const town = must(roads, { type: 'BUILD_SETTLEMENT', vertex: c(line, 2) }).state;
    expect(build(town, e(line, 2)).pieces.ships?.[e(line, 2)]).toBe('s0');
  });

  it('gives no start to a road: a road cannot continue from a ship without a building', () => {
    const s = sailing();
    const line = harbourLine(
      s,
      3,
      [],
      (l) => touchesLand(s, c(l, 2)) && landSides(s, e(l, 2)) === 1,
    );
    const shipped = rich(placeShips(settle(s, 's0', c(line, 0)), 's0', line.edges.slice(0, 2)));
    expect(rejected(shipped, { type: 'BUILD_ROAD', edge: e(line, 2) })).toBe('NOT_CONNECTED');
    const town = must(shipped, { type: 'BUILD_SETTLEMENT', vertex: c(line, 2) }).state;
    expect(road(town, e(line, 2)).pieces.roads[e(line, 2)]).toBe('s0');
  });

  it('cannot continue past the settlement of another player', () => {
    const { state, line } = fleet(2, 1);
    const cut = rich(settle(state, 's1', c(line, 2)));
    expect(noShip(cut, e(line, 2))).toBe('NOT_CONNECTED');
  });

  it('cannot be built on any side of the pirate’s hex', () => {
    const s = sailing();
    for (const hex of s.board.sea ?? []) {
      for (const edge of topo(s).hexEdges[hex] ?? []) {
        const at = edit(rich(placeShips(s, 's0', otherAt(s, endsOf(s, edge)[0], edge))), (d) => {
          d.pirateHex = hex;
        });
        expect(noShip(at, edge)).toBe('PIRATE_NEAR');
      }
    }
  });

  it('lets a road be built along the coast beside the pirate', () => {
    const s = sailing();
    const line = coastalStart(s);
    const sea = defined((topo(s).edgeHexes[e(line, 0)] ?? []).find((h) => !topo(s).isLand[h]));
    const at = edit(rich(settle(s, 's0', c(line, 0))), (d) => {
      d.pirateHex = sea;
    });
    expect(road(at, e(line, 0)).pieces.roads[e(line, 0)]).toBe('s0');
  });

  it('stops when all 15 ships are on the board', () => {
    const { state, line } = fleet(0);
    const none = edit(rich(state), (d) => {
      seatOf(d, 's0').remaining.ships = 0;
    });
    expect(noShip(none, e(line, 0))).toBe('NO_PIECES_LEFT');
  });
});

/** Some other sea edge at this corner, so that a ship there connects `edge`. */
function otherAt(s: GameState, v: VertexId, edge: EdgeId): EdgeId[] {
  const other = (topo(s).vertexEdges[v] ?? []).find((x) => x !== edge && topo(s).seaEdges.has(x));
  return [defined(other)];
}

describe('ships in the opening', () => {
  /** s0 has just placed its first settlement, on this corner. */
  const afterSettlement = (v: VertexId, pirate: string | null = null) =>
    edit(
      must(seasGame(), { type: 'SETUP_PLACE_SETTLEMENT', vertex: v }).state,
      (d) => void (d.pirateHex = pirate),
    );
  const main = (s: GameState) => settle(s, 's0');
  const coast = () => {
    const s = main(seasGame());
    return harbourLine(s, 2, [], (l) => {
      const ok = applyAction(
        s,
        { type: 'SETUP_PLACE_SETTLEMENT', vertex: c(l, 0) },
        s.turn.activeSeat,
      ).ok;
      return ok && landSides(s, e(l, 0)) === 1;
    });
  };

  it('allows a ship instead of the road beside a coastal settlement, for free', () => {
    const line = coast();
    const s = afterSettlement(c(line, 0));
    const r = must(s, { type: 'SETUP_PLACE_SHIP', edge: e(line, 0) });
    expect(r.state.pieces.ships).toEqual({ [e(line, 0)]: 's0' });
    expect(r.state.pieces.roads).toEqual({});
    expect(seatOf(r.state, 's0').remaining).toMatchObject({ ships: 14, roads: 15 });
    expect(r.state.turn.activeSeat).toBe('s1');
    expect(r.state.bank).toEqual(s.bank);
  });

  it('places the ship at the settlement just built, not further away', () => {
    const line = coast();
    const s = afterSettlement(c(line, 0));
    expect(rejected(s, { type: 'SETUP_PLACE_SHIP', edge: e(line, 1) })).toBe('NOT_CONNECTED');
  });

  it('does not allow the ship inland', () => {
    const s = seasGame();
    const inland = defined(
      topo(s).vertices.find(
        (v) =>
          (topo(s).vertexHexes[v] ?? []).filter((h) => topo(s).isLand[h]).length === 3 &&
          regionOf(s.config, s.board, v) === 'M',
      ),
    );
    const placed = afterSettlement(inland);
    for (const edge of topo(s).vertexEdges[inland] ?? [])
      expect(rejected(placed, { type: 'SETUP_PLACE_SHIP', edge })).toBe('INVALID_LOCATION');
  });

  it('does not allow the ship beside the pirate, but a road there is fine', () => {
    const line = coast();
    const s = seasGame();
    const sea = defined((topo(s).edgeHexes[e(line, 0)] ?? []).find((h) => !topo(s).isLand[h]));
    const placed = afterSettlement(c(line, 0), sea);
    expect(rejected(placed, { type: 'SETUP_PLACE_SHIP', edge: e(line, 0) })).toBe('PIRATE_NEAR');
    expect(must(placed, { type: 'SETUP_PLACE_ROAD', edge: e(line, 0) }).state.pieces.roads).toEqual(
      { [e(line, 0)]: 's0' },
    );
  });
});

describe('the Road Building card', () => {
  function ready() {
    const s = sailing();
    const line = harbourLine(
      s,
      3,
      [],
      (l) => landSides(s, e(l, 0)) === 1 && landSides(s, e(l, 1)) === 1,
    );
    const state = withCard(settle(s, 's0', c(line, 0)), 'road_building');
    return { state: must(state, { type: 'PLAY_ROAD_BUILDING' }).state, line };
  }

  it('gives 2 ships for free', () => {
    const { state, line } = ready();
    const after = build(build(state, e(line, 0)), e(line, 1));
    expect(Object.keys(after.pieces.ships ?? {})).toHaveLength(2);
    expect(after.turn.freeRoadsLeft).toBe(0);
    expect(after.bank).toEqual(state.bank);
    expect(noShip(after, e(line, 2))).toBe('INSUFFICIENT_RESOURCES');
  });

  it('gives 2 roads for free', () => {
    const { state, line } = ready();
    const after = road(road(state, e(line, 0)), e(line, 1));
    expect(after.turn.freeRoadsLeft).toBe(0);
    expect(after.bank).toEqual(state.bank);
  });

  it('gives one road and one ship at the same settlement, in either order', () => {
    const { state, line } = ready();
    const [first, second] = (topo(state).vertexEdges[c(line, 0)] ?? []).filter(
      (x) => landSides(state, x) === 1,
    );
    for (const [r, b] of [
      [first, second],
      [second, first],
    ]) {
      const a = build(road(state, defined(r)), defined(b));
      const z = road(build(state, defined(b)), defined(r));
      for (const after of [a, z]) {
        expect(after.turn.freeRoadsLeft).toBe(0);
        expect(after.bank).toEqual(state.bank);
      }
    }
  });

  it('asks the second piece to connect by the usual rules: no ship on a road end', () => {
    const { state, line } = ready();
    const one = road(state, e(line, 0));
    expect(noShip(one, e(line, 1))).toBe('NOT_CONNECTED');
    const ship = build(state, e(line, 0));
    expect(rejected(ship, { type: 'BUILD_ROAD', edge: e(line, 1) })).toBe('NOT_CONNECTED');
  });

  it('allows no settlement to be bought between the two pieces (publisher FAQ)', () => {
    const { state, line } = ready();
    const one = rich(road(state, e(line, 0)));
    expect(rejected(one, { type: 'BUILD_SETTLEMENT', vertex: c(line, 2) })).toBe(
      'FREE_ROADS_PENDING',
    );
  });

  it('does not let a free ship be moved in the same turn', () => {
    const { state, line } = ready();
    const after = build(build(state, e(line, 0)), e(line, 1));
    expect(movable(after)).toEqual([]);
  });
});

describe('moving a ship', () => {
  it('moves one ship at an open end, for free', () => {
    const { state, line } = fleet(2);
    const target = defined(shipTargets(factsOf(state), 's0', e(line, 1))[0]);
    const r = must(state, { type: 'MOVE_SHIP', from: e(line, 1), to: target });
    expect(r.state.pieces.ships).toEqual({ [e(line, 0)]: 's0', [target]: 's0' });
    expect(r.state.bank).toEqual(state.bank);
    expect(seatOf(r.state, 's0').remaining.ships).toBe(13);
  });

  it('is possible with all 15 ships on the board', () => {
    const { state, line } = fleet(2);
    const full = edit(state, (d) => void (seatOf(d, 's0').remaining.ships = 0));
    expect(movable(full)).toEqual([e(line, 1)]);
  });

  it('is only possible for the player on turn, after rolling the dice', () => {
    const { state, line } = fleet(1);
    const action = { type: 'MOVE_SHIP', from: e(line, 0), to: e(line, 1) } as const;
    expect(rejected(state, action, 's1')).toBe('NOT_YOUR_TURN');
    const before = edit(state, (d) => {
      d.turn.phase = 'PRE_ROLL';
      d.turn.diceRolled = false;
    });
    expect(rejected(before, action)).toBe('MUST_ROLL_FIRST');
  });

  it('never moves the ship of another player, or a road', () => {
    const { state, line } = fleet(1);
    const s1 = edit(state, (d) => void (d.turn.activeSeat = 's1'));
    expect(move(s1, e(line, 0), e(line, 1)).ok).toBe(false);
    const roads = placeRoads(settle(sailing(), 's0', c(line, 0)), 's0', [e(line, 0)]);
    expect(movable(roads)).toEqual([]);
    expect(move(roads, e(line, 0), e(line, 1)).ok).toBe(false);
  });

  it('does not move a ship built this turn, but does in the next turn', () => {
    const { state, line } = fleet(1);
    const built = build(rich(state), e(line, 1));
    expect(movable(built)).toEqual([]);
    expect(rejected(built, { type: 'MOVE_SHIP', from: e(line, 1), to: e(line, 2) })).toBe(
      'SHIP_BUILT_THIS_TURN',
    );
    let next = built;
    for (let i = 0; i < 3; i += 1) {
      next = must(mainPhase(next), { type: 'END_TURN' }).state;
    }
    expect(movable(mainPhase(next))).toEqual([e(line, 1)]);
  });

  it('moves only one ship each turn, while new ships can still be built', () => {
    const s = sailing();
    const a = harbourLine(s, 2);
    const b = harbourLine(s, 2, a.corners);
    let state = settle(s, 's0', c(a, 0), c(b, 0));
    state = placeShips(state, 's0', [e(a, 0), e(b, 0)]);
    expect(movable(state)).toEqual([e(a, 0), e(b, 0)].sort());
    const target = defined(shipTargets(factsOf(state), 's0', e(a, 0))[0]);
    const moved = must(state, { type: 'MOVE_SHIP', from: e(a, 0), to: target }).state;
    expect(movable(moved)).toEqual([]);
    expect(rejected(moved, { type: 'MOVE_SHIP', from: e(b, 0), to: e(b, 1) })).toBe(
      'SHIP_ALREADY_MOVED',
    );
    expect(legalShipEdges(factsOf(moved), 's0').length).toBeGreaterThan(0);
    const ended = must(moved, { type: 'END_TURN' }).state;
    expect(ended.turn.shipMoved).toBeUndefined();
  });

  it('moves only the ship at the open end of a line, never one in the middle', () => {
    const { state, line } = fleet(4);
    expect(movable(state)).toEqual([e(line, 3)]);
  });

  it('moves a ship that has one open end even if its other end is a building', () => {
    const { state, line } = fleet(1);
    expect(movable(state)).toEqual([e(line, 0)]);
  });

  it('lets an open branch move but not the ships between the two buildings', () => {
    const s = sailing();
    const t = topo(s);
    // A line of four between two settlements, and one ship branching off in the middle.
    let branch: EdgeId | undefined;
    const line = harbourLine(s, 4, [], (l) => {
      branch = (t.vertexEdges[c(l, 2)] ?? []).find(
        (x) => t.seaEdges.has(x) && !l.edges.includes(x),
      );
      return touchesLand(s, c(l, 4)) && branch !== undefined;
    });
    let state = settle(s, 's0', c(line, 0), c(line, 4));
    state = placeShips(state, 's0', [...line.edges, defined(branch)]);
    expect(movable(state)).toEqual([defined(branch)]);
  });

  it('keeps a closed line closed when another player builds a settlement in the middle of it', () => {
    const s = sailing();
    const line = harbourLine(s, 6, [], (l) => touchesLand(s, c(l, 6)) && touchesLand(s, c(l, 3)));
    let state = settle(s, 's0', c(line, 0), c(line, 6));
    state = placeShips(state, 's0', line.edges);
    expect(movable(state)).toEqual([]);
    expect(movable(settle(state, 's1', c(line, 3)))).toEqual([]);
  });

  it('opens no ship beside another player’s settlement on an open line', () => {
    const { state, line } = fleet(4);
    expect(movable(settle(state, 's1', c(line, 2)))).toEqual([e(line, 3)]);
  });

  it('counts an end at another player’s settlement as open', () => {
    const { state, line } = fleet(2);
    expect(movable(settle(state, 's1', c(line, 2)))).toEqual([e(line, 1)]);
  });

  it('treats every ship of a ring without a building as open (ruling XR-10)', () => {
    const s = sailing();
    const ring = seaRing(s);
    expect(movable(placeShips(s, 's0', ring.edges))).toEqual([...ring.edges].sort());
  });

  it('lets both ships beside the building move when a line returns to its own building', () => {
    const s = sailing();
    const ring = seaRing(s);
    const state = placeShips(settle(s, 's0', defined(ring.corners[0])), 's0', ring.edges);
    const open = movable(state);
    expect(open).toContain(ring.edges[0]);
    expect(open).toContain(ring.edges[5]);
  });

  it('lets ONLY the two ships beside the building move when a line returns to its building', () => {
    const s = sailing();
    const ring = seaRing(s);
    const state = placeShips(settle(s, 's0', defined(ring.corners[0])), 's0', ring.edges);
    expect(movable(state)).toEqual([ring.edges[0], ring.edges[5]].sort());
  });

  /** The publisher's picture: a settlement, ship A, and a ring of six ships B to G at the far end of A. */
  function ringWithStem() {
    const s = sailing();
    const t = topo(s);
    let stem: EdgeId = '';
    let home: VertexId = '';
    const ring = seaRing(s, (r) => {
      const junction = defined(r.corners[0]);
      const out = (t.vertexEdges[junction] ?? []).find((x) => !r.edges.includes(x));
      if (out === undefined || !t.seaEdges.has(out)) return false;
      const [a, b] = endsOf(s, out);
      stem = out;
      home = a === junction ? b : a;
      return touchesLand(s, home);
    });
    const state = placeShips(settle(s, 's0', home), 's0', [stem, ...ring.edges]);
    return { state, ring, stem };
  }

  it('lets every ship but A move in the publisher’s ring with a stem', () => {
    const { state, ring } = ringWithStem();
    expect(movable(state)).toEqual([...ring.edges].sort());
  });

  it('leaves only G and E open when F is taken out of that ring', () => {
    const { state, ring } = ringWithStem();
    // B..G are ring.edges[0..5].
    const [, , , eShip, fShip, gShip] = ring.edges as [
      EdgeId,
      EdgeId,
      EdgeId,
      EdgeId,
      EdgeId,
      EdgeId,
    ];
    const without = edit(state, (d) => {
      delete d.pieces.ships?.[fShip];
      seatOf(d, 's0').remaining.ships = (seatOf(d, 's0').remaining.ships ?? 0) + 1;
    });
    expect(movable(without)).toEqual([eShip, gShip].sort());
  });

  it('opens none of them once a second settlement stands on the ring between C and D', () => {
    const { state, ring } = ringWithStem();
    expect(movable(settle(state, 's0', defined(ring.corners[2])))).toEqual([]);
  });

  it('can neither take a ship from beside the pirate nor bring one there', () => {
    const { state, line } = fleet(2);
    const from = e(line, 1);
    let tried = 0;
    for (const hex of topo(state).edgeHexes[from] ?? []) {
      if (topo(state).isLand[hex]) continue;
      const blocked = edit(state, (d) => void (d.pirateHex = hex));
      expect(rejected(blocked, { type: 'MOVE_SHIP', from, to: e(line, 2) })).toBe('PIRATE_NEAR');
      tried += 1;
    }
    for (const to of shipTargets(factsOf(state), 's0', from)) {
      for (const hex of topo(state).edgeHexes[to] ?? []) {
        if (topo(state).isLand[hex] || topo(state).edgeHexes[from]?.includes(hex) === true)
          continue;
        const blocked = edit(state, (d) => void (d.pirateHex = hex));
        expect(rejected(blocked, { type: 'MOVE_SHIP', from, to })).toBe('PIRATE_NEAR');
        tried += 1;
      }
    }
    expect(tried).toBeGreaterThan(2);
  });

  it('may go to any place where a new ship could be built, also far away at another settlement', () => {
    const s = sailing();
    const a = harbourLine(s, 2);
    const b = harbourLine(s, 1, a.corners);
    const state = placeShips(settle(s, 's0', c(a, 0), c(b, 0)), 's0', [e(a, 0), e(a, 1)]);
    expect(move(state, e(a, 1), e(b, 0)).ok).toBe(true);
    const lifted = edit(state, (d) => {
      delete d.pieces.ships?.[e(a, 1)];
      seatOf(d, 's0').remaining.ships = (seatOf(d, 's0').remaining.ships ?? 0) + 1;
    });
    expect(shipTargets(factsOf(state), 's0', e(a, 1))).toEqual(
      legalShipEdges(factsOf(lifted), 's0').filter((x) => x !== e(a, 1)),
    );
  });

  it('needs a connection at the new place that does not depend on the ship being moved', () => {
    const { state, line } = fleet(2);
    expect(rejected(state, { type: 'MOVE_SHIP', from: e(line, 1), to: e(line, 2) })).toBe(
      'NOT_CONNECTED',
    );
  });

  it('cannot go onto a road, another ship, its own place, or past another player’s settlement', () => {
    const { state, line } = fleet(2, 2);
    const from = e(line, 1);
    expect(move(state, from, from).ok).toBe(false);
    expect(move(state, from, e(line, 0)).ok).toBe(false);
    const s = sailing();
    const other = harbourLine(s, 2, line.corners);
    const more = settle(state, 's0', c(other, 0));
    expect(move(placeRoads(more, 's1', [e(other, 0)]), from, e(other, 0)).ok).toBe(false);
    const cut = settle(placeShips(more, 's0', [e(other, 0)]), 's1', c(other, 1));
    expect(move(cut, from, e(other, 1)).ok).toBe(false);
  });

  it('offers in the hints and in the legal moves exactly what the engine accepts', () => {
    const { state } = fleet(3);
    const view = projectFor(state, 's0');
    expect(hintsFromView(view).movableShips).toEqual(movable(state));
    expect(movableShips(factsOf(state), 's0')).toEqual(movable(state));
    for (const from of movable(state)) {
      expect(shipTargetsIn(view, from).sort()).toEqual(
        topo(state)
          .edges.filter((to) => move(state, from, to).ok)
          .sort(),
      );
    }
    expect(factsOfView(view).turn).toBeDefined();
    expect(legalRoadEdges(factsOfView(view), 's0')).toEqual(legalRoadEdges(state, 's0'));
  });
});

describe('open ships, compared with a definition of my own', () => {
  /**
   * Open: one end has neither an own building nor another own ship; or the ship is not on a line between two different
   * own buildings AND it lies on a ring whose only own buildings are at the ship's own ends (none: XR-10; one: the
   * ship borders the building the line returns to).
   */
  function openByRules(s: GameState, edge: EdgeId): boolean {
    const ships = Object.keys(s.pieces.ships ?? {}).filter((x) => s.pieces.ships?.[x] === 's0');
    const mine = (v: VertexId) => s.pieces.buildings[v]?.seat === 's0';
    const at = (v: VertexId) => ships.filter((x) => endsOf(s, x).includes(v));
    const [a, b] = endsOf(s, edge);
    if ([a, b].some((v) => !mine(v) && at(v).length === 1)) return true;

    /** Every path over own ships from `from` that passes no corner twice. */
    const paths: { corners: VertexId[]; edges: EdgeId[] }[] = [];
    const walk = (corners: VertexId[], edges: EdgeId[]) => {
      paths.push({ corners, edges });
      const last = defined(corners[corners.length - 1]);
      for (const x of at(last)) {
        const [p, q] = endsOf(s, x);
        const next = p === last ? q : p;
        if (!corners.includes(next)) walk([...corners, next], [...edges, x]);
      }
    };
    for (const v of new Set(ships.flatMap((x) => endsOf(s, x)))) walk([v], []);

    const closed = paths.some(
      (p) =>
        mine(defined(p.corners[0])) &&
        mine(defined(p.corners[p.corners.length - 1])) &&
        p.edges.includes(edge),
    );
    if (closed) return false;
    return paths.some(
      (p) =>
        p.corners[0] === a &&
        p.corners[p.corners.length - 1] === b &&
        !p.edges.includes(edge) &&
        p.corners.every((v) => !mine(v) || v === a || v === b),
    );
  }

  const board = sailing();
  const t = topo(board);
  const seaEdges = t.edges.filter((x) => t.seaEdges.has(x));
  const seaHexes = [...(board.board.sea ?? [])].sort();

  /** Up to two rings of water with some sides missing, some ships grown from them, and up to three settlements. */
  const fleets = fc
    .record({
      rings: fc.array(
        fc.record({
          hex: fc.nat(seaHexes.length - 1),
          missing: fc.array(fc.nat(5), { maxLength: 2 }),
        }),
        { minLength: 1, maxLength: 2 },
      ),
      grow: fc.array(fc.nat(1000), { maxLength: 5 }),
      towns: fc.array(fc.nat(1000), { maxLength: 3 }),
    })
    .map(({ rings, grow, towns }) => {
      const ships = new Set<EdgeId>();
      for (const ring of rings) {
        defined(t.hexEdges[defined(seaHexes[ring.hex])]).forEach((x, i) => {
          if (!ring.missing.includes(i)) ships.add(x);
        });
      }
      for (const pick of grow) {
        const near = seaEdges.filter(
          (x) =>
            !ships.has(x) &&
            [...ships].some((y) => endsOf(board, y).some((v) => endsOf(board, x).includes(v))),
        );
        if (near.length > 0) ships.add(defined(near[pick % near.length]));
      }
      const corners = [...new Set([...ships].flatMap((x) => endsOf(board, x)))].sort();
      const homes: VertexId[] = [];
      for (const pick of towns) {
        const v = defined(corners[pick % corners.length]);
        if (!homes.some((h) => h === v || t.vertexNeighbours[h]?.includes(v) === true))
          homes.push(v);
      }
      return { ships: [...ships].slice(0, 15), homes };
    });

  const position = (f: { ships: EdgeId[]; homes: VertexId[] }) =>
    placeShips(settle(board, 's0', ...f.homes), 's0', f.ships);
  const differences = (s: GameState) =>
    Object.keys(s.pieces.ships ?? {}).filter(
      (x) => isOpen(factsOf(s), 's0', x) !== openByRules(s, x),
    );

  /** Whether some ring of ships passes one of the settlements. */
  const ringThroughTown = (s: GameState, homes: VertexId[]) =>
    homes.some((home) => {
      const ships = Object.keys(s.pieces.ships ?? {});
      const beside = ships.filter((x) => endsOf(s, x).includes(home));
      return beside.some((first) => {
        const seen = new Set<VertexId>([home]);
        const start = defined(endsOf(s, first).find((v) => v !== home));
        const queue = [start];
        for (const v of queue) {
          seen.add(v);
          for (const x of ships) {
            if (x === first || !endsOf(s, x).includes(v)) continue;
            const next = defined(endsOf(s, x).find((w) => w !== v));
            if (next === home && v !== start) return true;
            if (!seen.has(next)) {
              queue.push(next);
              seen.add(next);
            }
          }
        }
        return false;
      });
    });

  it('agrees whenever no ring of ships passes a settlement', async () => {
    await fc.assert(
      fc.property(fleets, (f) => {
        const s = position(f);
        fc.pre(!ringThroughTown(s, f.homes));
        expect(differences(s)).toEqual([]);
      }),
      { numRuns: 250, seed: 11 },
    );
  });

  it('agrees on every arrangement of ships and settlements', async () => {
    await fc.assert(
      fc.property(fleets, (f) => {
        expect(differences(position(f))).toEqual([]);
      }),
      { numRuns: 250, seed: 11 },
    );
  });

  it('only ever accepts the targets it offers, and every one of them', async () => {
    await fc.assert(
      fc.property(fleets, (f) => {
        const s = position(f);
        for (const from of movableShips(factsOf(s), 's0').slice(0, 3)) {
          const offered = new Set(shipTargets(factsOf(s), 's0', from));
          const lifted = edit(s, (d) => {
            delete d.pieces.ships?.[from];
            seatOf(d, 's0').remaining.ships = (seatOf(d, 's0').remaining.ships ?? 0) + 1;
          });
          const buildable = legalShipEdges(factsOf(lifted), 's0').filter((x) => x !== from);
          expect([...offered].sort()).toEqual(buildable.sort());
        }
      }),
      { numRuns: 40, seed: 5 },
    );
  });
});
