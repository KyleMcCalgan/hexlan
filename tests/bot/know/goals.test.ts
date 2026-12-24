import { describe, expect, it } from 'vitest';
import { goalsOf, type GoalKind } from '../../../src/bot/know/goals';
import { waysToWin } from '../../../src/bot/know/points';
import { reachOf } from '../../../src/bot/know/reach';
import { turnPlans } from '../../../src/bot/know/plans';
import { tradesFor } from '../../../src/bot/know/spend';
import { longestRoadPlan, largestArmyPlan } from '../../../src/bot/know/awards';
import { COSTS, emptyHand } from '../../../src/engine';
import type { Setup } from './kit';
import { c, position, ring, seen } from './kit';

const hand = (part: Partial<ReturnType<typeof emptyHand>>) => ({ ...emptyHand(), ...part });
const kinds = (setup: Setup, kind: GoalKind) =>
  goalsOf(seen(position(setup)), 's0').filter((g) => g.kind === kind);

describe('reach', () => {
  const base: Setup = { houses: { s0: [c[0]] }, roads: { s0: [ring[0]] } };

  it('finds the fewest roads to each free corner, in building order', () => {
    const reach = reachOf(seen(position(base)), 's0');
    expect(reach.get(c[2])).toEqual({ roads: 1, path: [ring[1]] });
    expect(reach.get(c[3])).toEqual({ roads: 2, path: [ring[1], ring[2]] });
    expect(reach.has(c[1])).toBe(false); // next to the own house
  });

  it('does not pass another building', () => {
    const reach = reachOf(seen(position({ ...base, houses: { s0: [c[0]], s1: [c[2]] } })), 's0');
    expect(reach.has(c[2])).toBe(false);
    expect(reach.has(c[3])).toBe(false); // next to it
    expect(reach.get(c[4])).toEqual({ roads: 2, path: [ring[5], ring[4]] });
  });

  it('looks past supposed roads and houses', () => {
    const view = seen(position(base));
    const more = reachOf(view, 's0', { roads: { [ring[1]]: 's0' } });
    expect(more.get(c[2])).toEqual({ roads: 0, path: [] });
    expect(reachOf(view, 's0', { houses: { [c[2]]: 's1' } }).has(c[3])).toBe(false);
  });

  it('stops where the roads run out', () => {
    const reach = reachOf(seen(position({ ...base, left: { s0: { roads: 0 } } })), 's0');
    expect(reach.size).toBe(0);
  });

  it('leaves out other islands', () => {
    const view = seen(position({ ...base, land: ['h0,0', 'h3,0'] }));
    const places = [...reachOf(view, 's0').keys()];
    expect(places.sort()).toEqual([c[2], c[3], c[4]].sort());
  });
});

describe('longest road', () => {
  const plan = (setup: Setup) => longestRoadPlan(seen(position(setup)), 's0');
  const two = [ring[0], ring[1], ring[3], ring[4]];

  it('extends an end', () => {
    const roads = [ring[0], ring[1], ring[2], ring[3]];
    expect(plan({ houses: { s0: [c[0]] }, roads: { s0: roads } })?.roads).toHaveLength(1);
  });

  it('joins two parts with one road', () => {
    expect(plan({ houses: { s0: [c[0], c[4]] }, roads: { s0: two } })?.roads).toEqual([ring[2]]);
  });

  it('goes round when another building is in between', () => {
    // At c[1] the parts cannot meet through ring[0] and ring[1]: one road is no longer enough.
    const found = plan({ houses: { s0: [c[0], c[4]], s1: [c[1]] }, roads: { s0: two } });
    expect(found?.roads).toHaveLength(2);
  });

  it('closes a ring to take the award from a holder', () => {
    const outer = ['e1,-1E', 'e1,-1SE', 'e1,0E', 'e1,0SE', 'e0,1E'];
    const found = plan({
      houses: { s0: [c[0]] },
      roads: { s0: ring.slice(0, 5), s1: outer },
      change: (s) => {
        s.awards.longestRoad = { holder: 's1', length: 5 };
        for (const seat of Object.values(s.seats)) if (seat.id === 's1') seat.longestRoadLength = 5;
      },
    });
    // Six roads in a ring, or a sixth at the free end: one road either way.
    expect(found?.roads).toHaveLength(1);
    expect(found?.hold).toBe(false);
  });

  it('asks nothing of a holder with seven roads and nobody near', () => {
    const roads = [...ring, 'e1,-1SE'];
    const setup: Setup = {
      houses: { s0: [c[0]] },
      roads: { s0: roads },
      change: (s) => {
        s.awards.longestRoad = { holder: 's0', length: 7 };
      },
    };
    expect(position(setup).seats.s0?.longestRoadLength).toBe(7);
    expect(plan(setup)).toBeNull();
  });
});

describe('largest army', () => {
  const plan = (setup: Setup) => largestArmyPlan(seen(position(setup)), 's0');

  it('counts the knights in hand', () => {
    expect(plan({ cards: { s0: ['knight', 'knight', 'knight'] } })).toMatchObject({
      knights: 3,
      cards: 0,
    });
  });

  it('counts the cards to buy from what is unseen', () => {
    // Two played, one more needed: 12 knights among 23 unseen cards.
    expect(plan({ knights: { s0: 2 } })?.cards).toBeCloseTo(23 / 12);
  });

  it('is out of reach with an empty deck', () => {
    expect(plan({ deck: [] })).toBeNull();
  });
});

