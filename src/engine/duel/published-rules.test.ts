import { describe, expect, it } from 'vitest';
import { topology } from '../board/topology';
import type { GameConfigPatch } from '../config';
import type { EdgeId, SeatId, VertexId } from '../ids';
import { checkInvariants } from '../invariants';
import { projectFor } from '../project';
import { publicVp } from '../scoring';
import { seatOf } from '../seats';
import {
  bare,
  edit,
  giveHand,
  mainPhase,
  must,
  newGame,
  pathEdges,
  placeBuilding,
  placeRoads,
  rejected,
  rollingTo,
  runSetup,
} from '../testing/kit';
import type { GameState } from '../types';

/**
 * The published variant for two players, written from its text. The standard island. Seats s0 and s1 play, s2 and s3
 * are the two neutral colours.
 */
const DUEL: GameConfigPatch = {
  twoPlayer: { neutralSeats: true, bankRate: 4 },
  friendlyRobber: false,
};
const NEUTRALS: SeatId[] = ['s2', 's3'];

const t = topology();
const opening = (seed?: string): GameState => newGame(2, DUEL, seed);
/** No pieces but the two neutral settlements, before the first roll of turn 1. */
const empty = (): GameState => bare(2, DUEL);
const main = (): GameState => mainPhase(empty());
const ROAD = { brick: 1, lumber: 1 };
const VILLAGE = { brick: 1, lumber: 1, wool: 1, grain: 1 };

const neutralVertices = (s: GameState, seat?: SeatId): VertexId[] =>
  Object.entries(s.pieces.buildings)
    .filter(([, b]) => (seat === undefined ? NEUTRALS.includes(b.seat) : b.seat === seat))
    .map(([v]) => v);
const homeOf = (s: GameState, seat: SeatId): VertexId => {
  const [v] = neutralVertices(s, seat);
  if (v === undefined) throw new Error('no neutral settlement');
  return v;
};
const tokens = (s: GameState, seat: SeatId): number => s.seats[seat]?.tokens ?? -1;

const land = (s: GameState, v: VertexId) =>
  (t.vertexHexes[v] ?? []).filter((h) => t.isLand[h] === true && s.board.hexes[h] !== undefined);
const coastal = (s: GameState, v: VertexId) => land(s, v).length < 3;
const deserted = (s: GameState, v: VertexId) =>
  land(s, v).some((h) => s.board.hexes[h]?.terrain === 'desert');
const landVertices = (s: GameState) => t.vertices.filter((v) => land(s, v).length > 0);

const ends = (e: EdgeId): [VertexId, VertexId] => t.edgeVertices[e] ?? ['', ''];
const freeNear = (s: GameState, v: VertexId): boolean =>
  s.pieces.buildings[v] === undefined &&
  (t.vertexNeighbours[v] ?? []).every((n) => s.pieces.buildings[n] === undefined);

/** A road of the player away from every piece, so that a settlement can be built at `at`. */
function readyToSettle(s: GameState, seat: SeatId, at: VertexId): GameState {
  const edge = (t.vertexEdges[at] ?? []).find(
    (e) => t.landEdges.has(e) && s.pieces.roads[e] === undefined,
  );
  if (edge === undefined) throw new Error('no edge');
  return giveHand(placeRoads(s, seat, [edge]), seat, VILLAGE);
}

/** The first road anywhere that the player may build from where they stand. */
function roadBeside(s: GameState, from: VertexId): EdgeId {
  const edge = (t.vertexEdges[from] ?? []).find(
    (e) => t.landEdges.has(e) && s.pieces.roads[e] === undefined,
  );
  if (edge === undefined) throw new Error('no edge');
  return edge;
}

/** A corner far from both neutral settlements. */
const farCorner = (s: GameState): VertexId => {
  const near = neutralVertices(s).flatMap((v) => {
    const around = t.vertexNeighbours[v] ?? [];
    return [v, ...around, ...around.flatMap((n) => t.vertexNeighbours[n] ?? [])];
  });
  const found = landVertices(s).find((v) => !near.includes(v));
  if (found === undefined) throw new Error('no corner');
  return found;
};

/** s0 builds a road and is asked for a neutral one. */
function afterRoad(s: GameState): GameState {
  const start = farCorner(s);
  const ready = giveHand(placeBuilding(s, 's0', start), 's0', ROAD);
  return must(ready, { type: 'BUILD_ROAD', edge: roadBeside(ready, start) }).state;
}

const neutralRoadAt = (s: GameState, owner: SeatId): EdgeId => roadBeside(s, homeOf(s, owner));

/** Puts roads of a neutral colour on the board; they have no seat to take the pieces from. */
const neutralRoads = (s: GameState, owner: SeatId, edges: EdgeId[]): GameState =>
  edit(s, (d) => {
    for (const e of edges) d.pieces.roads[e] = owner;
  });

