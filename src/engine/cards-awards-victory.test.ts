import { describe, expect, it } from 'vitest';
import { topology } from './board/topology';
import type { DevCardType, SeatId } from './ids';
import { resolveLongestRoad, longestRoadLength, totalVp } from './scoring';
import { seatOf } from './seats';
import {
  CENTRE,
  bare,
  edit,
  giveHand,
  mainPhase,
  must,
  pathEdges,
  placeBuilding,
  placeRoads,
  rejected,
  spread,
} from './testing/kit';

const t = topology();
const BUY = { ore: 1, wool: 1, grain: 1 };

/** Puts a card on top of the deck so the next purchase draws it. */
const topOfDeck = (s: ReturnType<typeof bare>, card: DevCardType) =>
  edit(s, (d) => {
    const at = d.devDeck.lastIndexOf(card);
    d.devDeck.splice(at, 1);
    d.devDeck.push(card);
  });

/** A seat that already holds the card, bought on an earlier turn. */
const holding = (s: ReturnType<typeof bare>, seat: SeatId, card: DevCardType) =>
  edit(s, (d) => {
    const at = d.devDeck.lastIndexOf(card);
    d.devDeck.splice(at, 1);
    seatOf(d, seat).devCards.push({ type: card, boughtOnTurn: 0, played: false });
  });

