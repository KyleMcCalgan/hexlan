import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  RESOURCES,
  applyAction,
  createGame,
  hintsFromView,
  presetConfig,
  topology,
  projectFor,
  type GameEvent,
  type GameState,
  type Resource,
} from '../../src/engine';
import { players } from '../../src/engine/testing/kit';
import { newsFrom } from '../../src/ui/game/show';
import {
  NO_DRAFT,
  addOne,
  bankProblem,
  cannotAdd,
  draftOf,
  givenIn,
  isMyTrade,
  lacking,
  newsText,
  offerProblem,
  putBack,
  startSide,
  wantedIn,
  type Side,
} from '../../src/ui/game/trade';

const hand = (n: number[]) =>
  Object.fromEntries(RESOURCES.map((r, i) => [r, n[i] ?? 0])) as Record<Resource, number>;

/** Three players in the main phase of s0's turn. */
function table(cards: number[], other: number[] = [2, 2, 2, 2, 2]): GameState {
  const state = structuredClone(createGame(presetConfig('standard', 3), 'trade', players(3)));
  state.seatOrder = ['s0', 's1', 's2'];
  state.turn = { ...state.turn, phase: 'MAIN', activeSeat: 's0', setupStep: null };
  for (const [id, seat] of Object.entries(state.seats))
    seat.hand = hand(id === 's0' ? cards : other);
  return state;
}

const anyHand = fc.array(fc.integer({ min: 0, max: 5 }), { minLength: 5, maxLength: 5 });
const tap = fc.record({
  kind: fc.constantFrom<Side | 'back'>('give', 'get', 'back'),
  r: fc.constantFrom(...RESOURCES),
});

describe('putting an offer together', () => {
  it('never lets a player send what the rules refuse', async () => {
    await fc.assert(
      fc.property(anyHand, fc.array(tap, { maxLength: 30 }), (cards, taps) => {
        const state = table(cards);
        const mine = hand(cards);
        let draft = NO_DRAFT;
        for (const { kind, r } of taps) {
          if (kind === 'back') draft = putBack(draft, r);
          else if (cannotAdd(draft, kind, r, mine, 19) === null) draft = addOne(draft, kind, r);
        }
        const [give, want] = [givenIn(draft), wantedIn(draft)];
        expect(draftOf(give, want)).toEqual(draft);
        const r = applyAction(state, { type: 'PROPOSE_TRADE', give, want, to: ['s1'] }, 's0');
        expect(r.ok).toBe(offerProblem(draft, mine, ['s1']) === null);
      }),
    );
  });

  it('says what is missing', () => {
    const mine = hand([2, 0, 0, 0, 0]);
    const give = addOne(NO_DRAFT, 'give', 'brick');
    const both = addOne(give, 'get', 'ore');
    expect(offerProblem(NO_DRAFT, mine, ['s1'])).toBe('Choose what you give.');
    expect(offerProblem(give, mine, ['s1'])).toBe('Choose what you get.');
    expect(offerProblem(both, mine, [])).toBe('Choose who gets the offer.');
    expect(offerProblem(both, mine, ['s1'])).toBeNull();
    // The cards may be gone by the time a cancelled offer is changed.
    expect(offerProblem(both, hand([]), ['s1'])).not.toBeNull();
    expect(cannotAdd(give, 'get', 'brick', mine, 19)).toMatch(/give and get/);
    expect(cannotAdd(NO_DRAFT, 'give', 'wool', mine, 19)).toBe('You have no wool.');
    expect(putBack(NO_DRAFT, 'ore')).toEqual(NO_DRAFT);
  });

  it('knows which offers a hand cannot pay', () => {
    expect(lacking(hand([1, 0, 0, 3, 0]), { brick: 1, grain: 3 })).toBeNull();
    expect(lacking(hand([1, 0, 0, 3, 0]), { brick: 2, grain: 3, ore: 1 })).toBe('2 brick, 1 ore');
  });
});