const diceTotal = (s: GameState): number => (s.turn.lastRoll ?? [0, 0]).reduce((a, b) => a + b, 0);

/** Knights a player has played, taken from the deck. */
function knights(s: GameState, counts: Partial<Record<SeatId, number>>): GameState {
  return edit(s, (d) => {
    for (const id of d.seatOrder) {
      for (let i = 0; i < (counts[id] ?? 0); i += 1) {
        d.devDeck.splice(d.devDeck.indexOf('knight'), 1);
        d.devDiscard.push('knight');
        seatOf(d, id).devCards.push({ type: 'knight', boughtOnTurn: 0, played: true });
        seatOf(d, id).playedKnights += 1;
      }
    }
  });
}
const army = (s: GameState, holder: SeatId | null, size: number): GameState =>
  edit(s, (d) => {
    d.awards.largestArmy = { holder, size };
  });

describe('setup', () => {
  it('puts one settlement and no road of each neutral colour on the two pictured corners', () => {
    const s = opening();
    expect(Object.keys(s.pieces.roads)).toEqual([]);
    const corners = neutralVertices(s);
    expect(new Set(corners.map((v) => s.pieces.buildings[v]?.seat))).toEqual(new Set(NEUTRALS));
    // Lower corner of the middle tile of the top row, and upper corner of the middle tile of the bottom row.
    expect([...corners].sort()).toEqual(['v1,-2S', 'v-1,2N'].sort());
    for (const v of corners) expect(land(s, v)).toHaveLength(3);
    expect(s.seatOrder).toEqual(['s0', 's1']);
  });

  it('gives each player five of the twenty trade tokens and the neutral colours none', () => {
    const s = opening();
    expect(tokens(s, 's0')).toBe(5);
    expect(tokens(s, 's1')).toBe(5);
    expect(s.seats.s2).toBeUndefined();
    expect(s.seats.s3).toBeUndefined();
  });

  it('then goes on as usual, with tokens for opening settlements at a desert or the coast', () => {
    for (const seed of ['a', 'b', 'c', 'd', 'e']) {
      const s = runSetup(opening(`duel-setup-${seed}`));
      for (const id of s.seatOrder) {
        const own = Object.keys(s.pieces.buildings).filter(
          (v) => s.pieces.buildings[v]?.seat === id,
        );
        expect(own).toHaveLength(2);
        const due = own.reduce(
          (sum, v) => sum + (deserted(s, v) ? 2 : 0) + (coastal(s, v) ? 1 : 0),
          0,
        );
        expect(tokens(s, id)).toBe(5 + due);
      }
      // The opening places nothing for a neutral colour.
      expect(neutralVertices(s)).toHaveLength(2);
      expect(Object.values(s.pieces.roads).every((id) => s.seatOrder.includes(id))).toBe(true);
      expect(checkInvariants(s)).toEqual([]);
    }
  });
});