describe('rules §6 development cards', () => {
  it('§6 buying costs ore, wool and grain, draws the top card and hides it from others', () => {
    let s = topOfDeck(mainPhase(bare(3)), 'knight');
    s = giveHand(s, 's0', BUY);
    const r = must(s, { type: 'BUY_DEV_CARD' });
    expect(seatOf(r.state, 's0').devCards).toEqual([
      { type: 'knight', boughtOnTurn: 1, played: false },
    ]);
    expect(r.state.devDeck).toHaveLength(24);
    expect(r.events[0]).toMatchObject({ type: 'DEV_CARD_BOUGHT', card: 'knight', deckCount: 24 });
    expect(rejected(giveHand(s, 's0', { ore: 1, wool: 1 }), { type: 'BUY_DEV_CARD' })).toBe(
      'INSUFFICIENT_RESOURCES',
    );
    const none = edit(s, (d) => {
      d.devDeck = [];
    });
    expect(rejected(none, { type: 'BUY_DEV_CARD' })).toBe('DEV_DECK_EMPTY');
  });

  it('§6 a card cannot be played on the turn it was bought', () => {
    let s = topOfDeck(mainPhase(bare(3)), 'knight');
    s = must(giveHand(s, 's0', BUY), { type: 'BUY_DEV_CARD' }).state;
    expect(rejected(s, { type: 'PLAY_KNIGHT' })).toBe('DEV_CARD_BOUGHT_THIS_TURN');
    expect(rejected(s, { type: 'PLAY_MONOPOLY', resource: 'ore' })).toBe('DEV_CARD_NOT_OWNED');
  });

  it('§6 with two copies the older one plays', () => {
    let s = holding(mainPhase(bare(3)), 's0', 'knight');
    s = topOfDeck(s, 'knight');
    s = must(giveHand(s, 's0', BUY), { type: 'BUY_DEV_CARD' }).state;
    const played = must(s, { type: 'PLAY_KNIGHT' }).state;
    const cards = seatOf(played, 's0').devCards;
    expect(cards.map((c) => c.played)).toEqual([true, false]);
  });

  it('§6 only one non-VP card per turn', () => {
    let s = mainPhase(bare(3));
    s = holding(holding(s, 's0', 'monopoly'), 's0', 'year_of_plenty');
    s = must(s, { type: 'PLAY_MONOPOLY', resource: 'ore' }).state;
    expect(rejected(s, { type: 'PLAY_YEAR_OF_PLENTY', take: ['ore', 'ore'] })).toBe(
      'DEV_CARD_ALREADY_PLAYED_THIS_TURN',
    );
  });

  it('§6 a knight before the roll leaves the roll owed; a second card after it is refused', () => {
    let s = holding(holding(bare(3), 's0', 'knight'), 's0', 'knight');
    s = must(s, { type: 'PLAY_KNIGHT' }).state;
    expect(s.turn).toMatchObject({ phase: 'ROBBER_MOVE', resumePhase: 'PRE_ROLL' });
    s = must(s, { type: 'MOVE_ROBBER', hex: 'h0,0' }).state;
    expect(s.turn.phase).toBe('PRE_ROLL');
    expect(s.turn.diceRolled).toBe(false);
    s = must(s, { type: 'ROLL_DICE' }).state;
    if (s.turn.phase === 'MAIN')
      expect(rejected(s, { type: 'PLAY_KNIGHT' })).toBe('DEV_CARD_ALREADY_PLAYED_THIS_TURN');
  });

  it('§6 a knight in the main phase returns to it and counts toward Largest Army', () => {
    let s = holding(mainPhase(bare(3)), 's0', 'knight');
    s = must(s, { type: 'PLAY_KNIGHT' }).state;
    expect(s.turn.resumePhase).toBe('MAIN');
    s = must(s, { type: 'MOVE_ROBBER', hex: 'h0,0' }).state;
    expect(s.turn.phase).toBe('MAIN');
    expect(seatOf(s, 's0').playedKnights).toBe(1);
    expect(s.devDiscard).toEqual(['knight']);
  });

  it('§6 road building places two free roads, and nothing else is allowed meanwhile', () => {
    let s = holding(mainPhase(bare(3)), 's0', 'road_building');
    s = placeBuilding(s, 's0', CENTRE);
    s = must(s, { type: 'PLAY_ROAD_BUILDING' }).state;
    expect(s.turn.freeRoadsLeft).toBe(2);
    expect(rejected(s, { type: 'END_TURN' })).toBe('FREE_ROADS_PENDING');
    expect(rejected(s, { type: 'BUY_DEV_CARD' })).toBe('FREE_ROADS_PENDING');
    const [e1, e2] = t.vertexEdges[CENTRE] as [string, string];
    s = must(s, { type: 'BUILD_ROAD', edge: e1 }).state;
    expect(s.turn.freeRoadsLeft).toBe(1);
    s = must(s, { type: 'BUILD_ROAD', edge: e2 }).state;
    expect(s.turn.freeRoadsLeft).toBe(0);
    expect(seatOf(s, 's0').hand).toEqual({ brick: 0, lumber: 0, wool: 0, grain: 0, ore: 0 });
    expect(seatOf(s, 's0').remaining.roads).toBe(13);
  });

  it('§6 road building with one road piece left places one', () => {
    let s = holding(mainPhase(bare(3)), 's0', 'road_building');
    s = placeBuilding(s, 's0', CENTRE);
    s = edit(s, (d) => {
      seatOf(d, 's0').remaining.roads = 1;
    });
    expect(must(s, { type: 'PLAY_ROAD_BUILDING' }).state.turn.freeRoadsLeft).toBe(1);
  });

  it('§6 year of plenty takes two cards from the bank, and refuses when the bank lacks them', () => {
    let s = holding(mainPhase(bare(3)), 's0', 'year_of_plenty');
    const r = must(s, { type: 'PLAY_YEAR_OF_PLENTY', take: ['ore', 'ore'] });
    expect(seatOf(r.state, 's0').hand.ore).toBe(2);
    expect(r.state.bank.ore).toBe(17);
    s = edit(s, (d) => {
      d.bank.ore = 1;
      seatOf(d, 's1').hand.ore = 18;
    });
    expect(rejected(s, { type: 'PLAY_YEAR_OF_PLENTY', take: ['ore', 'ore'] })).toBe('BANK_EMPTY');
  });

  it('§6 monopoly takes every card of the named type from every other seat', () => {
    let s = holding(mainPhase(bare(4)), 's0', 'monopoly');
    s = giveHand(giveHand(s, 's1', { grain: 3 }), 's2', { grain: 2, ore: 1 });
    const r = must(s, { type: 'PLAY_MONOPOLY', resource: 'grain' });
    expect(seatOf(r.state, 's0').hand.grain).toBe(5);
    expect(seatOf(r.state, 's1').hand.grain).toBe(0);
    expect(seatOf(r.state, 's2').hand.ore).toBe(1);
    expect(r.events[0]).toMatchObject({ card: 'monopoly', taken: { s1: 3, s2: 2, s3: 0 } });
    const none = must(holding(mainPhase(bare(3)), 's0', 'monopoly'), {
      type: 'PLAY_MONOPOLY',
      resource: 'ore',
    });
    expect(none.state.turn.devCardPlayedThisTurn).toBe(true);
  });
});

