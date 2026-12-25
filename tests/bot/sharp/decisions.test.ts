// One position for each row of the "Every decision" table, with a tempting wrong move in it.
import { describe, expect, it } from 'vitest';
import { c, position, ring, type Setup } from '../know/kit';
import { choose, edgeBetween, setup, t } from './kit';

/** Three corners whose tiles do not touch each other's. */
const A = 'v0,0N';
const B = 'v-2,2N';
const C = 'v1,1N';
const tilesOf = (v: string) => t.vertexHexes[v] ?? [];
const at = (v: string, ...list: NonNullable<Setup['tiles']>[string][]) =>
  Object.fromEntries(tilesOf(v).map((h, i) => [h, list[i] as NonNullable<Setup['tiles']>[string]]));

describe('sharp: every decision', () => {
  it('row "first two houses": completes all five resources, not more of the same', () => {
    const state = position({
      tiles: {
        ...at(A, ['hills', 6], ['forest', 8], ['hills', 5]),
        ...at(B, ['forest', 6], ['hills', 8], ['forest', 5]),
        ...at(C, ['pasture', 4], ['fields', 9], ['mountains', 10]),
      },
      houses: { s0: [A] },
      change: (s) => {
        setup(s, 'settlement', null);
      },
    });
    const action = choose(state);
    expect(action.type).toBe('SETUP_PLACE_SETTLEMENT');
    if (action.type !== 'SETUP_PLACE_SETTLEMENT') return;
    // All three of the other resources, not the many pips at B.
    expect(tilesOf(action.vertex).sort()).toEqual(tilesOf(C).sort());
  });

  it('row "first two roads": towards the place it wants', () => {
    const [left = '', right = ''] = t.vertexNeighbours[c[0]] ?? [];
    const beyond = (t.vertexNeighbours[right] ?? []).find((v) => v !== c[0]) ?? '';
    const rich = Object.fromEntries(
      (t.vertexHexes[beyond] ?? [])
        .filter((h) => !tilesOf(c[0]).includes(h))
        .map((h) => [h, ['mountains', 6] as [`mountains`, number]]),
    );
    const state = position({
      tiles: rich,
      houses: { s0: [c[0]] },
      change: (s) => {
        setup(s, 'road', c[0]);
      },
    });
    expect(left).not.toBe(right);
    expect(choose(state)).toEqual({ type: 'SETUP_PLACE_ROAD', edge: edgeBetween(c[0], right) });
  });

  const robbed: Setup = {
    tiles: { 'h0,0': ['mountains', 6], 'h-2,2': ['fields', 8] },
    houses: { s0: [c[0]], s1: ['v-2,2N'] },
    cards: { s0: ['knight'] },
    change: (s) => {
      s.turn.phase = 'PRE_ROLL';
    },
  };

  it('row "knight before the roll": played when it frees its own tile and hits the other', () => {
    expect(choose(position({ ...robbed, robber: 'h0,0' }))).toEqual({ type: 'PLAY_KNIGHT' });
  });

  it('row "knight before the roll": kept when the robber already stands well', () => {
    expect(choose(position({ ...robbed, robber: 'h-2,2' }))).toEqual({ type: 'ROLL_DICE' });
  });

  it('row "what to build": keeps the cards for the city, not a card bought with them', () => {
    const state = position({
      tiles: { 'h0,0': ['mountains', 6], 'h1,-1': ['fields', 8], 'h0,-1': ['fields', 5] },
      houses: { s0: [c[0]] },
      left: { s0: { roads: 0 } },
      hand: { s0: { ore: 3, grain: 1, wool: 1 } },
    });
    expect(choose(state).type).toBe('END_TURN');
  });

  it('row "trading with the bank": trades for the card that finishes the city', () => {
    const state = position({
      tiles: { 'h0,0': ['mountains', 6] },
      houses: { s0: [c[0]] },
      hand: { s0: { ore: 3, grain: 1, wool: 4 } },
      deck: [],
    });
    expect(choose(state)).toEqual({
      type: 'BANK_TRADE',
      give: 'wool',
      giveCount: 4,
      take: 'grain',
    });
  });

  it('row "roads": takes Longest Road with the road that extends it', () => {
    const state = position({
      tiles: { 'h0,0': ['hills', 6] },
      houses: { s0: [c[0]] },
      roads: { s0: ring.slice(0, 4) },
      hand: { s0: { brick: 1, lumber: 1 } },
      deck: [],
    });
    const action = choose(state);
    expect(action.type).toBe('BUILD_ROAD');
    const after = position({
      roads: { s0: [...ring.slice(0, 4), (action as { edge: string }).edge] },
    });
    expect(after.seats.s0?.longestRoadLength).toBe(5);
  });

  it('row "development cards": buys one when that is the way left to points', () => {
    const state = position({
      tiles: { 'h0,0': ['mountains', 6] },
      cities: { s0: [c[0]] },
      left: { s0: { roads: 0, settlements: 0, cities: 0 } },
      hand: { s0: { ore: 1, wool: 1, grain: 1 } },
    });
    expect(choose(state)).toEqual({ type: 'BUY_DEV_CARD' });
  });

  it('row "development cards": plays the knight that takes Largest Army', () => {
    const state = position({
      tiles: { 'h0,0': ['mountains', 6], 'h-2,2': ['fields', 8] },
      houses: { s0: [c[0]], s1: ['v-2,2N'] },
      knights: { s0: 2 },
      cards: { s0: ['knight'] },
      deck: [],
    });
    expect(choose(state)).toEqual({ type: 'PLAY_KNIGHT' });
  });

  it('row "Year of Plenty, Road Building": takes exactly what finishes the city', () => {
    const state = position({
      tiles: { 'h0,0': ['mountains', 6] },
      houses: { s0: [c[0]] },
      hand: { s0: { ore: 2, grain: 1 } },
      cards: { s0: ['year_of_plenty'] },
      deck: [],
    });
    const action = choose(state);
    expect(action.type).toBe('PLAY_YEAR_OF_PLENTY');
    expect([...(action as { take: string[] }).take].sort()).toEqual(['grain', 'ore']);
  });

  it('row "the card that takes all of one resource": takes what its count says is there', () => {
    const state = position({
      tiles: { 'h0,0': ['mountains', 6], 'h-2,2': ['fields', 8] },
      houses: { s0: [c[0]], s1: ['v-2,2N'] },
      hand: { s0: { grain: 2 }, s1: { ore: 5 } },
      cards: { s0: ['monopoly'] },
      deck: [],
    });
    // Its own income says grain: only the count knows the five cards are ore.
    const seenBefore = [
      { type: 'RESOURCES_PRODUCED' as const, version: 1, gains: { s1: { ore: 5 } } },
    ];
    expect(choose(state, seenBefore)).toEqual({ type: 'PLAY_MONOPOLY', resource: 'ore' });
  });

  it('row "robber": the other player\'s best tile, never an own one', () => {
    const state = position({
      // 'h0,0' is the best number but the seat builds there too.
      tiles: { 'h0,0': ['mountains', 6], 'h-2,2': ['fields', 9], 'h2,0': ['fields', 2] },
      houses: { s0: [c[0]] },
      cities: { s1: [c[3], 'v-2,2N'] },
      hand: { s1: { grain: 2 } },
      change: (s) => {
        s.pieces.buildings['v2,0N'] = { seat: 's1', kind: 'settlement' };
        s.turn.phase = 'ROBBER_MOVE';
      },
    });
    expect(choose(state)).toEqual({ type: 'MOVE_ROBBER', hex: 'h-2,2' });
  });

  it('row "discarding": keeps the cards of the city', () => {
    const state = position({
      tiles: { 'h0,0': ['mountains', 6] },
      houses: { s0: [c[0]] },
      hand: { s0: { ore: 3, grain: 2, wool: 3, brick: 2 } },
      deck: [],
      change: (s) => {
        s.turn.phase = 'DISCARD';
        s.turn.discardsOwed = { s0: 5 };
      },
    });
    expect(choose(state)).toEqual({ type: 'DISCARD', cards: { wool: 3, brick: 2 } });
  });

  it('row "more than 9 cards in hand": trades them down before ending the turn', () => {
    const state = position({
      tiles: { 'h0,0': ['pasture', 6] },
      houses: { s0: [c[0]] },
      left: { s0: { cities: 0, roads: 0 } },
      hand: { s0: { wool: 12 } },
      deck: [],
    });
    expect(choose(state)).toMatchObject({ type: 'BANK_TRADE', give: 'wool' });
  });

  it('row "the player is close to winning": takes Longest Road away rather than grow', () => {
    const theirs = ['e-2,1NE', 'e-2,2NE', 'e-2,2E'];
    const state = position({
      tiles: { 'h0,0': ['hills', 6], 'h0,1': ['mountains', 8] },
      houses: { s0: [c[0], c[3]] },
      cities: { s1: ['v-2,2N', 'v2,0N', 'v0,2N', 'v-2,1S', 'v2,-2S'] },
      roads: { s0: ring.slice(0, 3), s1: theirs },
      hand: { s0: { brick: 2, lumber: 2 } },
      deck: [],
      change: (s) => {
        const other = s.seats.s1;
        if (other !== undefined) other.longestRoadLength = 5;
        s.awards.longestRoad = { holder: 's1', length: 5 };
        s.turn.freeRoadsLeft = 0;
      },
    });
    expect(choose(state).type).toBe('BUILD_ROAD');
  });

  it('takes the win now, and not the bigger income', () => {
    const state = position({
      tiles: { 'h0,0': ['mountains', 6], 'h-1,0': ['fields', 8] },
      cities: { s0: [c[0], c[2], c[4], 'v-2,2N'] },
      houses: { s0: ['v2,0N', 'v0,2N', 'v2,-2S', 'v-2,1S', 'v1,1N'] },
      left: { s0: { cities: 0, settlements: 0 } },
      hand: { s0: { ore: 1, wool: 1, grain: 1, brick: 1, lumber: 1 } },
      cards: { s0: ['victory_point'] },
      roads: { s0: ring.slice(0, 4) },
      deck: ['knight'],
    });
    expect(choose(state).type).toBe('BUILD_ROAD');
  });

  it('row "last points": with every house and city built it looks to cards', () => {
    const state = position({
      tiles: { 'h0,0': ['mountains', 6] },
      cities: { s0: [c[0], c[2], c[4], 'v-2,2N'] },
      houses: { s0: ['v2,0N', 'v0,2N', 'v2,-2S', 'v-2,1S', 'v1,1N'] },
      left: { s0: { cities: 0, settlements: 0, roads: 0 } },
      hand: { s0: { ore: 1, wool: 1, grain: 1 } },
    });
    expect(choose(state)).toEqual({ type: 'BUY_DEV_CARD' });
  });
});