describe('two production phases', () => {
  it('have two rolls before the turn goes on to building and trading', () => {
    const one = must(rollingTo(empty(), 8), { type: 'ROLL_DICE' }).state;
    expect(one.turn.phase).toBe('PRE_ROLL');
    const funded = giveHand(one, 's0', { brick: 4 });
    expect(rejected(funded, { type: 'BANK_TRADE', give: 'brick', giveCount: 4, take: 'ore' })).toBe(
      'MUST_ROLL_FIRST',
    );
    expect(rejected(one, { type: 'END_TURN' })).toBe('MUST_ROLL_FIRST');
    const two = must(one, { type: 'ROLL_DICE' }).state;
    expect(['MAIN', 'ROBBER_MOVE', 'DISCARD']).toContain(two.turn.phase);
    if (two.turn.phase === 'MAIN')
      expect(rejected(two, { type: 'ROLL_DICE' })).toBe('ALREADY_ROLLED');
  });

  it('never let the second roll show the number of the first', () => {
    for (const first of [2, 6, 7, 8, 12]) {
      let one = must(rollingTo(empty(), first), { type: 'ROLL_DICE' }).state;
      if (first === 7)
        one = must(one, {
          type: 'MOVE_ROBBER',
          hex: t.landHexes.find((h) => h !== one.robberHex) ?? '',
        }).state;
      for (let i = 0; i < 150; i += 1) {
        const tried = edit(one, (d) => {
          d.rng.s[0] = (d.rng.s[0] + Math.imul(i + 1, 0x9e3779b9)) >>> 0;
          d.rng.s[1] = (d.rng.s[1] + Math.imul(i + 1, 0x85ebca6b)) >>> 0;
        });
        expect(diceTotal(must(tried, { type: 'ROLL_DICE' }).state)).not.toBe(first);
      }
    }
  });

  it('forbid only the number of the same turn: the next turn may roll it again', () => {
    const one = must(rollingTo(empty(), 8), { type: 'ROLL_DICE' }).state;
    const two = must(rollingTo(one, 9), { type: 'ROLL_DICE' }).state;
    const next = must(two, { type: 'END_TURN' }).state;
    for (const total of [8, 9]) {
      const again = must(rollingTo(next, total), { type: 'ROLL_DICE' }).state;
      expect(diceTotal(again)).toBe(total);
      expect(again.turn.phase).toBe('PRE_ROLL');
    }
  });

  it('pay out both rolls', () => {
    let s = empty();
    const totals: number[] = [];
    for (const hex of t.landHexes) {
      const cell = s.board.hexes[hex];
      if (cell === undefined || cell.token === null || hex === s.robberHex) continue;
      if (totals.includes(cell.token) || totals.length === 2) continue;
      const corner = (t.hexVertices[hex] ?? []).find((v) => freeNear(s, v));
      if (corner === undefined) continue;
      s = placeBuilding(s, 's0', corner);
      totals.push(cell.token);
    }
    expect(totals).toHaveLength(2);
    for (const total of totals) {
      const r = must(rollingTo(s, total), { type: 'ROLL_DICE' });
      const paid = r.events.find((e) => e.type === 'RESOURCES_PRODUCED');
      expect(paid).toHaveProperty('gains.s0');
      s = r.state;
    }
    expect(s.turn.phase).toBe('MAIN');
  });

  it('give neutral settlements nothing, also when the bank is nearly out', () => {
    const s = empty();
    const home = homeOf(s, 's2');
    const hex = land(s, home).find((h) => {
      const c = s.board.hexes[h];
      return c !== undefined && c.terrain !== 'desert' && h !== s.robberHex;
    });
    if (hex === undefined) throw new Error('no tile');
    const token = s.board.hexes[hex]?.token ?? 0;
    const corner = (t.hexVertices[hex] ?? []).find((v) => freeNear(s, v)) ?? '';
    const built = placeBuilding(s, 's0', corner);
    const terrain = s.board.hexes[hex]?.terrain;
    const res = {
      hills: 'brick',
      forest: 'lumber',
      pasture: 'wool',
      fields: 'grain',
      mountains: 'ore',
    }[terrain as 'hills'] as 'brick';
    // One card left: the player is the only one entitled to it.
    const short = giveHand(built, 's1', { [res]: s.bank[res] - 1 });
    const r = must(rollingTo(short, token), { type: 'ROLL_DICE' }).state;
    expect(r.seats.s0?.hand[res]).toBe(1);
  });

  it('let each seven have its discards and its robber', () => {
    const full = giveHand(empty(), 's1', { brick: 4, lumber: 4 });
    const seven = must(rollingTo(full, 7), { type: 'ROLL_DICE' }).state;
    expect(seven.turn.phase).toBe('DISCARD');
    const dropped = must(seven, { type: 'DISCARD', cards: { brick: 4 } }, 's1').state;
    const hex = t.landHexes.find((h) => h !== dropped.robberHex) ?? '';
    const moved = must(dropped, { type: 'MOVE_ROBBER', hex }).state;
    expect(moved.turn.phase).toBe('PRE_ROLL');
    const two = must(moved, { type: 'ROLL_DICE' }).state;
    expect(two.turn.phase).toBe('MAIN');
  });
});