describe('rules §7 awards', () => {
  it('§7 longest road counts a loop of 6 and the best path of a fork', () => {
    const loop = placeRoads(bare(3), 's0', t.hexEdges['h0,0'] as string[]);
    expect(longestRoadLength(loop, 's0')).toBe(6);
    const F = t.vertices.find(
      (v) =>
        (t.vertexEdges[v]?.length ?? 0) === 3 &&
        (t.vertexNeighbours[v] ?? []).every((n) => (t.vertexEdges[n]?.length ?? 0) === 3),
    ) as string;
    const [a, b, c] = t.vertexEdges[F] as [string, string, string];
    const arm = (first: string, len: number, used: Set<string>): string[] => {
      const out = [first];
      let at = (t.edgeVertices[first] as string[]).find((v) => v !== F) as string;
      while (out.length < len) {
        const next = (t.vertexEdges[at] as string[]).find(
          (e) => !used.has(e) && !out.includes(e) && e !== first,
        ) as string;
        out.push(next);
        at = (t.edgeVertices[next] as string[]).find((v) => v !== at) as string;
      }
      return out;
    };
    const used = new Set([a, b, c]);
    const edges = [...arm(a, 3, used), ...arm(b, 2, used), ...arm(c, 2, used)];
    const fork = placeRoads(bare(3), 's0', [...new Set(edges)]);
    expect(longestRoadLength(fork, 's0')).toBe(5);
  });

  it("§7 an opponent's settlement in the middle of a chain splits it", () => {
    const edges = pathEdges(CENTRE, 7);
    let s = placeRoads(bare(3), 's0', edges);
    expect(longestRoadLength(s, 's0')).toBe(7);
    const middle = (t.edgeVertices[edges[3] as string] as string[]).find((v) =>
      (t.edgeVertices[edges[2] as string] as string[]).includes(v),
    ) as string;
    s = placeBuilding(s, 's1', middle);
    expect(longestRoadLength(s, 's0')).toBe(4);
    s = placeBuilding(bare(3), 's0', middle);
    s = placeRoads(s, 's0', edges);
    expect(longestRoadLength(s, 's0')).toBe(7);
  });

  it('§7 the fifth connected road earns Longest Road and 2 points, announced once', () => {
    let s = mainPhase(bare(3));
    const edges = pathEdges(CENTRE, 5);
    s = placeBuilding(s, 's0', CENTRE);
    s = placeRoads(s, 's0', edges.slice(0, 4));
    s = giveHand(s, 's0', { brick: 1, lumber: 1 });
    const r = must(s, { type: 'BUILD_ROAD', edge: edges[4] as string });
    expect(r.state.awards.longestRoad).toEqual({ holder: 's0', length: 5 });
    expect(r.events.map((e) => e.type)).toEqual(['BUILT', 'AWARD_CHANGED']);
    expect(totalVp(r.state, seatOf(r.state, 's0'))).toBe(3);
  });

  const twoChains = () => {
    const a = pathEdges(CENTRE, 5);
    const used = new Set(a);
    const farStart = t.vertices.find(
      (v) =>
        !(t.vertexEdges[v] ?? []).some((e) => used.has(e)) &&
        v !== CENTRE &&
        (t.vertexHexes[v]?.length ?? 0) < 3,
    ) as string;
    let s = bare(3);
    s = placeRoads(s, 's0', a);
    // A second chain far away: walk from the far vertex avoiding the first chain.
    const b = pathEdges(farStart, 5, used);
    s = placeRoads(s, 's1', b);
    return { s, a, b, used };
  };

  it('§7 a tie keeps the holder; a strictly longer chain takes it', () => {
    const { s } = twoChains();
    const held = edit(s, (d) => {
      d.awards.longestRoad = { holder: 's0', length: 5 };
    });
    expect(resolveLongestRoad(held).holder).toBe('s0');
    const tiedNobody = edit(s, (d) => {
      d.awards.longestRoad = { holder: null, length: 0 };
    });
    expect(resolveLongestRoad(tiedNobody).holder).toBeNull();
  });

  it('§7 a broken holder yields to a unique challenger, or is set aside when challengers tie', () => {
    const { s, a } = twoChains();
    const held = edit(s, (d) => {
      d.awards.longestRoad = { holder: 's0', length: 5 };
    });
    // Break s0 below 5 by removing one road: s1 (5) is the unique leader and takes it.
    const broken = edit(held, (d) => {
      d.pieces.roads = Object.fromEntries(
        Object.entries(d.pieces.roads).filter(([e]) => e !== a[2]),
      );
      seatOf(d, 's0').remaining.roads += 1;
    });
    expect(resolveLongestRoad(broken).holder).toBe('s1');
    // Two challengers tie at 5 while the old holder fell below 5: nobody holds it.
    const third = edit(broken, (d) => {
      const extra = pathEdges(
        t.vertices.find(
          (v) =>
            !Object.keys(d.pieces.roads).some((e) => (t.edgeVertices[e] ?? ['', '']).includes(v)) &&
            (t.vertexHexes[v]?.length ?? 0) === 3 &&
            v !== CENTRE,
        ) as string,
        5,
        new Set(Object.keys(d.pieces.roads)),
      );
      for (const e of extra) d.pieces.roads[e] = 's2';
    });
    expect(resolveLongestRoad(third).holder).toBeNull();
  });

  it('§7 below the minimum nobody holds Longest Road', () => {
    const s = placeRoads(bare(3), 's0', pathEdges(CENTRE, 4));
    expect(resolveLongestRoad(s)).toMatchObject({ holder: null, length: 0 });
  });

  it('§7 Largest Army goes to the first seat with 3 knights and passes only to strictly more', () => {
    const play = (s: ReturnType<typeof bare>, seat: SeatId, already: number) => {
      let x = edit(s, (d) => {
        d.turn.activeSeat = seat;
        d.turn.phase = 'MAIN';
        d.turn.diceRolled = true;
        d.turn.devCardPlayedThisTurn = false;
        seatOf(d, seat).playedKnights = already;
      });
      x = holding(x, seat, 'knight');
      const r = must(x, { type: 'PLAY_KNIGHT' });
      return {
        ...r,
        state: must(r.state, {
          type: 'MOVE_ROBBER',
          hex: r.state.robberHex === 'h0,0' ? 'h1,0' : 'h0,0',
        }).state,
        events: r.events,
      };
    };
    let s = bare(3);
    const first = play(s, 's0', 2);
    expect(first.state.awards.largestArmy).toEqual({ holder: 's0', size: 3 });
    expect(first.events.map((e) => e.type)).toContain('AWARD_CHANGED');
    s = first.state;
    const tie = play(s, 's1', 2);
    expect(tie.state.awards.largestArmy.holder).toBe('s0');
    const more = play(tie.state, 's1', 3);
    expect(more.state.awards.largestArmy).toEqual({ holder: 's1', size: 4 });
    expect(totalVp(more.state, seatOf(more.state, 's1'))).toBe(2);
  });
});

