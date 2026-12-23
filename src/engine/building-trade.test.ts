import { describe, expect, it } from 'vitest';
import { topology } from './board/topology';
import { RESOURCES, type Resource } from './ids';
import { getLegalActions } from './legal';
import { seatOf } from './seats';
import {
  CENTRE,
  edit,
  giveHand,
  mainPhase,
  must,
  placeBuilding,
  placeRoads,
  playing,
  rejected,
} from './testing/kit';
import { bare } from './testing/kit';

const t = topology();
const main = (n = 3) => mainPhase(bare(n));
const edgesOf = (v: string) => t.vertexEdges[v] as string[];
const far = (e: string, v: string) =>
  ((t.edgeVertices[e] as string[])[0] === v
    ? (t.edgeVertices[e] as string[])[1]
    : (t.edgeVertices[e] as string[])[0]) as string;
const ROAD = { brick: 1, lumber: 1 };
const SETTLEMENT = { brick: 1, lumber: 1, wool: 1, grain: 1 };

describe('rules §3 building', () => {
  it('§3 a road needs resources and a connection, then costs brick and lumber', () => {
    let s = main();
    const [e] = edgesOf(CENTRE) as [string];
    s = placeBuilding(s, 's0', CENTRE);
    expect(rejected(s, { type: 'BUILD_ROAD', edge: e })).toBe('INSUFFICIENT_RESOURCES');
    s = giveHand(s, 's0', ROAD);
    const r = must(s, { type: 'BUILD_ROAD', edge: e });
    expect(r.state.pieces.roads[e]).toBe('s0');
    expect(seatOf(r.state, 's0').hand).toEqual({ brick: 0, lumber: 0, wool: 0, grain: 0, ore: 0 });
    expect(r.state.bank.brick).toBe(19);
    expect(seatOf(r.state, 's0').remaining.roads).toBe(14);
    expect(rejected(r.state, { type: 'BUILD_ROAD', edge: e })).toBe('OCCUPIED');
    const lonely = t.edges.find(
      (x) =>
        !(t.edgeVertices[x] as string[]).includes(CENTRE) && !edgesOf(far(e, CENTRE)).includes(x),
    ) as string;
    expect(rejected(giveHand(r.state, 's0', ROAD), { type: 'BUILD_ROAD', edge: lonely })).toBe(
      'NOT_CONNECTED',
    );
    expect(rejected(s, { type: 'BUILD_ROAD', edge: 'e99,99E' })).toBe('INVALID_LOCATION');
  });

  it("§3 a road may continue from an own road, but not through an opponent's building", () => {
    let s = main();
    const [e1] = edgesOf(CENTRE) as [string];
    const b = far(e1, CENTRE);
    const e2 = edgesOf(b).find((x) => x !== e1) as string;
    s = placeBuilding(s, 's0', CENTRE);
    s = placeRoads(s, 's0', [e1]);
    s = giveHand(s, 's0', ROAD);
    expect(must(s, { type: 'BUILD_ROAD', edge: e2 }).state.pieces.roads[e2]).toBe('s0');
    const blocked = placeBuilding(s, 's1', b);
    expect(rejected(blocked, { type: 'BUILD_ROAD', edge: e2 })).toBe('NOT_CONNECTED');
    const ownBeyond = placeBuilding(blocked, 's0', far(e2, b));
    expect(must(ownBeyond, { type: 'BUILD_ROAD', edge: e2 }).state.pieces.roads[e2]).toBe('s0');
  });

  it('§3 a settlement needs the distance rule, a connecting road, resources and a piece', () => {
    let s = main();
    const [e1] = edgesOf(CENTRE) as [string];
    const b = far(e1, CENTRE);
    s = placeBuilding(s, 's0', CENTRE);
    s = placeRoads(s, 's0', [e1]);
    const next = far(edgesOf(b).find((x) => x !== e1) as string, b);
    s = placeRoads(s, 's0', [edgesOf(b).find((x) => x !== e1) as string]);
    s = giveHand(s, 's0', SETTLEMENT);
    expect(rejected(s, { type: 'BUILD_SETTLEMENT', vertex: b })).toBe('DISTANCE_RULE');
    expect(rejected(s, { type: 'BUILD_SETTLEMENT', vertex: CENTRE })).toBe('OCCUPIED');
    const nowhere = t.vertices.find(
      (v) =>
        v !== next &&
        !edgesOf(v).some((e) => s.pieces.roads[e] !== undefined) &&
        !(t.vertexNeighbours[v] as string[]).some((n) => s.pieces.buildings[n] !== undefined),
    ) as string;
    expect(rejected(s, { type: 'BUILD_SETTLEMENT', vertex: nowhere })).toBe('NOT_CONNECTED');
    expect(rejected(giveHand(s, 's0', {}), { type: 'BUILD_SETTLEMENT', vertex: next })).toBe(
      'INSUFFICIENT_RESOURCES',
    );
    const built = must(s, { type: 'BUILD_SETTLEMENT', vertex: next });
    expect(built.state.pieces.buildings[next]).toEqual({ seat: 's0', kind: 'settlement' });
    expect(built.events.find((e) => e.type === 'BUILT')).toMatchObject({
      piece: 'settlement',
      vp: 2,
    });
    const noPieces = edit(s, (d) => {
      seatOf(d, 's0').remaining.settlements = 0;
    });
    expect(rejected(noPieces, { type: 'BUILD_SETTLEMENT', vertex: next })).toBe('NO_PIECES_LEFT');
  });

  it('§3 a city replaces an own settlement, returns the piece and adds a point', () => {
    let s = main();
    s = placeBuilding(s, 's0', CENTRE);
    s = giveHand(s, 's0', { ore: 3, grain: 2 });
    const r = must(s, { type: 'BUILD_CITY', vertex: CENTRE });
    const seat = seatOf(r.state, 's0');
    expect(r.state.pieces.buildings[CENTRE]?.kind).toBe('city');
    expect(seat.remaining).toEqual({ roads: 15, settlements: 5, cities: 3 });
    expect(r.events.find((e) => e.type === 'BUILT')).toMatchObject({ piece: 'city', vp: 2 });
    expect(
      rejected(giveHand(r.state, 's0', { ore: 3, grain: 2 }), {
        type: 'BUILD_CITY',
        vertex: CENTRE,
      }),
    ).toBe('OCCUPIED');
    expect(rejected(s, { type: 'BUILD_CITY', vertex: t.vertices[0] as string })).toBe(
      'INVALID_LOCATION',
    );
    const theirs = placeBuilding(s, 's1', t.vertexNeighbours[CENTRE]?.[0] as string);
    expect(
      rejected(giveHand(theirs, 's0', { ore: 3, grain: 2 }), {
        type: 'BUILD_CITY',
        vertex: t.vertexNeighbours[CENTRE]?.[0] as string,
      }),
    ).toBe('INVALID_LOCATION');
    expect(
      rejected(giveHand(s, 's0', { ore: 2, grain: 2 }), { type: 'BUILD_CITY', vertex: CENTRE }),
    ).toBe('INSUFFICIENT_RESOURCES');
  });

  it('§3 piece limits: no 16th road', () => {
    let s = main();
    s = placeBuilding(s, 's0', CENTRE);
    s = edit(s, (d) => {
      seatOf(d, 's0').remaining.roads = 0;
    });
    s = giveHand(s, 's0', ROAD);
    expect(rejected(s, { type: 'BUILD_ROAD', edge: edgesOf(CENTRE)[0] as string })).toBe(
      'NO_PIECES_LEFT',
    );
  });

  it('§3 building is only possible in the main phase of your own turn', () => {
    const s = giveHand(playing(3), 's0', SETTLEMENT);
    expect(rejected(s, { type: 'BUILD_ROAD', edge: edgesOf(CENTRE)[0] as string })).toBe(
      'MUST_ROLL_FIRST',
    );
    const m = mainPhase(s);
    expect(rejected(m, { type: 'BUILD_ROAD', edge: edgesOf(CENTRE)[0] as string }, 's1')).toBe(
      'NOT_YOUR_TURN',
    );
  });
});