describe('neutral roads and settlements', () => {
  it('ask for a road of either neutral colour after each road, free of charge', () => {
    const s = main();
    const asked = afterRoad(s);
    expect(asked.turn.phase).toBe('DECIDE');
    expect(rejected(asked, { type: 'END_TURN' })).toBe('WRONG_PHASE');
    for (const owner of NEUTRALS) {
      const at = neutralRoadAt(asked, owner);
      const done = must(asked, { type: 'PLACE_NEUTRAL', owner, at }).state;
      expect(done.pieces.roads[at]).toBe(owner);
      expect(done.turn.phase).toBe('MAIN');
      expect(done.seats.s0?.hand).toEqual(asked.seats.s0?.hand);
    }
  });

  it('follow the ordinary placement rules, and are for neutral colours only', () => {
    const asked = afterRoad(main());
    const home = homeOf(asked, 's2');
    const beside = roadBeside(asked, home);
    const apart = t.edges.find(
      (e) =>
        t.landEdges.has(e) &&
        asked.pieces.roads[e] === undefined &&
        ends(e).every((v) => asked.pieces.buildings[v] === undefined),
    );
    expect(rejected(asked, { type: 'PLACE_NEUTRAL', owner: 's2', at: apart ?? '' })).toBe(
      'NOT_CONNECTED',
    );
    expect(rejected(asked, { type: 'PLACE_NEUTRAL', owner: 's0', at: beside })).toBe(
      'INVALID_LOCATION',
    );
    expect(rejected(asked, { type: 'PLACE_NEUTRAL', owner: 's2', at: beside }, 's1')).not.toBe('');
  });

  it('ask for a road after each of the two free roads of the card', () => {
    const start = farCorner(main());
    let s = edit(placeBuilding(main(), 's0', start), (d) => {
      d.devDeck.splice(d.devDeck.indexOf('road_building'), 1);
      seatOf(d, 's0').devCards.push({ type: 'road_building', boughtOnTurn: 0, played: false });
    });
    s = must(s, { type: 'PLAY_ROAD_BUILDING' }).state;
    for (let i = 0; i < 2; i += 1) {
      const edge = t.vertices
        .filter(
          (v) =>
            Object.keys(s.pieces.roads).some(
              (e) => s.pieces.roads[e] === 's0' && ends(e).includes(v),
            ) || v === start,
        )
        .flatMap((v) => t.vertexEdges[v] ?? [])
        .find((e) => t.landEdges.has(e) && s.pieces.roads[e] === undefined);
      s = must(s, { type: 'BUILD_ROAD', edge: edge ?? '' }).state;
      expect(s.turn.phase).toBe('DECIDE');
      s = must(s, { type: 'PLACE_NEUTRAL', owner: 's2', at: roadOfNetwork(s, 's2') }).state;
    }
    expect(s.turn.freeRoadsLeft).toBe(0);
    expect(Object.values(s.pieces.roads).filter((id) => id === 's2')).toHaveLength(2);
  });

  it('ask for a road instead while no neutral settlement fits', () => {
    // At the start the neutral colours have no roads, so a settlement of theirs has no place.
    const s = main();
    const at = farCorner(s);
    const built = must(readyToSettle(s, 's0', at), { type: 'BUILD_SETTLEMENT', vertex: at }).state;
    expect(built.turn.phase).toBe('DECIDE');
    const road = neutralRoadAt(built, 's3');
    const done = must(built, { type: 'PLACE_NEUTRAL', owner: 's3', at: road }).state;
    expect(done.pieces.roads[road]).toBe('s3');
    expect(neutralVertices(done)).toHaveLength(2);
  });

  it('ask for a settlement where one fits, and take no road then', () => {
    const base = main();
    const line = pathEdges(homeOf(base, 's2'), 2);
    const s = neutralRoads(base, 's2', line);
    const spot = line.flatMap(ends).find((v) => freeNear(s, v));
    expect(spot).toBeDefined();
    const at = landVertices(s).find(
      (v) =>
        freeNear(s, v) &&
        v !== spot &&
        !(t.vertexNeighbours[spot ?? ''] ?? []).includes(v) &&
        (t.vertexEdges[v] ?? []).every((e) => !line.includes(e)),
    );
    const built = must(readyToSettle(s, 's0', at ?? ''), {
      type: 'BUILD_SETTLEMENT',
      vertex: at ?? '',
    }).state;
    expect(built.turn.phase).toBe('DECIDE');
    const other = neutralRoadAt(built, 's3');
    expect(rejected(built, { type: 'PLACE_NEUTRAL', owner: 's3', at: other })).not.toBe('');
    const done = must(built, { type: 'PLACE_NEUTRAL', owner: 's2', at: spot ?? '' }).state;
    expect(done.pieces.buildings[spot ?? '']).toEqual({ seat: 's2', kind: 'settlement' });
    expect(done.turn.phase).toBe('MAIN');
    // A neutral settlement beside the coast brings no tokens to anybody.
    expect(tokens(done, 's0')).toBe(tokens(built, 's0'));
  });

  it('ask for nothing after a city', () => {
    const s = main();
    const at = farCorner(s);
    const ready = giveHand(placeBuilding(s, 's0', at), 's0', { grain: 2, ore: 3 });
    expect(must(ready, { type: 'BUILD_CITY', vertex: at }).state.turn.phase).toBe('MAIN');
  });

  it('ask for nothing when the neutral colours have no piece that fits', () => {
    const s = edit(main(), (d) => {
      d.config.supplies.roads = 0;
      d.config.supplies.settlements = 1;
    });
    const at = farCorner(s);
    const road = giveHand(placeBuilding(s, 's0', at), 's0', ROAD);
    const built = must(road, { type: 'BUILD_ROAD', edge: roadBeside(road, at) }).state;
    expect(built.turn.phase).toBe('MAIN');
    const village = must(readyToSettle(s, 's0', at), {
      type: 'BUILD_SETTLEMENT',
      vertex: at,
    }).state;
    expect(village.turn.phase).toBe('MAIN');
  });

  it('can block a player: the distance rule counts neutral settlements', () => {
    const s = main();
    const beside = (t.vertexNeighbours[homeOf(s, 's2')] ?? [])[0] ?? '';
    expect(
      rejected(readyToSettle(s, 's0', beside), { type: 'BUILD_SETTLEMENT', vertex: beside }),
    ).toBe('DISTANCE_RULE');
  });
});