describe('trading with the bank', () => {
  it('agrees with the engine about every pair', async () => {
    const one = fc.constantFrom(...RESOURCES);
    await fc.assert(
      fc.property(anyHand, anyHand, one, one, fc.boolean(), (cards, left, give, take, busy) => {
        if (give === take) return;
        const state = table(cards);
        // A house on a brick and on a generic harbour, so that every kind of rate comes up.
        state.config = presetConfig(busy ? 'busyPorts' : 'standard', 3);
        for (const kind of ['brick', 'generic']) {
          const edge = state.board.harbours.find((h) => h.kind === kind)?.edge ?? '';
          const corner = topology().edgeVertices[edge]?.[0] ?? '';
          state.pieces.buildings[corner] = { seat: 's0', kind: 'settlement' };
        }
        state.bank = hand(left);
        const view = projectFor(state, 's0');
        const rates = hintsFromView(view).bankRates;
        expect([rates.brick, rates.ore]).toEqual(busy ? [1, 2] : [2, 3]);
        const action = { type: 'BANK_TRADE', give, giveCount: rates[give], take } as const;
        const problem = bankProblem(give, take, rates, hand(cards), view.bankCounts);
        expect(applyAction(state, action, 's0').ok).toBe(problem === null);
      }),
    );
  });
});

describe('what is told about trades', () => {
  const state = table([1, 0, 0, 0, 0]);
  const seen = (seat: 's0' | 's1' | 's2', events: GameEvent[]) => {
    const view = projectFor(state, seat);
    return newsFrom(events, view).map((e) => [newsText(e, view), isMyTrade(e, view)]);
  };
  const base = { version: 9, tradeId: 't1' };
  const done: GameEvent = {
    ...base,
    type: 'TRADE_COMPLETED',
    from: 's0',
    with: 's1',
    give: { brick: 1 },
    want: { ore: 1 },
  };
  const cancelled = (reason: 'cancelled' | 'turn_ended' | 'unaffordable' | 'replaced') =>
    ({ ...base, type: 'TRADE_CANCELLED', reason }) satisfies GameEvent;

  it('names the partner to both sides, and the cards to everybody else', () => {
    const name = (id: 's0' | 's1') => state.seats[id]?.name ?? '';
    expect(seen('s0', [done])).toEqual([[`Traded with ${name('s1')}`, true]]);
    expect(seen('s1', [done])).toEqual([[`Traded with ${name('s0')}`, true]]);
    expect(seen('s2', [done])).toEqual([[expect.stringContaining('1 brick'), false]]);
  });

  it('tells answers to the player who asked, and a dropped offer to the others', () => {
    const answer: GameEvent = { ...base, type: 'TRADE_RESPONDED', seat: 's1', accept: true };
    expect(seen('s0', [answer])).toHaveLength(1);
    expect(seen('s1', [answer])).toEqual([]);
    expect(seen('s2', [answer])).toEqual([]);
    expect(seen('s0', [cancelled('cancelled')])).toEqual([]);
    expect(seen('s1', [cancelled('cancelled')])).toHaveLength(1);
    expect(seen('s1', [cancelled('replaced')])).toEqual([]);
    expect(seen('s0', [cancelled('unaffordable')])).toEqual([['Trade no longer possible.', false]]);
    // The turn has passed on already, so the view names the next player.
    const ended: GameEvent = { version: 9, type: 'TURN_ENDED', seat: 's2' };
    expect(seen('s2', [cancelled('turn_ended'), ended])).toEqual([]);
    expect(seen('s0', [cancelled('turn_ended'), ended])).toHaveLength(1);
  });
});

describe('a trade begun by tapping a resource', () => {
  it('gives what the player holds and asks for what they lack', () => {
    const mine = hand([2, 0, 1]);
    for (const r of RESOURCES) {
      const side = startSide(mine, r);
      expect(side).toBe(mine[r] > 0 ? 'give' : 'get');
      expect(cannotAdd(NO_DRAFT, side, r, mine, 19)).toBeNull();
    }
  });
});