describe('rules §5 trading', () => {
  it('§5 the bank takes 4 of one resource for 1 of another, exactly', () => {
    let s = main();
    s = giveHand(s, 's0', { brick: 5 });
    const r = must(s, { type: 'BANK_TRADE', give: 'brick', giveCount: 4, take: 'ore' });
    expect(seatOf(r.state, 's0').hand).toMatchObject({ brick: 1, ore: 1 });
    expect(r.state.bank.brick).toBe(18);
    expect(rejected(s, { type: 'BANK_TRADE', give: 'brick', giveCount: 3, take: 'ore' })).toBe(
      'BANK_RATE_UNAVAILABLE',
    );
    expect(rejected(s, { type: 'BANK_TRADE', give: 'brick', giveCount: 4, take: 'brick' })).toBe(
      'INVALID_TRADE',
    );
    expect(
      rejected(giveHand(s, 's0', { brick: 3 }), {
        type: 'BANK_TRADE',
        give: 'brick',
        giveCount: 4,
        take: 'ore',
      }),
    ).toBe('INSUFFICIENT_RESOURCES');
    const empty = edit(s, (d) => {
      d.bank.ore = 0;
      seatOf(d, 's1').hand.ore = 19;
    });
    expect(rejected(empty, { type: 'BANK_TRADE', give: 'brick', giveCount: 4, take: 'ore' })).toBe(
      'BANK_EMPTY',
    );
  });

  const harbour = (
    kind: 'generic' | Resource,
    portRates?: { generic: number; specific: number },
  ) => {
    const s0 = mainPhase(bare(3, portRates === undefined ? {} : { portRates }));
    const h = s0.board.harbours.find((x) => x.kind === kind);
    if (h === undefined) throw new Error('no such harbour');
    return { s: placeBuilding(s0, 's0', (t.edgeVertices[h.edge] as string[])[0] as string) };
  };

  it('§5 a generic harbour gives 3:1 and a specific one gives 2:1 for its resource only', () => {
    const g = harbour('generic').s;
    for (const r of RESOURCES)
      expect(
        must(giveHand(g, 's0', { [r]: 3 }), {
          type: 'BANK_TRADE',
          give: r,
          giveCount: 3,
          take: r === 'ore' ? 'brick' : 'ore',
        }).state.stateVersion,
      ).toBe(1);
    const w = harbour('wool').s;
    expect(
      must(giveHand(w, 's0', { wool: 2 }), {
        type: 'BANK_TRADE',
        give: 'wool',
        giveCount: 2,
        take: 'ore',
      }).state.stateVersion,
    ).toBe(1);
    expect(
      rejected(giveHand(w, 's0', { brick: 3 }), {
        type: 'BANK_TRADE',
        give: 'brick',
        giveCount: 3,
        take: 'ore',
      }),
    ).toBe('BANK_RATE_UNAVAILABLE');
    expect(
      rejected(giveHand(w, 's0', { wool: 3 }), {
        type: 'BANK_TRADE',
        give: 'wool',
        giveCount: 3,
        take: 'ore',
      }),
    ).toBe('BANK_RATE_UNAVAILABLE');
  });

  it('§5 a harbour asks what the rules of this game say, and the legal actions follow', () => {
    const rates = { generic: 2, specific: 1 };
    const trade = (give: Resource, giveCount: number) =>
      ({ type: 'BANK_TRADE', give, giveCount, take: 'ore' }) as const;
    const g = giveHand(harbour('generic', rates).s, 's0', { brick: 4 });
    expect(must(g, trade('brick', 2)).state.seats.s0?.hand).toMatchObject({ brick: 2, ore: 1 });
    expect(rejected(g, trade('brick', 3))).toBe('BANK_RATE_UNAVAILABLE');
    expect(rejected(g, trade('brick', 1))).toBe('BANK_RATE_UNAVAILABLE');
    const w = giveHand(harbour('wool', rates).s, 's0', { wool: 1, brick: 4 });
    expect(must(w, trade('wool', 1)).state.seats.s0?.hand).toMatchObject({ wool: 0, ore: 1 });
    // Without a harbour for it, the bank's own rate has not changed.
    expect(getLegalActions(w, 's0').bankRates).toMatchObject({ wool: 1, brick: 4, grain: 4 });
  });

  it('§5 a seat next to (not on) a harbour gets no rate', () => {
    const s0 = main();
    const h = s0.board.harbours[0] as { edge: string };
    const ends = t.edgeVertices[h.edge] as string[];
    const adjacent = (t.vertexNeighbours[ends[0] as string] as string[]).find(
      (v) => !ends.includes(v),
    ) as string;
    const s = giveHand(placeBuilding(s0, 's0', adjacent), 's0', { brick: 3 });
    expect(rejected(s, { type: 'BANK_TRADE', give: 'brick', giveCount: 3, take: 'ore' })).toBe(
      'BANK_RATE_UNAVAILABLE',
    );
  });

  it('§5 two-player games use the configured universal rate', () => {
    const s = giveHand(
      mainPhase(bare(2, { playerCount: 2, tradeMode: 'bankOnly', twoPlayer: { bankRate: 3 } })),
      's0',
      { brick: 3 },
    );
    expect(
      must(s, { type: 'BANK_TRADE', give: 'brick', giveCount: 3, take: 'ore' }).state.stateVersion,
    ).toBe(1);
    expect(
      rejected(s, { type: 'PROPOSE_TRADE', give: { brick: 1 }, want: { ore: 1 }, to: ['s1'] }),
    ).toBe('INVALID_TRADE');
  });

  const offer = () => {
    let s = main(3);
    s = giveHand(s, 's0', { brick: 2 });
    s = giveHand(s, 's1', { ore: 1 });
    s = giveHand(s, 's2', { wool: 1 });
    return s;
  };

  it('§5 propose, accept, confirm moves exactly the offered cards', () => {
    let s = must(offer(), {
      type: 'PROPOSE_TRADE',
      give: { brick: 2 },
      want: { ore: 1 },
      to: ['s1', 's2'],
    }).state;
    const id = s.pendingTrade?.id as string;
    s = must(s, { type: 'RESPOND_TRADE', tradeId: id, accept: true }, 's1').state;
    s = must(s, { type: 'RESPOND_TRADE', tradeId: id, accept: false }, 's2').state;
    expect(rejected(s, { type: 'CONFIRM_TRADE', tradeId: id, with: 's2' })).toBe(
      'TRADE_NOT_ACCEPTED',
    );
    const done = must(s, { type: 'CONFIRM_TRADE', tradeId: id, with: 's1' });
    expect(seatOf(done.state, 's0').hand).toMatchObject({ brick: 0, ore: 1 });
    expect(seatOf(done.state, 's1').hand).toMatchObject({ brick: 2, ore: 0 });
    expect(done.state.pendingTrade).toBeNull();
    expect(done.events[0]?.type).toBe('TRADE_COMPLETED');
  });

  it('§5 offers are validated: no overlap, no empty side, only cards you hold, no self', () => {
    const s = offer();
    const bad = (a: Parameters<typeof rejected>[1]) => rejected(s, a);
    expect(bad({ type: 'PROPOSE_TRADE', give: { brick: 1 }, want: { brick: 1 }, to: ['s1'] })).toBe(
      'INVALID_TRADE',
    );
    expect(bad({ type: 'PROPOSE_TRADE', give: {}, want: { ore: 1 }, to: ['s1'] })).toBe(
      'INVALID_TRADE',
    );
    expect(bad({ type: 'PROPOSE_TRADE', give: { brick: 3 }, want: { ore: 1 }, to: ['s1'] })).toBe(
      'INSUFFICIENT_RESOURCES',
    );
    expect(bad({ type: 'PROPOSE_TRADE', give: { brick: 1 }, want: { ore: 1 }, to: ['s0'] })).toBe(
      'INVALID_TRADE',
    );
    expect(
      bad({ type: 'PROPOSE_TRADE', give: { brick: 1 }, want: { ore: 1 }, to: ['s1', 's1'] }),
    ).toBe('INVALID_TRADE');
  });

  it('§5 only the active seat proposes; others only respond, and only with cards they hold', () => {
    const s0 = offer();
    expect(
      rejected(
        s0,
        { type: 'PROPOSE_TRADE', give: { ore: 1 }, want: { brick: 1 }, to: ['s0'] },
        's1',
      ),
    ).toBe('NOT_YOUR_TURN');
    const s = must(s0, {
      type: 'PROPOSE_TRADE',
      give: { brick: 1 },
      want: { ore: 1 },
      to: ['s1'],
    }).state;
    const id = s.pendingTrade?.id as string;
    expect(rejected(s, { type: 'RESPOND_TRADE', tradeId: id, accept: true }, 's2')).toBe(
      'INVALID_TRADE',
    );
    expect(rejected(s, { type: 'RESPOND_TRADE', tradeId: 't999', accept: true }, 's1')).toBe(
      'TRADE_NOT_PENDING',
    );
    const poor = giveHand(s, 's1', {});
    expect(rejected(poor, { type: 'RESPOND_TRADE', tradeId: id, accept: true }, 's1')).toBe(
      'INSUFFICIENT_RESOURCES',
    );
    expect(
      must(poor, { type: 'RESPOND_TRADE', tradeId: id, accept: false }, 's1').state.pendingTrade
        ?.responses.s1,
    ).toBe('decline');
  });

  it('§5 a trade is dropped when cards change, on cancel, on a new offer and at END_TURN', () => {
    let s = must(offer(), {
      type: 'PROPOSE_TRADE',
      give: { brick: 2 },
      want: { ore: 1 },
      to: ['s1'],
    }).state;
    const id = s.pendingTrade?.id as string;
    s = must(s, { type: 'RESPOND_TRADE', tradeId: id, accept: true }, 's1').state;
    const spent = giveHand(s, 's0', { brick: 1 });
    const r = must(spent, { type: 'CONFIRM_TRADE', tradeId: id, with: 's1' });
    expect(r.state.pendingTrade).toBeNull();
    expect(r.events).toMatchObject([{ type: 'TRADE_CANCELLED', reason: 'unaffordable' }]);

    const c = must(s, { type: 'CANCEL_TRADE', tradeId: id });
    expect(c.events).toMatchObject([{ type: 'TRADE_CANCELLED', reason: 'cancelled' }]);
    const replaced = must(s, {
      type: 'PROPOSE_TRADE',
      give: { brick: 1 },
      want: { ore: 1 },
      to: ['s1'],
    });
    expect(replaced.events.map((e) => e.type)).toEqual(['TRADE_CANCELLED', 'TRADE_PROPOSED']);
    const ended = must(s, { type: 'END_TURN' });
    expect(ended.events.map((e) => e.type)).toContain('TRADE_CANCELLED');
    expect(ended.state.pendingTrade).toBeNull();
    // Building something that makes the offer unaffordable cancels it too.
    const spend = edit(s, (d) => {
      seatOf(d, 's0').hand = { brick: 2, lumber: 1, wool: 0, grain: 0, ore: 0 };
      d.bank.lumber -= 1;
      d.pieces.buildings[CENTRE] = { seat: 's0', kind: 'settlement' };
    });
    const afterRoad = must(spend, { type: 'BUILD_ROAD', edge: edgesOf(CENTRE)[0] as string });
    expect(afterRoad.state.pendingTrade).toBeNull();
  });
});
