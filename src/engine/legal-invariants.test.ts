import { describe, expect, it } from 'vitest';
import { topology } from './board/topology';
import { hashValue } from './hash';
import { checkInvariants } from './invariants';
import { getLegalActions } from './legal';
import { projectFor } from './project';
import { seatOf } from './seats';
import {
  CENTRE,
  bare,
  edit,
  giveHand,
  mainPhase,
  must,
  newGame,
  placeBuilding,
  playing,
} from './testing/kit';

describe('checkInvariants catches corruption', () => {
  const healthy = playing(3);
  it('is clean on a healthy game', () => {
    expect(checkInvariants(healthy)).toEqual([]);
  });
  it('I-1 a missing card', () => {
    const s = edit(healthy, (d) => {
      d.bank.brick -= 1;
    });
    expect(checkInvariants(s).join()).toContain('I-1');
  });
  it('I-2 a missing development card', () => {
    const s = edit(healthy, (d) => {
      d.devDeck.pop();
    });
    expect(checkInvariants(s).join()).toContain('I-2');
  });
  it('I-3 a negative count', () => {
    const s = edit(healthy, (d) => {
      seatOf(d, 's0').hand.ore = -1;
      d.bank.ore += 1;
    });
    expect(checkInvariants(s).join()).toContain('I-3');
  });
  it('I-4 piece counters out of step with the board', () => {
    const s = edit(healthy, (d) => {
      seatOf(d, 's0').remaining.roads += 1;
    });
    expect(checkInvariants(s).join()).toContain('I-4');
  });
  it('I-5 two settlements next to each other', () => {
    const next = topology().vertexNeighbours[CENTRE]?.[0] as string;
    expect(checkInvariants(placeBuilding(bare(3), 's0', CENTRE))).toEqual([]);
    const s = placeBuilding(placeBuilding(bare(3), 's0', CENTRE), 's1', next);
    expect(checkInvariants(s).join()).toContain('I-5');
  });
  it('I-7 a robber off the board', () => {
    const s = edit(healthy, (d) => {
      d.robberHex = 'h9,9';
    });
    expect(checkInvariants(s).join()).toContain('I-7');
  });
  it('I-9 an award holder that does not match the roads', () => {
    const s = edit(healthy, (d) => {
      d.awards.longestRoad = { holder: 's1', length: 9 };
    });
    expect(checkInvariants(s).join()).toContain('I-9');
    const army = edit(healthy, (d) => {
      seatOf(d, 's2').playedKnights = 4;
    });
    expect(checkInvariants(army).join()).toContain('I-9');
  });
});

describe('getLegalActions (one rule path with applyAction)', () => {
  it('lists the setup placements first, then only the road next to the new settlement', () => {
    const s = newGame(3);
    const legal = getLegalActions(s, 's0');
    expect(legal.actions).toEqual(['SETUP_PLACE_SETTLEMENT']);
    expect(legal.settlementVertices).toHaveLength(54);
    expect(getLegalActions(s, 's1').actions).toEqual([]);
    const placed = must(s, {
      type: 'SETUP_PLACE_SETTLEMENT',
      vertex: legal.settlementVertices[0] as string,
    }).state;
    const next = getLegalActions(placed, 's0');
    expect(next.actions).toEqual(['SETUP_PLACE_ROAD']);
    expect(next.roadEdges.length).toBeGreaterThanOrEqual(2);
    expect(next.roadEdges.length).toBeLessThanOrEqual(3);
  });

  it('offers exactly what the phase and the hand allow', () => {
    const s = playing(3);
    expect(getLegalActions(s, 's0').actions).toEqual(['ROLL_DICE']);
    const main = giveHand(mainPhase(s), 's0', { brick: 4, ore: 1, wool: 1, grain: 1 });
    const legal = getLegalActions(main, 's0');
    expect(legal.actions).toContain('BUY_DEV_CARD');
    expect(legal.actions).toContain('BANK_TRADE');
    expect(legal.actions).toContain('END_TURN');
    expect(legal.actions).not.toContain('ROLL_DICE');
    expect(legal.bankRates.brick).toBe(4);
    for (const a of legal.actions) expect(typeof a).toBe('string');
    expect(getLegalActions(main, 's1').actions).toEqual([]);
  });

  it('lists building actions only when a legal spot and the cards exist', () => {
    const s = giveHand(mainPhase(playing(4)), 's0', {
      brick: 2,
      lumber: 2,
      wool: 2,
      grain: 2,
      ore: 3,
    });
    const legal = getLegalActions(s, 's0');
    expect(legal.roadEdges.length).toBeGreaterThan(0);
    expect(legal.actions).toContain('BUILD_ROAD');
    // Right after setup every road end is next to a settlement, so no settlement spot yet.
    expect(legal.settlementVertices).toEqual([]);
    expect(legal.actions).not.toContain('BUILD_SETTLEMENT');
    expect(legal.actions).toContain('BUILD_CITY');
  });

  it('is empty for everyone after the game ends and for unknown seats', () => {
    const over = edit(playing(3), (d) => {
      d.turn.phase = 'GAME_OVER';
    });
    expect(getLegalActions(over, 's0').actions).toEqual([]);
    expect(getLegalActions(playing(2), 's3').actions).toEqual([]);
  });
});

describe('hashing and views', () => {
  it('hashes equal states equally regardless of key order, and different states differently', () => {
    expect(hashValue({ a: 1, b: [1, 2] })).toBe(hashValue({ b: [1, 2], a: 1 }));
    expect(hashValue({ a: 1 })).not.toBe(hashValue({ a: 2 }));
    expect(hashValue({ a: undefined, b: 1 })).toBe(hashValue({ b: 1 }));
  });

  it("a view carries the viewer's own hand and nobody else's", () => {
    const s = giveHand(giveHand(playing(3), 's0', { ore: 2 }), 's1', { wool: 3 });
    const mine = projectFor(s, 's0');
    expect(mine.me?.hand.ore).toBe(2);
    expect(mine.seats.s1?.handCount).toBe(3);
    expect(mine.seats.s0?.handCount).toBe(2);
    expect(projectFor(s, 'public').me).toBeUndefined();
    expect(mine.devDeckCount).toBe(25);
    expect(mine.revealed).toBeUndefined();
  });
});
