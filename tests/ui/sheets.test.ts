import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  RESOURCES,
  createGame,
  hintsFromView,
  presetConfig,
  projectFor,
  type GameState,
  type Resource,
} from '../../src/engine';
import { players } from '../../src/engine/testing/kit';
import { askedCard, playAtOnce } from '../../src/ui/game/dev-cards';
import { chosenTotal, discardOf } from '../../src/ui/game/discard';
import {
  NO_DRAFT,
  added,
  addOne,
  newTrade,
  reopened,
  toggled,
  tradeState,
} from '../../src/ui/game/trade';

const hand = (n: number[]) =>
  Object.fromEntries(RESOURCES.map((r, i) => [r, n[i] ?? 0])) as Record<Resource, number>;

/** Three players in the main phase of s0's turn. */
function table(): GameState {
  const state = structuredClone(createGame(presetConfig('standard', 3), 'sheets', players(3)));
  state.seatOrder = ['s0', 's1', 's2'];
  state.turn = { ...state.turn, phase: 'MAIN', activeSeat: 's0', setupStep: null };
  for (const seat of Object.values(state.seats)) seat.hand = hand([2, 2, 2, 2, 2]);
  return state;
}

function at(state: GameState) {
  const view = projectFor(state, 's0');
  return { view, hints: hintsFromView(view), form: newTrade(view, null, null) };
}

describe('where a trade stands', () => {
  it('says what is missing, then that it is ready, and a refusal or an error goes first', () => {
    const { view, hints, form } = at(table());
    expect(tradeState(view, hints, form, null)?.message).toBe('Choose what you give.');
    const draft = addOne(addOne(NO_DRAFT, 'give', 'brick'), 'get', 'ore');
    const ready = tradeState(view, hints, { ...form, draft }, null);
    expect(ready).toMatchObject({ message: 'Ready to trade.', problem: null, to: ['s1', 's2'] });
    expect(tradeState(view, hints, { ...form, refused: 'No.' }, null)?.message).toBe('No.');
    expect(tradeState(view, hints, { ...form, refused: 'No.' }, 'Host.')?.message).toBe('Host.');
  });

  it('knows an offer that is out and that nobody wants it', () => {
    const state = table();
    state.pendingTrade = {
      id: 't1',
      from: 's0',
      to: ['s1'],
      give: { brick: 1 },
      want: { ore: 1 },
      responses: {},
    } as GameState['pendingTrade'];
    const waiting = at(state);
    expect(tradeState(waiting.view, waiting.hints, waiting.form, null)).toMatchObject({
      message: 'Waiting for answers',
      nobody: false,
    });
    if (state.pendingTrade !== null) state.pendingTrade.responses = { s1: 'decline' };
    const refused = at(state);
    const where = tradeState(refused.view, refused.hints, refused.form, null);
    expect(where?.nobody).toBe(true);
    if (where?.mine) {
      expect(reopened(where.mine, where.others)).toEqual({
        draft: { ...NO_DRAFT, brick: -1, ore: 1 },
        left: ['s2'],
      });
    }
  });

  it('adds a card or says why not, and takes a player off and back', () => {
    const mine = hand([1, 0, 0, 0, 0]);
    const one = added(NO_DRAFT, 'give', 'brick', mine, 19);
    expect(one.draft?.brick).toBe(-1);
    expect(added(one.draft ?? NO_DRAFT, 'give', 'brick', mine, 19).draft).toBeUndefined();
    expect(added(NO_DRAFT, 'give', 'ore', mine, 19).refused).toBe('You have no ore.');
    expect(toggled([], 's1').left).toEqual(['s1']);
    expect(toggled(['s1'], 's1').left).toEqual([]);
  });
});

describe('discarding', () => {
  it('sends exactly the chosen cards', async () => {
    await fc.assert(
      fc.property(
        fc.array(fc.integer({ min: 0, max: 5 }), { minLength: 5, maxLength: 5 }),
        (counts) => {
          const chosen = hand(counts);
          const action = discardOf(chosen);
          if (action.type !== 'DISCARD') throw new Error(action.type);
          const sent = Object.values(action.cards);
          expect(sent.every((n) => n > 0)).toBe(true);
          expect(sent.reduce((a, b) => a + b, 0)).toBe(chosenTotal(chosen));
        },
      ),
    );
  });
});

describe('playing a card', () => {
  it('plays two kinds at once and asks for resources for the other two', () => {
    expect(playAtOnce('knight')).toEqual({ type: 'PLAY_KNIGHT' });
    expect(playAtOnce('road_building')).toEqual({ type: 'PLAY_ROAD_BUILDING' });
    expect(playAtOnce('monopoly')).toBeNull();
    expect(playAtOnce('year_of_plenty')).toBeNull();
  });

  it('keeps the question only while the card can still be played', () => {
    const { hints } = at(table());
    const playable = { ...hints, playableCards: ['monopoly' as const] };
    expect(askedCard('monopoly', playable, false)).toBe('monopoly');
    expect(askedCard('monopoly', playable, true)).toBeNull();
    expect(askedCard('monopoly', hints, false)).toBeNull();
    expect(askedCard(null, playable, false)).toBeNull();
  });
});
