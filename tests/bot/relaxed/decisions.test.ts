// One position for each row of the "Every decision" table, relaxed column, with a tempting other move in it.
import { describe, expect, it } from 'vitest';
import { positionOf, spotValue } from '../../../src/bot/position';
import { reachOf } from '../../../src/bot/know/reach';
import { legalSettlementVertices, type Terrain } from '../../../src/engine';
import { c, position, ring, seen, type Setup } from '../know/kit';
import { edgeBetween, setup, t } from '../sharp/kit';
import { choose } from './kit';

const tilesOf = (v: string) => t.vertexHexes[v] ?? [];
const SEEDS = Array.from({ length: 40 }, (_, i) => `seed-${i}`);

describe('relaxed: every decision', () => {
  it('row "first two houses": one of the best few places, not always the best', () => {
    const land: Terrain[] = ['hills', 'forest', 'pasture', 'fields', 'mountains'];
    const numbers = [2, 3, 4, 5, 6, 8, 9, 10, 11, 12];
    const state = position({
      tiles: Object.fromEntries(
        t.hexes.map((h, i) => [h, [land[i % 5] as Terrain, numbers[(i * 3) % 10] as number]]),
      ),
      change: (s) => {
        setup(s, 'settlement', null);
      },
    });
    const p = positionOf(seen(state), 's0', seen(state).me?.hand as never, () => 0);
    const values = legalSettlementVertices(p.facts, 's0', true)
      .map((v) => spotValue(p, v))
      .sort((a, b) => b - a);
    const picked = SEEDS.map((seed) => {
      const action = choose(state, seed);
      return action.type === 'SETUP_PLACE_SETTLEMENT' ? action.vertex : '';
    });
    for (const v of picked) expect(spotValue(p, v)).toBeGreaterThanOrEqual(values[2] ?? 0);
    expect(new Set(picked).size).toBeGreaterThan(1);
  });

  it('row "first two roads": towards open land', () => {
    const [left = '', right = ''] = t.vertexNeighbours[c[0]] ?? [];
    const beyond = (t.vertexNeighbours[right] ?? []).find((v) => v !== c[0]) ?? '';
    const rich = Object.fromEntries(
      tilesOf(beyond)
        .filter((h) => !tilesOf(c[0]).includes(h))
        .map((h) => [h, ['mountains', 6] as [Terrain, number]]),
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
    cards: { s0: ['knight', 'knight'] },
    change: (s) => {
      s.turn.phase = 'PRE_ROLL';
    },
  };

  it('row "knight before the roll": only when the robber stands on its own tile', () => {
    expect(choose(position({ ...robbed, robber: 'h0,0' }))).toEqual({ type: 'PLAY_KNIGHT' });
    expect(choose(position({ ...robbed, robber: 'h-2,2' }))).toEqual({ type: 'ROLL_DICE' });
  });

  it('row "what to build": the house before the city', () => {
    const state = position({
      tiles: { 'h0,0': ['mountains', 6] },
      houses: { s0: [c[0]] },
      roads: { s0: ring.slice(0, 2) },
      hand: { s0: { brick: 1, lumber: 1, wool: 1, grain: 3, ore: 3 } },
    });
    expect(choose(state).type).toBe('BUILD_SETTLEMENT');
  });

  const short = (wool: number): Setup => ({
    tiles: { 'h0,0': ['mountains', 6] },
    houses: { s0: [c[0]] },
    hand: { s0: { ore: 3, grain: 1, wool } },
    deck: [],
  });

  it('row "trading with the bank": not for the city that one trade would finish', () => {
    expect(choose(position(short(5)))).toEqual({ type: 'END_TURN' });
  });

  it('row "trading with the bank": with far too many of one card, for what is lacked', () => {
    expect(choose(position(short(6)))).toEqual({
      type: 'BANK_TRADE',
      give: 'wool',
      giveCount: 4,
      take: 'grain',
    });
  });

  it('row "roads": to an open place, not to the one the other player is about to reach', () => {
    const houses = { s0: [c[0]], s1: ['v-2,2N'] };
    const bare = seen(position({ houses }));
    const theirs = reachOf(bare, 's1');
    const two = [...reachOf(bare, 's0')].filter(([, way]) => way.roads === 2);
    const contested = two.find(([v]) => (theirs.get(v)?.roads ?? 9) <= 2)?.[0] ?? '';
    const open = two.find(
      ([v]) =>
        (theirs.get(v)?.roads ?? 9) > 2 && !tilesOf(v).some((h) => tilesOf(contested).includes(h)),
    )?.[0];
    expect(contested).not.toBe('');
    expect(open).toBeDefined();
    const tiles = (v: string, token: number) =>
      tilesOf(v)
        .filter((h) => !tilesOf(c[0]).includes(h))
        .map((h) => [h, ['mountains', token] as [Terrain, number]] as const);
    const state = position({
      tiles: Object.fromEntries([...tiles(contested, 6), ...tiles(open ?? '', 5)]),
      houses,
      hand: { s0: { brick: 1, lumber: 1 } },
    });
    const careless = choose(state, 'relaxed-test', { contested: 0 });
    const action = choose(state);
    expect(action.type).toBe('BUILD_ROAD');
    expect(action).not.toEqual(careless);
  });

  it('row "roads": none while a place for a house is waiting', () => {
    const state = position({
      tiles: { 'h0,0': ['hills', 6] },
      houses: { s0: [c[0]] },
      roads: { s0: ring.slice(0, 2) },
      hand: { s0: { brick: 1, lumber: 1 } },
      deck: [],
    });
    expect(choose(state)).toEqual({ type: 'END_TURN' });
  });

  const cardHand = { ore: 1, wool: 1, grain: 1 };

  it('row "development cards": bought when nothing else can be built', () => {
    const state = position({
      tiles: { 'h0,0': ['mountains', 6] },
      houses: { s0: [c[0]] },
      hand: { s0: cardHand },
    });
    expect(choose(state)).toEqual({ type: 'BUY_DEV_CARD' });
  });

  it('row "development cards": the house comes first', () => {
    const state = position({
      tiles: { 'h0,0': ['mountains', 6] },
      houses: { s0: [c[0]] },
      roads: { s0: ring.slice(0, 2) },
      hand: { s0: { ...cardHand, brick: 1, lumber: 1 } },
    });
    expect(choose(state).type).toBe('BUILD_SETTLEMENT');
  });

  it('row "Year of Plenty": takes what pays for the city at once', () => {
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

  it('row "Year of Plenty": kept while two cards pay for nothing', () => {
    const state = position({
      tiles: { 'h0,0': ['mountains', 6] },
      houses: { s0: [c[0]] },
      left: { s0: { roads: 0 } },
      cards: { s0: ['year_of_plenty'] },
      deck: [],
    });
    expect(choose(state)).toEqual({ type: 'END_TURN' });
  });

  it('row "Road Building": played for a place to come, not while one is waiting', () => {
    const base: Setup = {
      tiles: { 'h0,0': ['hills', 6] },
      houses: { s0: [c[0]] },
      cards: { s0: ['road_building'] },
      deck: [],
    };
    expect(choose(position(base))).toEqual({ type: 'PLAY_ROAD_BUILDING' });
    expect(choose(position({ ...base, roads: { s0: ring.slice(0, 2) } }))).toEqual({
      type: 'END_TURN',
    });
  });

  const hoard = (ore: number): Setup => ({
    tiles: { 'h0,0': ['mountains', 6], 'h-2,2': ['hills', 8] },
    houses: { s0: [c[0]], s1: ['v-2,2N'] },
    hand: { s1: { ore } },
    cards: { s0: ['monopoly'] },
    deck: [],
  });

  it('row "the card that takes all of one resource": kept, although the other hand is full enough', () => {
    expect(choose(position(hoard(6)))).toEqual({ type: 'END_TURN' });
  });

  it('row "the card that takes all of one resource": a likely one, and the cards are not counted', () => {
    // The other player holds only ore; their tiles bring brick.
    expect(choose(position(hoard(8)))).toEqual({ type: 'PLAY_MONOPOLY', resource: 'brick' });
  });

  const robbery: Setup = {
    tiles: { 'h0,0': ['mountains', 5], 'h-2,2': ['fields', 8], 'h2,-2': ['forest', 3] },
    // Three points: the friendly robber, which is on when two play, does not protect the other player.
    houses: { s0: [c[0]], s1: ['v2,-2N'] },
    cities: { s1: ['v-2,2N'] },
    hand: { s1: { grain: 2 } },
    change: (s) => {
      s.turn.phase = 'ROBBER_MOVE';
    },
  };

  it('row "robber": the tile that costs little, not the best one and not its own', () => {
    expect(choose(position(robbery))).toEqual({ type: 'MOVE_ROBBER', hex: 'h2,-2' });
  });

  it('row "discarding": keeps a balanced hand', () => {
    const state = position({
      hand: { s0: { ore: 6, wool: 3, grain: 1 } },
      change: (s) => {
        s.turn.phase = 'DISCARD';
        s.turn.discardsOwed = { s0: 5 };
      },
    });
    const action = choose(state);
    expect(action.type).toBe('DISCARD');
    const { cards } = action as { cards: Record<string, number> };
    expect(cards.grain).toBeUndefined();
    expect(6 - (cards.ore ?? 0)).toBeLessThanOrEqual(2);
    expect(3 - (cards.wool ?? 0)).toBeLessThanOrEqual(2);
  });

  it('row "more than 9 cards": ends the turn and accepts the risk', () => {
    const state = position({
      tiles: { 'h0,0': ['mountains', 6] },
      houses: { s0: [c[0]] },
      left: { s0: { roads: 0 } },
      hand: { s0: { ore: 4, grain: 1, wool: 4, brick: 4 } },
      deck: [],
    });
    expect(choose(state)).toEqual({ type: 'END_TURN' });
  });

  it('row "the player is close to winning": plays on as before', () => {
    const close: Setup = {
      ...robbery,
      cities: { s1: ['v-2,2N', 'v1,1N', 'v-1,-1N', 'v2,0N'] },
      knights: { s1: 3 },
    };
    expect(choose(position(close))).toEqual({ type: 'MOVE_ROBBER', hex: 'h2,-2' });
  });

  const late = (houses: number): Setup => ({
    tiles: { 'h0,0': ['mountains', 6] },
    cities: { s0: [c[0], c[2], c[4]] },
    houses: { s0: ['v-2,2N', 'v2,-2N', 'v2,0N', 'v-2,0N', 'v1,1N'].slice(0, houses) },
    left: { s0: { roads: 0 } },
    hand: { s0: { ore: 3, grain: 1, wool: 4 } },
    deck: [],
  });

  it('row "close to winning itself": from 11 points it trades for the last points', () => {
    expect(choose(position(late(5)))).toEqual({
      type: 'BANK_TRADE',
      give: 'wool',
      giveCount: 4,
      take: 'grain',
    });
  });

  it('row "close to winning itself": below that it does not', () => {
    expect(choose(position(late(3)))).toEqual({ type: 'END_TURN' });
  });

  it('row "close to winning itself": the line moves with the target', () => {
    const state = position({
      ...late(2),
      change: (s) => {
        s.config.victoryTarget = 10;
      },
    });
    expect(choose(state).type).toBe('BANK_TRADE');
  });
});