describe('goals and pieces', () => {
  const home: Setup = { houses: { s0: [c[0]] }, roads: { s0: [ring[0]] } };

  it('offers a house with its roads and their cost', () => {
    const goal = kinds(home, 'settlement').find((g) => g.at === c[3]);
    expect(goal?.roads).toEqual([ring[1], ring[2]]);
    expect(goal?.cost).toEqual(hand({ brick: 3, lumber: 3, wool: 1, grain: 1 }));
  });

  it('offers no house without a house piece, no city without a city piece', () => {
    expect(kinds({ ...home, left: { s0: { settlements: 0 } } }, 'settlement')).toEqual([]);
    expect(kinds({ ...home, left: { s0: { cities: 0, roads: 0 } } }, 'city')).toEqual([]);
  });

  it('offers no card from an empty deck', () => {
    expect(kinds({ ...home, deck: [] }, 'devCard')).toEqual([]);
  });
});

describe('trades', () => {
  const full = hand({ brick: 19, lumber: 19, wool: 19, grain: 19, ore: 19 });

  it.each([1, 2, 3, 4])('pays with a rate of %i', (rate) => {
    const rates = { brick: 4, lumber: 4, wool: rate, grain: 4, ore: 4 };
    const trades = tradesFor(hand({ wool: rate * 2 }), COSTS.road, rates, full);
    expect(trades).toEqual([
      { type: 'BANK_TRADE', give: 'wool', giveCount: rate, take: 'brick' },
      { type: 'BANK_TRADE', give: 'wool', giveCount: rate, take: 'lumber' },
    ]);
    expect(tradesFor(hand({ wool: rate * 2 - 1 }), COSTS.road, rates, full)).toBeNull();
  });

  it('gives the cheapest and never what the cost needs', () => {
    const rates = { brick: 4, lumber: 4, wool: 4, grain: 2, ore: 1 };
    const trades = tradesFor(hand({ brick: 1, wool: 4, ore: 1 }), COSTS.road, rates, full);
    expect(trades).toEqual([{ type: 'BANK_TRADE', give: 'ore', giveCount: 1, take: 'lumber' }]);
  });

  it('respects the bank', () => {
    const rates = { brick: 4, lumber: 4, wool: 4, grain: 4, ore: 4 };
    const rich = hand({ wool: 12 });
    expect(tradesFor(rich, COSTS.road, rates, emptyHand())).toBeNull();
    expect(tradesFor(rich, COSTS.road, rates, hand({ brick: 1 }))).toBeNull();
    expect(tradesFor(rich, { brick: 1 }, rates, hand({ brick: 1 }))).toHaveLength(1);
    expect(tradesFor(rich, { brick: 2 }, rates, hand({ brick: 1 }))).toBeNull();
  });
});

describe('plans for one turn', () => {
  const plans = (setup: Setup, held: ReturnType<typeof emptyHand>) => {
    const view = seen(position({ ...setup, hand: { s0: held } }));
    return turnPlans(view, 's0', held, goalsOf(view, 's0'));
  };

  it('builds a city first to get a house piece back', () => {
    const setup: Setup = {
      houses: { s0: [c[0]] },
      roads: { s0: [ring[0], ring[1]] },
      left: { s0: { settlements: 0 } },
    };
    const held = hand({ ore: 3, grain: 3, brick: 1, lumber: 1, wool: 1 });
    const both = plans(setup, held).find((p) => p.goals.length === 2);
    expect(both?.actions.map((a) => a.type)).toEqual(['BUILD_CITY', 'BUILD_SETTLEMENT']);
    expect(both?.left).toEqual(emptyHand());
  });

  it('builds the harbour house first and trades at its rate', () => {
    const setup: Setup = {
      houses: { s0: [c[0]] },
      roads: { s0: [ring[0], ring[1]] },
      harbours: [{ edge: ring[1], kind: 'wool' }],
    };
    // A house at c[2], then a card: ore and grain come from 4 wool at 2 for 1.
    const held = hand({ brick: 1, lumber: 1, wool: 6, grain: 1 });
    const found = plans(setup, held).find(
      (p) => p.goals.length === 2 && p.actions.some((a) => a.type === 'BUY_DEV_CARD'),
    );
    expect(found?.actions.map((a) => a.type)).toEqual([
      'BUILD_SETTLEMENT',
      'BANK_TRADE',
      'BANK_TRADE',
      'BUY_DEV_CARD',
    ]);
  });
});

describe('ways to win', () => {
  it('knows that pieces give 13 of 15 and counts hidden points', () => {
    const view = seen(position({ houses: { s0: [c[0]] }, cards: { s0: ['victory_point'] } }));
    const ways = waysToWin(view, 's0');
    expect(ways.beyondPieces).toBe(2);
    expect(ways.points).toBe(2);
    expect(ways.missing).toBe(13);
    expect(ways.cards).toBe(4);
    expect(ways.largestArmy).toBe(2);
    // Every house piece and every city piece still fits: 1 house + 8 + 4 is the most pieces give.
    expect([ways.houses, ways.cities]).toEqual([8, 4]);
    expect(waysToWin(view, 's1').points).toBe(0);
  });

  it('counts no house when no road can be built to a place', () => {
    const view = seen(position({ cities: { s0: [c[0]] }, left: { s0: { cities: 0, roads: 0 } } }));
    expect(waysToWin(view, 's0')).toMatchObject({ houses: 0, cities: 0 });
  });
});