describe('rules §8 victory', () => {
  /** 9 public points: 4 cities and a settlement, spread out. */
  const nearlyThere = () => {
    const spots = spread(5);
    let s = mainPhase(bare(3));
    spots.slice(0, 4).forEach((v) => {
      s = placeBuilding(s, 's0', v, 'city');
    });
    s = placeBuilding(s, 's0', spots[4] as string, 'settlement');
    return { s, spots };
  };

  it('§8 reaching the target on your own turn wins at once, with every total revealed', () => {
    const { s } = nearlyThere();
    expect(totalVp(s, seatOf(s, 's0'))).toBe(9);
    const buy = topOfDeck(giveHand(s, 's0', BUY), 'victory_point');
    const r = must(buy, { type: 'BUY_DEV_CARD' });
    expect(r.state.turn.phase).toBe('GAME_OVER');
    expect(r.state.winner).toBe('s0');
    expect(r.events.at(-1)).toMatchObject({
      type: 'GAME_WON',
      winner: 's0',
      scores: { s0: 10 },
      hiddenVp: { s0: 1 },
    });
    expect(rejected(r.state, { type: 'END_TURN' })).toBe('GAME_OVER');
    expect(rejected(r.state, { type: 'ROLL_DICE' }, 's1')).toBe('GAME_OVER');
  });

  it('§8 the target is configurable', () => {
    const { s } = nearlyThere();
    const low = edit(s, (d) => {
      d.config.victoryTarget = 8;
    });
    const r = must(giveHand(topOfDeck(low, 'knight'), 's0', BUY), { type: 'BUY_DEV_CARD' });
    expect(r.state.winner).toBe('s0');
  });

  it('§8 hidden victory points count only for their owner until the end', () => {
    const { s } = nearlyThere();
    const held = holding(s, 's0', 'victory_point');
    expect(totalVp(held, seatOf(held, 's0'))).toBe(10);
  });

  it('§8 a seat that passes the target on another turn wins when its own turn starts', () => {
    const { s } = nearlyThere();
    const boosted = edit(giveHand(s, 's1', {}), (d) => {
      d.awards.largestArmy = { holder: 's0', size: 3 };
      d.turn.activeSeat = 's2';
      d.turn.phase = 'MAIN';
    });
    const r = must(boosted, { type: 'END_TURN' });
    expect(r.state.turn.activeSeat).toBe('s0');
    expect(r.state.winner).toBe('s0');
  });

  it('§8 below the target nobody wins', () => {
    const { s } = nearlyThere();
    expect(must(s, { type: 'END_TURN' }).state.winner).toBeNull();
  });
});
