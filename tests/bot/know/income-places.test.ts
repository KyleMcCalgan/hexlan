import { describe, expect, it } from 'vitest';
import { incomeOf, ratesOf, withBuilding } from '../../../src/bot/know/income';
import { placeContext, placeWorth, scarcity } from '../../../src/bot/know/places';
import { unseenCards } from '../../../src/bot/know/unseen';
import { c, position, ring, seen, type Setup } from './kit';

// The corner c[1] touches these three tiles: ways to roll 5, 5 and 3.
const tiles: Setup['tiles'] = {
  'h0,0': ['fields', 6],
  'h1,-1': ['mountains', 8],
  'h1,0': ['forest', 4],
};

describe('income', () => {
  it('counts cards per number, twice for a city, and can ignore the robber', () => {
    const view = seen(position({ tiles, cities: { s0: [c[1]] }, robber: 'h0,0' }));
    const free = incomeOf(view, 's0', { robber: 'ignored' });
    expect(free.perRoll.grain).toBeCloseTo(10 / 36);
    expect(free.perRoll.lumber).toBeCloseTo(6 / 36);
    expect(free.byRoll[(6 - 2) * 5 + 3]).toBe(2);
    const robbed = incomeOf(view, 's0', { robber: 'counts' });
    expect(robbed.perRoll.grain).toBe(0);
    expect(robbed.perRoll.ore).toBeCloseTo(10 / 36);
  });

  it('adds a supposed building without changing the old income', () => {
    const view = seen(position({ tiles }));
    const none = incomeOf(view, 's0', { robber: 'counts' });
    const more = withBuilding(none, view, c[1]);
    expect(more.perRoll.ore).toBeCloseTo(5 / 36);
    expect(none.perRoll.ore).toBe(0);
  });

  it.each([1, 2, 3, 4])('knows a harbour that trades %i for one', (rate) => {
    const view = seen(
      position({
        tiles,
        houses: { s0: [c[0]] },
        harbours: [{ edge: ring[0], kind: 'ore' }],
        change: (s) => {
          s.config = { ...s.config, portRates: { generic: 4, specific: rate } };
        },
      }),
    );
    expect(ratesOf(view, 's0')).toEqual({ brick: 4, lumber: 4, wool: 4, grain: 4, ore: rate });
  });
});

describe('the worth of a place', () => {
  it('weighs rare resources and missing ones', () => {
    const view = seen(position({ tiles }));
    // Ways: grain 5, ore 5, lumber 3; the mean over five resources is 2.6, brick and wool cannot be had.
    const rare = scarcity(view);
    expect(rare.grain).toBeCloseTo(0.52);
    expect(rare.lumber).toBeCloseTo(2.6 / 3);
    expect(rare.brick).toBe(2.5);
    const worth = placeWorth(view, 's0', c[1], placeContext(view, 's0'));
    // Each tile: ways x scarcity = 2.6, times 1.5 for a resource the seat has none of.
    expect(worth.cards).toBeCloseTo(11.7);
    expect(worth.variety).toBe(3);
    expect(worth.numbers).toBe(3);
    expect(worth.harbour).toBe(0);
  });

  it('values a generic harbour by what it saves, a specific one by the income in it', () => {
    const worthWith = (kind: 'generic' | 'ore' | 'wool') => {
      const view = seen(position({ tiles, harbours: [{ edge: ring[0], kind }] }));
      return placeWorth(view, 's0', c[1], placeContext(view, 's0')).harbour;
    };
    expect(worthWith('generic')).toBeCloseTo(13 * (1 / 3 - 1 / 4));
    expect(worthWith('ore')).toBeCloseTo(5 * (1 / 2 - 1 / 4));
    expect(worthWith('wool')).toBe(0);
  });
});

describe('unseen cards', () => {
  it('leaves out what was played and what is in the own hand', () => {
    const view = seen(
      position({ cards: { s0: ['victory_point'], s1: ['monopoly'] }, knights: { s1: 2 } }),
    );
    const unseen = unseenCards(view);
    // 25 cards: 14 knights, 5 points and 2 of each other kind.
    expect(unseen.counts).toMatchObject({ knight: 12, victory_point: 4, monopoly: 2 });
    expect(unseen.total).toBe(22);
    expect(unseen.chance.knight).toBeCloseTo(12 / 22);
  });
});