/** A free side that joins the network of a neutral colour. */
function roadOfNetwork(s: GameState, owner: SeatId): EdgeId {
  const mine = [
    homeOf(s, owner),
    ...Object.keys(s.pieces.roads)
      .filter((e) => s.pieces.roads[e] === owner)
      .flatMap(ends),
  ];
  const edge = mine
    .flatMap((v) => t.vertexEdges[v] ?? [])
    .find((e) => t.landEdges.has(e) && s.pieces.roads[e] === undefined);
  if (edge === undefined) throw new Error('no edge');
  return edge;
}

describe('the longest route of a neutral colour', () => {
  const nearlyThere = () => {
    const s = main();
    const line = pathEdges(homeOf(s, 's2'), 5);
    return { s: neutralRoads(s, 's2', line.slice(0, 4)), last: line[4] ?? '' };
  };

  it('goes to a neutral colour with five roads, and brings nobody points', () => {
    const { s, last } = nearlyThere();
    const asked = afterRoad(s);
    const done = must(asked, { type: 'PLACE_NEUTRAL', owner: 's2', at: last }).state;
    expect(done.awards.longestRoad).toEqual({ holder: 's2', length: 5 });
    expect(publicVp(done, seatOf(done, 's0'))).toBe(1);
    expect(publicVp(done, seatOf(done, 's1'))).toBe(0);
    expect(checkInvariants(done)).toEqual([]);
  });

  it('stays with a player until a neutral route is longer, and goes back for a longer one', () => {
    const base = empty();
    const line = pathEdges(homeOf(base, 's2'), 6);
    const start = farCorner(base);
    const mine = pathEdges(start, 7, new Set(line));
    let s = neutralRoads(mainPhase(base), 's2', line.slice(0, 4));
    s = placeRoads(placeBuilding(s, 's0', start), 's0', mine.slice(0, 4));
    const road = (x: GameState, edge: EdgeId) =>
      must(giveHand(x, 's0', ROAD), { type: 'BUILD_ROAD', edge }).state;
    const neutral = (x: GameState, at: EdgeId) =>
      must(x, { type: 'PLACE_NEUTRAL', owner: 's2', at }).state;

    s = road(s, mine[4] ?? '');
    expect(s.awards.longestRoad).toEqual({ holder: 's0', length: 5 });
    s = neutral(s, line[4] ?? '');
    expect(s.awards.longestRoad.holder).toBe('s0');
    // The sixth road of s0 comes with a neutral road elsewhere.
    s = road(s, mine[5] ?? '');
    s = must(s, { type: 'PLACE_NEUTRAL', owner: 's3', at: neutralRoadAt(s, 's3') }).state;
    expect(s.awards.longestRoad).toEqual({ holder: 's0', length: 6 });
    s = edit(s, (d) => {
      d.pieces.roads[line[5] ?? ''] = 's2';
    });
    s = road(s, mine[6] ?? '');
    expect(s.awards.longestRoad).toEqual({ holder: 's0', length: 7 });
  });

  it('passes from a player to a neutral colour whose route becomes longer', () => {
    const base = empty();
    const line = pathEdges(homeOf(base, 's2'), 6);
    const start = farCorner(base);
    const mine = pathEdges(start, 5, new Set(line));
    let s = neutralRoads(mainPhase(base), 's2', line.slice(0, 5));
    s = placeRoads(placeBuilding(s, 's0', start), 's0', mine.slice(0, 4));
    const built = must(giveHand(s, 's0', ROAD), { type: 'BUILD_ROAD', edge: mine[4] ?? '' }).state;
    const held = edit(built, (d) => {
      d.awards.longestRoad = { holder: 's0', length: 5 };
    });
    const done = must(held, { type: 'PLACE_NEUTRAL', owner: 's2', at: line[5] ?? '' }).state;
    expect(done.awards.longestRoad).toEqual({ holder: 's2', length: 6 });
    expect(publicVp(done, seatOf(done, 's0'))).toBe(1);
  });

  it('is cut by a neutral settlement like any other route', () => {
    const base = main();
    const start = farCorner(base);
    const mine = pathEdges(start, 6);
    let s = placeBuilding(placeRoads(base, 's0', mine), 's0', start);
    s = edit(s, (d) => {
      d.awards.longestRoad = { holder: 's0', length: 6 };
      seatOf(d, 's0').longestRoadLength = 6;
    });
    const onRoute = mine
      .flatMap(ends)
      .find(
        (v) =>
          freeNear(s, v) &&
          mine.slice(1, 5).some((e) => ends(e).includes(v)) &&
          mine.filter((e) => ends(e).includes(v)).length === 2 &&
          (t.vertexEdges[v] ?? []).some((e) => !mine.includes(e) && t.landEdges.has(e)),
      );
    expect(onRoute).toBeDefined();
    const side = (t.vertexEdges[onRoute ?? ''] ?? []).find((e) => !mine.includes(e)) ?? '';
    // A neutral road that ends on the route (placed by hand: how it got there does not matter here).
    s = neutralRoads(s, 's2', [side]);
    const at = landVertices(s).find(
      (v) =>
        freeNear(s, v) &&
        !(t.vertexNeighbours[onRoute ?? ''] ?? []).includes(v) &&
        v !== onRoute &&
        (t.vertexEdges[v] ?? []).every((e) => s.pieces.roads[e] === undefined),
    );
    const built = must(readyToSettle(s, 's0', at ?? ''), {
      type: 'BUILD_SETTLEMENT',
      vertex: at ?? '',
    }).state;
    const cut = must(built, { type: 'PLACE_NEUTRAL', owner: 's2', at: onRoute ?? '' }).state;
    expect(cut.seats.s0?.longestRoadLength).toBeLessThan(6);
  });
});

