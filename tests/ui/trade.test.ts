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
  bankActions,
  bankAdd,
  bankBack,
  bankCost,
  bankLabel,
  bankProblem,
  cannotAdd,
  countOf,
  inTurn,
  draftOf,
  givenIn,
  isMyTrade,
  lacking,
  newTrade,
  newsText,
  offerProblem,
  putBack,
  startSide,
  wantedIn,
  type BankChoice,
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
  const one = fc.constantFrom(...RESOURCES);
  const bankTap = fc.record({
    kind: fc.constantFrom<Side | 'back'>('give', 'get', 'back'),
    r: one,
  });
  const none: BankChoice = { bankGive: [], bankTake: [] };
  const flat = { brick: 4, lumber: 4, wool: 4, grain: 4, ore: 4 };
  const full = hand([19, 19, 19, 19, 19]);

  /** The choice after these taps, as the panel makes it. */
  const tapped = (
    taps: [Side | 'back', Resource][],
    cards = hand([8, 3, 0, 0, 0]),
    rates = flat,
    bank = full,
    start = none,
  ) =>
    taps.reduce<BankChoice & { refused?: string | null }>((choice, [kind, r]) => {
      const change =
        kind === 'back' ? bankBack(choice, r) : bankAdd(choice, kind, r, rates, cards, bank);
      return { ...choice, ...change };
    }, start);

  it('lets through only what the engine takes, lot by lot, and ends with the hand that was shown', async () => {
    const cards = fc.array(fc.integer({ min: 0, max: 12 }), { minLength: 5, maxLength: 5 });
    const stock = fc.array(fc.integer({ min: 0, max: 3 }), { minLength: 5, maxLength: 5 });
    const start = fc.option(one, { nil: null });
    await fc.assert(
      fc.property(
        cards,
        stock,
        fc.array(bankTap, { maxLength: 40 }),
        fc.boolean(),
        start,
        (held, left, taps, busy, from) => {
          const state = table(held);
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
          const mine = hand(held);
          const choice = tapped(
            taps.map((x) => [x.kind, x.r]),
            mine,
            rates,
            view.bankCounts,
            newTrade(view, from, null),
          );
          const { bankGive, bankTake } = choice;
          expect(bankTake.length).toBeLessThanOrEqual(Math.max(1, bankGive.length));
          expect(bankGive.filter((r) => bankTake.includes(r))).toEqual([]);
          if (bankProblem(choice, rates, mine, view.bankCounts) !== null) return;
          expect(bankTake.length).toBe(bankGive.length);
          let now = state;
          for (const action of bankActions(choice, rates)) {
            const result = applyAction(now, action, 's0');
            if (!result.ok) throw new Error(result.error);
            now = result.state;
          }
          const cost = bankCost(bankGive, rates);
          for (const r of RESOURCES)
            expect(now.seats.s0?.hand[r]).toBe(mine[r] - (cost[r] ?? 0) + countOf(bankTake, r));
        },
      ),
      { numRuns: 400 },
    );
  });

  it('adds a lot with every tap that the hand can pay, of one kind or of several', () => {
    const twice = tapped([
      ['give', 'brick'],
      ['give', 'brick'],
    ]);
    expect(twice.bankGive).toEqual(['brick', 'brick']);
    expect(tapped([['give', 'brick']], undefined, flat, full, twice).refused).toBe(
      'You need 12 brick and have 8.',
    );
    const mixed = tapped(
      [
        ['give', 'brick'],
        ['give', 'lumber'],
        ['get', 'ore'],
        ['get', 'wool'],
      ],
      hand([4, 4, 0, 0, 0]),
    );
    expect(bankProblem(mixed, flat, hand([4, 4, 0, 0, 0]), full)).toBeNull();
    expect(bankLabel(mixed, flat)).toBe('Trade 4 brick, 4 lumber for 1 wool, 1 ore');
  });

  it('keeps as many cards to get as lots, the newest ones', () => {
    // One lot: the newer choice takes the place of the first.
    expect(
      tapped([
        ['give', 'brick'],
        ['get', 'ore'],
        ['get', 'wool'],
      ]).bankTake,
    ).toEqual(['wool']);
    const two = tapped([
      ['give', 'brick'],
      ['give', 'brick'],
      ['get', 'ore'],
    ]);
    const mine = hand([8, 3, 0, 0, 0]);
    expect(bankProblem(two, flat, mine, full)).toBe('Choose one more card to get.');
    const picked = tapped(
      [
        ['get', 'wool'],
        ['get', 'grain'],
      ],
      mine,
      flat,
      full,
      two,
    );
    expect(picked.bankTake).toEqual(['wool', 'grain']);
    expect(tapped([['back', 'brick']], mine, flat, full, picked).bankTake).toEqual(['grain']);
    // The last lot gone, one card stays chosen.
    const bare = tapped(
      [
        ['back', 'brick'],
        ['back', 'brick'],
      ],
      mine,
      flat,
      full,
      picked,
    );
    expect(bare).toMatchObject({ bankGive: [], bankTake: ['grain'] });
    expect(tapped([['back', 'grain']], mine, flat, full, bare).bankTake).toEqual([]);
  });

  it('lets the newer choice win over the same kind, and respects the stock of the bank', () => {
    const start = tapped([
      ['give', 'brick'],
      ['get', 'ore'],
    ]);
    expect(tapped([['get', 'brick']], undefined, flat, full, start)).toMatchObject({
      bankGive: [],
      bankTake: ['brick'],
    });
    const scarce = hand([0, 0, 0, 0, 1]);
    const two = tapped(
      [
        ['give', 'brick'],
        ['give', 'brick'],
        ['get', 'ore'],
        ['get', 'ore'],
      ],
      undefined,
      flat,
      scarce,
    );
    expect(two.bankTake).toEqual(['ore']);
    expect(two.refused).toBe('The bank has no ore left.');
  });

  it('gives way when a tapped token cannot pay a lot', () => {
    const cards = hand([1, 0, 4, 0, 0]);
    const view = projectFor(table([1, 0, 4, 0, 0]), 's0');
    const start = newTrade(view, 'brick', null);
    expect(bankProblem(start, flat, cards, full)).toBe('You need 4 brick and have 1.');
    expect(tapped([['give', 'wool']], cards, flat, full, start).bankGive).toEqual(['wool']);
  });

  it('sends one trade after the other and stops at the first refusal', async () => {
    const choice: BankChoice = {
      bankGive: ['brick', 'brick', 'wool'],
      bankTake: ['ore', 'grain', 'ore'],
    };
    const actions = bankActions(choice, flat);
    expect(actions[1]).toEqual({ type: 'BANK_TRADE', give: 'brick', giveCount: 4, take: 'grain' });
    const log: string[] = [];
    const send = (answers: boolean[]) => async () => {
      log.push('sent');
      await Promise.resolve();
      log.push('answered');
      return answers.shift() ?? false;
    };
    const done: number[] = [];
    expect(await inTurn(actions, send([true, false, true]), (n) => done.push(n))).toBe(false);
    expect(done).toEqual([1]);
    expect(log).toEqual(['sent', 'answered', 'sent', 'answered']);
    expect(await inTurn(actions, send([true, true, true]), (n) => done.push(n))).toBe(true);
    expect(done).toEqual([1, 1, 2, 3]);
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

  it('says once that several lots went to the bank', () => {
    const lot: GameEvent = {
      version: 9,
      type: 'BANK_TRADED',
      seat: 's0',
      give: 'brick',
      giveCount: 4,
      take: 'ore',
    };
    expect(seen('s0', [lot, { ...lot, version: 10 }])).toEqual([['Traded with the bank', true]]);
    expect(seen('s1', [lot, { ...lot, version: 10 }])).toHaveLength(2);
  });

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
