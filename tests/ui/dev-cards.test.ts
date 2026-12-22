import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  RESOURCES,
  applyAction,
  createGame,
  hintsFromView,
  presetConfig,
  projectFor,
  type DevCardType,
  type GameEvent,
  type GameState,
  type Resource,
} from '../../src/engine';
import { players } from '../../src/engine/testing/kit';
import {
  cardGroups,
  playedText,
  plentyCount,
  plentyTake,
  ruleText,
  unseenPurchase,
} from '../../src/ui/game/dev-cards';

interface Card {
  type: DevCardType;
  boughtOnTurn: number;
  played: boolean;
}
const card = (type: DevCardType, boughtOnTurn = 1, played = false): Card => ({
  type,
  boughtOnTurn,
  played,
});

/** Three players in turn 5, which is s0's. */
function table(cards: Card[], phase: 'MAIN' | 'PRE_ROLL' = 'MAIN'): GameState {
  const state = structuredClone(createGame(presetConfig('standard', 3), 'cards', players(3)));
  state.seatOrder = ['s0', 's1', 's2'];
  state.turn = { ...state.turn, phase, activeSeat: 's0', turnNumber: 5, setupStep: null };
  const me = state.seats.s0;
  if (me === undefined) throw new Error('no seat');
  me.devCards = cards;
  return state;
}
const groups = (state: GameState, seat: 's0' | 's1' = 's0', rolling = false) => {
  const view = projectFor(state, seat);
  return cardGroups(view, hintsFromView(view), rolling);
};

describe('the row of development cards', () => {
  it('puts equal cards together, playable ones first and used ones last', () => {
    const state = table([
      card('knight', 1, true),
      card('victory_point'),
      card('knight', 5),
      card('knight', 1),
      card('monopoly', 2),
      card('knight', 3),
    ]);
    expect(groups(state).map((g) => [g.type, g.state, g.count])).toEqual([
      ['knight', 'playable', 2],
      ['monopoly', 'playable', 1],
      ['knight', 'new', 1],
      ['victory_point', 'point', 1],
      ['knight', 'played', 1],
    ]);
  });

  it('says why a card has to wait', () => {
    const cards = [card('knight'), card('monopoly')];
    const notes = (state: GameState, rolling = false) =>
      groups(state, 's0', rolling).map((g) => g.note);
    expect(notes(table(cards, 'PRE_ROLL'))).toEqual(['Playable', 'After the roll']);
    expect(notes(table(cards), true)).toEqual(['Not right now', 'Not right now']);
    const used = table(cards);
    used.turn.devCardPlayedThisTurn = true;
    expect(notes(used)).toEqual(['Next turn', 'Next turn']);
    const other = table(cards);
    other.turn.activeSeat = 's1';
    expect(notes(other)).toEqual(['On your turn', 'On your turn']);
  });

  it('offers exactly what the host would accept', async () => {
    const types = ['knight', 'road_building', 'year_of_plenty', 'monopoly'] as const;
    const action = {
      knight: { type: 'PLAY_KNIGHT' },
      road_building: { type: 'PLAY_ROAD_BUILDING' },
      year_of_plenty: { type: 'PLAY_YEAR_OF_PLENTY', take: ['ore', 'ore'] },
      monopoly: { type: 'PLAY_MONOPOLY', resource: 'ore' },
    } as const;
    await fc.assert(
      fc.property(
        fc.array(
          fc.record({
            type: fc.constantFrom(...types),
            boughtOnTurn: fc.integer({ min: 1, max: 5 }),
            played: fc.boolean(),
          }),
          { maxLength: 8 },
        ),
        fc.constantFrom('MAIN' as const, 'PRE_ROLL' as const),
        fc.boolean(),
        (cards, phase, used) => {
          const state = table(cards, phase);
          state.turn.devCardPlayedThisTurn = used;
          const offered = groups(state)
            .filter((g) => g.state === 'playable')
            .map((g) => g.type);
          for (const type of types)
            expect(applyAction(state, action[type], 's0').ok).toBe(offered.includes(type));
        },
      ),
    );
  });
});

describe('Year of Plenty', () => {
  const bank = (n: number[]) =>
    Object.fromEntries(RESOURCES.map((r, i) => [r, n[i] ?? 0])) as Record<Resource, number>;

  it('asks for two cards, or for what an almost empty bank has left', () => {
    expect(plentyCount(bank([19, 19, 19, 19, 19]))).toBe(2);
    expect(plentyCount(bank([0, 1]))).toBe(1);
    expect(plentyCount(bank([]))).toBe(0);
    expect(plentyTake({})).toBeNull();
    expect(plentyTake({ ore: 2 })).toEqual(['ore', 'ore']);
    expect(plentyTake({ ore: 1, brick: 1 })).toEqual(['brick', 'ore']);
  });

  it('is accepted by the host with one card left in the bank', () => {
    const state = table([card('year_of_plenty')]);
    state.bank = bank([]);
    state.bank.wool = 1;
    const take = plentyTake({ wool: 1 });
    if (take === null) throw new Error('nothing to take');
    const r = applyAction(state, { type: 'PLAY_YEAR_OF_PLENTY', take }, 's0');
    expect(r.ok && r.state.bank.wool).toBe(0);
  });
});

describe('what is said about a card', () => {
  const view = projectFor(table([]), 's0');

  it('counts the free roads that are really left', () => {
    const state = table([]);
    const me = state.seats.s0;
    if (me === undefined) throw new Error('no seat');
    expect(ruleText('road_building', projectFor(state, 's0'))).toContain('2 roads');
    me.remaining.roads = 1;
    expect(ruleText('road_building', projectFor(state, 's0'))).toContain('last road');
    me.remaining.roads = 0;
    expect(ruleText('road_building', projectFor(state, 's0'))).toContain('no roads left');
  });

  it('sums up what a Monopoly brought', () => {
    const say = (seat: 's0' | 's1', taken: Record<string, number>) =>
      playedText({ seat, card: 'monopoly', take: null, resource: 'grain', taken }, view);
    expect(say('s0', { s1: 3, s2: 2 })).toBe('Took 5 grain from 2 players');
    expect(say('s0', { s1: 3, s2: 0 })).toBe('Took 3 grain from 1 player');
    expect(say('s0', { s1: 0, s2: 0 })).toBe('Nobody had any grain');
    expect(say('s1', { s0: 1, s2: 1 })).toContain('took all grain: 2');
  });

  it('shows a bought card once, and only to the buyer', () => {
    const buy = (seat: 's0' | 's1', version: number): GameEvent => ({
      type: 'DEV_CARD_BOUGHT',
      version,
      seat,
      deckCount: 20,
      ...(seat === 's0' ? { card: 'knight' as const } : {}),
    });
    expect(unseenPurchase([buy('s0', 8)], view, 7)).toEqual({
      card: 'knight',
      version: 8,
      deck: 20,
    });
    expect(unseenPurchase([buy('s0', 8)], view, 8)).toBeNull();
    expect(unseenPurchase([buy('s1', 9)], view, 0)).toBeNull();
  });
});