describe('trade tokens gained', () => {
  const kinds: [string, (s: GameState, v: VertexId) => boolean, number][] = [
    ['inland, away from the desert', (s, v) => !coastal(s, v) && !deserted(s, v), 0],
    ['at the coast', (s, v) => coastal(s, v) && !deserted(s, v), 1],
    ['beside the desert', (s, v) => !coastal(s, v) && deserted(s, v), 2],
    ['beside the desert and at the coast', (s, v) => coastal(s, v) && deserted(s, v), 3],
  ];

  it.each(kinds)('for a settlement %s', (_, fits, due) => {
    let found = 0;
    for (let i = 0; i < 30 && found === 0; i += 1) {
      const s = mainPhase(bare(2, DUEL, `tokens-${i}`));
      const at = landVertices(s).find((v) => freeNear(s, v) && fits(s, v));
      if (at === undefined) continue;
      found += 1;
      const done = must(readyToSettle(s, 's0', at), { type: 'BUILD_SETTLEMENT', vertex: at }).state;
      expect(tokens(done, 's0')).toBe(5 + due);
      expect(tokens(done, 's1')).toBe(5);
    }
    expect(found).toBe(1);
  });

  it('never more than the twenty there are', () => {
    const s = mainPhase(empty());
    const at =
      landVertices(s).find((v) => freeNear(s, v) && coastal(s, v) && !deserted(s, v)) ?? '';
    const out = edit(s, (d) => {
      seatOf(d, 's0').tokens = 10;
      seatOf(d, 's1').tokens = 10;
    });
    const done = must(readyToSettle(out, 's0', at), { type: 'BUILD_SETTLEMENT', vertex: at }).state;
    expect(tokens(done, 's0') + tokens(done, 's1')).toBe(20);
  });
});

describe('spending trade tokens', () => {
  const armed = () => giveHand(giveHand(empty(), 's0', { ore: 3 }), 's1', { wool: 3 });
  const away = (s: GameState): GameState =>
    edit(s, (d) => {
      d.robberHex = t.landHexes.find((h) => d.board.hexes[h]?.terrain !== 'desert') ?? null;
    });
  const desertHex = (s: GameState) =>
    t.landHexes.find((h) => s.board.hexes[h]?.terrain === 'desert');
  /** A public point for a player: a settlement somewhere. */
  const point = (s: GameState, seat: SeatId) =>
    placeBuilding(s, seat, landVertices(s).find((v) => freeNear(s, v)) ?? '');

  it('is allowed before rolling and in the action phase', () => {
    expect(tokens(must(armed(), { type: 'TOKEN_TRADE' }).state, 's0')).toBe(4);
    expect(tokens(must(mainPhase(armed()), { type: 'TOKEN_TRADE' }).state, 's0')).toBe(4);
  });

  it('is not allowed in the turn of the other player', () => {
    expect(rejected(armed(), { type: 'TOKEN_TRADE' }, 's1')).toBe('NOT_YOUR_TURN');
    expect(
      rejected(away(armed()), { type: 'TOKEN_ROBBER', hex: desertHex(armed()) ?? null }, 's1'),
    ).toBe('NOT_YOUR_TURN');
  });

  it('costs one with as many points or fewer, and two with more', () => {
    const level = point(point(armed(), 's0'), 's1');
    expect(tokens(must(level, { type: 'TOKEN_TRADE' }).state, 's0')).toBe(4);
    const behind = point(armed(), 's1');
    expect(tokens(must(behind, { type: 'TOKEN_TRADE' }).state, 's0')).toBe(4);
    const ahead = point(armed(), 's0');
    expect(tokens(must(ahead, { type: 'TOKEN_TRADE' }).state, 's0')).toBe(3);
    expect(
      tokens(
        must(away(ahead), { type: 'TOKEN_ROBBER', hex: desertHex(ahead) ?? null }).state,
        's0',
      ),
    ).toBe(3);
  });

  it('does not count hidden victory point cards', () => {
    const s = edit(armed(), (d) => {
      d.devDeck.splice(d.devDeck.indexOf('victory_point'), 1);
      seatOf(d, 's0').devCards.push({ type: 'victory_point', boughtOnTurn: 0, played: false });
    });
    expect(tokens(must(s, { type: 'TOKEN_TRADE' }).state, 's0')).toBe(4);
    const theirs = edit(point(armed(), 's0'), (d) => {
      d.devDeck.splice(d.devDeck.indexOf('victory_point'), 1);
      seatOf(d, 's1').devCards.push({ type: 'victory_point', boughtOnTurn: 0, played: false });
    });
    expect(tokens(must(theirs, { type: 'TOKEN_TRADE' }).state, 's0')).toBe(3);
  });

  it('needs enough tokens', () => {
    const poor = edit(point(armed(), 's0'), (d) => {
      seatOf(d, 's0').tokens = 1;
    });
    expect(rejected(poor, { type: 'TOKEN_TRADE' })).toBe('NO_TOKENS');
  });

  it('happens once in a turn, whichever of the two it is, and again in the next own turn', () => {
    const s = away(mainPhase(armed()));
    const once = must(s, { type: 'TOKEN_ROBBER', hex: desertHex(s) ?? null }).state;
    expect(rejected(once, { type: 'TOKEN_TRADE' })).toBe('ONCE_PER_TURN');
    const next = must(once, { type: 'END_TURN' }).state;
    expect(must(next, { type: 'TOKEN_TRADE' }).state.seats.s1?.tokens).toBe(4);
  });

  it('forced trade: two cards by chance, two chosen ones back', () => {
    const s = giveHand(giveHand(empty(), 's0', { ore: 3 }), 's1', { wool: 2, grain: 2 });
    const taken = must(s, { type: 'TOKEN_TRADE' }).state;
    const count = (x: GameState, id: SeatId) =>
      Object.values(x.seats[id]?.hand ?? {}).reduce((a, b) => a + b, 0);
    expect([count(taken, 's0'), count(taken, 's1')]).toEqual([5, 2]);
    expect(rejected(taken, { type: 'ROLL_DICE' })).toBe('WRONG_PHASE');
    expect(rejected(taken, { type: 'GIVE_BACK', cards: { ore: 1 } })).toBe('WRONG_COUNT');
    expect(rejected(taken, { type: 'GIVE_BACK', cards: { brick: 2 } })).toBe(
      'INSUFFICIENT_RESOURCES',
    );
    const done = must(taken, { type: 'GIVE_BACK', cards: { ore: 2 } }).state;
    expect([count(done, 's0'), count(done, 's1')]).toEqual([3, 4]);
    expect(done.seats.s1?.hand.ore).toBe(2);
    expect(done.turn.phase).toBe('PRE_ROLL');
    expect(checkInvariants(done)).toEqual([]);
  });

  it('forced trade against a single card: it is taken and two are still given', () => {
    const s = giveHand(giveHand(empty(), 's0', { ore: 2 }), 's1', { wool: 1 });
    const taken = must(s, { type: 'TOKEN_TRADE' }).state;
    const done = must(taken, { type: 'GIVE_BACK', cards: { ore: 2 } }).state;
    expect(done.seats.s0?.hand).toMatchObject({ ore: 0, wool: 1 });
    expect(done.seats.s1?.hand).toMatchObject({ ore: 2, wool: 0 });
  });

  it('move robber: to the desert, and nobody loses a card', () => {
    const s = away(armed());
    const hex = desertHex(s) ?? '';
    const beside = (t.hexVertices[hex] ?? []).find((v) => freeNear(s, v)) ?? '';
    const built = placeBuilding(s, 's1', beside);
    const other = t.landHexes.find(
      (h) => s.board.hexes[h]?.terrain !== 'desert' && h !== s.robberHex,
    );
    expect(rejected(built, { type: 'TOKEN_ROBBER', hex: other ?? '' })).toBe('INVALID_LOCATION');
    const done = must(built, { type: 'TOKEN_ROBBER', hex }).state;
    expect(done.robberHex).toBe(hex);
    expect(done.seats.s1?.hand).toEqual(built.seats.s1?.hand);
    expect(done.seats.s0?.hand).toEqual(built.seats.s0?.hand);
    expect(done.turn.phase).toBe('PRE_ROLL');
  });
});

describe('giving a Knight back for tokens', () => {
  it('brings two tokens, once in a turn, before the roll or after it', () => {
    for (const s of [empty(), main()]) {
      const armed = knights(s, { s0: 2 });
      const done = must(armed, { type: 'RETIRE_KNIGHT' }).state;
      expect(tokens(done, 's0')).toBe(7);
      expect(done.seats.s0?.playedKnights).toBe(1);
      expect(rejected(done, { type: 'RETIRE_KNIGHT' })).toBe('ONCE_PER_TURN');
      expect(checkInvariants(done)).toEqual([]);
    }
  });

  it('is besides the one spending of a turn', () => {
    const s = giveHand(knights(empty(), { s0: 1 }), 's1', { wool: 2 });
    const a = must(s, { type: 'RETIRE_KNIGHT' }).state;
    const b = must(a, { type: 'TOKEN_TRADE' }).state;
    expect(tokens(b, 's0')).toBe(6);
  });

  it('takes a Knight that has been played only', () => {
    const s = edit(empty(), (d) => {
      d.devDeck.splice(d.devDeck.indexOf('knight'), 1);
      seatOf(d, 's0').devCards.push({ type: 'knight', boughtOnTurn: 0, played: false });
    });
    expect(rejected(s, { type: 'RETIRE_KNIGHT' })).toBe('DEV_CARD_NOT_OWNED');
  });

  const cases: [string, number, number, SeatId | null, number][] = [
    ['keeps the army when still ahead', 5, 3, 's0', 4],
    ['keeps it when only level', 4, 3, 's0', 3],
    ['loses it to the other with more', 3, 3, 's1', 3],
    ['leaves it to nobody below three on both sides', 3, 2, null, 0],
  ];
  it.each(cases)('%s', (_, mine, theirs, holder, size) => {
    const s = army(knights(empty(), { s0: mine, s1: theirs }), 's0', mine);
    const done = must(s, { type: 'RETIRE_KNIGHT' }).state;
    expect(done.awards.largestArmy).toEqual({ holder, size });
  });
});

describe('the robber and neutral pieces', () => {
  it('may stand beside a neutral settlement and takes nothing from it', () => {
    const s = empty();
    const hex = land(s, homeOf(s, 's2')).find((h) => h !== s.robberHex) ?? '';
    const seven = must(rollingTo(s, 7), { type: 'ROLL_DICE' }).state;
    const moved = must(seven, { type: 'MOVE_ROBBER', hex }).state;
    expect(moved.turn.phase).toBe('PRE_ROLL');
    expect(moved.turn.stealTargets).toEqual([]);
  });

  it('steals from the other player where a neutral settlement stands too', () => {
    const s = empty();
    const home = homeOf(s, 's2');
    const hex = land(s, home).find((h) => h !== s.robberHex) ?? '';
    const corner = (t.hexVertices[hex] ?? []).find((v) => freeNear(s, v)) ?? '';
    const built = giveHand(placeBuilding(s, 's1', corner), 's1', { wool: 1 });
    const seven = must(rollingTo(built, 7), { type: 'ROLL_DICE' }).state;
    const moved = must(seven, { type: 'MOVE_ROBBER', hex }).state;
    expect(moved.seats.s0?.hand.wool).toBe(1);
  });
});

describe('what is shown', () => {
  it('lets both seats and a spectator see the tokens and neutral pieces', () => {
    for (const who of ['s0', 's1', 'public'] as const) {
      const text = JSON.stringify(projectFor(opening(), who));
      expect(text).toContain('"tokens":5');
      expect(text).toContain('v1,-2S');
    }
  });
});

describe('a game without the option', () => {
  const games: [string, () => GameState][] = [
    ['three players', () => bare(3)],
    ['two players with the own rules for two', () => bare(2)],
  ];

  it.each(games)('%s: no neutral pieces, tokens or second roll', (_, make) => {
    const s = make();
    expect(Object.keys(s.pieces.buildings)).toEqual([]);
    for (const id of s.seatOrder) expect(s.seats[id]?.tokens).toBeUndefined();
    const one = must(rollingTo(s, 8), { type: 'ROLL_DICE' }).state;
    expect(one.turn.phase).toBe('MAIN');
    expect(rejected(one, { type: 'ROLL_DICE' })).toBe('ALREADY_ROLLED');
    expect(rejected(one, { type: 'TOKEN_TRADE' })).toBe('WRONG_MODE');
    expect(rejected(one, { type: 'RETIRE_KNIGHT' })).toBe('WRONG_MODE');
    expect(rejected(one, { type: 'TOKEN_ROBBER', hex: null })).toBe('WRONG_MODE');
    const at = farCornerPlain(one);
    const road = giveHand(placeBuilding(one, 's0', at), 's0', ROAD);
    const built = must(road, { type: 'BUILD_ROAD', edge: roadBeside(road, at) }).state;
    expect(built.turn.phase).toBe('MAIN');
    expect(Object.keys(built.pieces.roads)).toHaveLength(1);
  });

  it('gives no tokens in the opening', () => {
    const s = runSetup(newGame(3));
    for (const id of s.seatOrder) expect(s.seats[id]?.tokens).toBeUndefined();
    expect(Object.keys(s.pieces.buildings)).toHaveLength(6);
  });
});

const farCornerPlain = (s: GameState): VertexId => {
  const found = landVertices(s).find((v) => freeNear(s, v));
  if (found === undefined) throw new Error('no corner');
  return found;
};
