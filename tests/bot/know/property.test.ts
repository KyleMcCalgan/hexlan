import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { longestRoadPlan } from '../../../src/bot/know/awards';
import { goalsOf } from '../../../src/bot/know/goals';
import { incomeOf, ratesOf } from '../../../src/bot/know/income';
import { turnPlans } from '../../../src/bot/know/plans';
import { tradesFor } from '../../../src/bot/know/spend';
import { rollsUntil } from '../../../src/bot/know/time';
import {
  COSTS,
  RESOURCES,
  applyAction,
  emptyHand,
  legalRoadEdges,
  longestRoadLength,
  roadIssue,
  type Action,
  type GameState,
  type Hand,
  type SeatId,
} from '../../../src/engine';
import { playedMoments, type Moment } from '../positions';
import { seen } from './kit';

const moments = playedMoments(['know-p1', 'know-p2', 'know-p3', 'know-p4']).filter(
  (m) => m.state.turn.phase === 'MAIN' && m.state.turn.freeRoadsLeft === 0,
);
const anyMoment = fc.nat(moments.length - 1).map((i) => moments[i] as Moment);
const extra = fc.record(
  Object.fromEntries(RESOURCES.map((r) => [r, fc.nat(6)])) as Record<
    keyof Hand,
    fc.Arbitrary<number>
  >,
);

/** The moment with more cards in the seat's hand, so that there is something to plan. */
function richer(m: Moment, more: Hand): GameState {
  const state = structuredClone(m.state);
  const hand = state.seats[m.seat]?.hand ?? emptyHand();
  for (const r of RESOURCES) {
    const n = Math.min(more[r], state.bank[r]);
    hand[r] += n;
    state.bank[r] -= n;
  }
  return state;
}

function play(state: GameState, seat: SeatId, actions: readonly Action[]): void {
  let now = state;
  for (const action of actions) {
    if (now.winner !== null) return;
    const applied = applyAction(now, action, seat);
    expect(applied.ok ? 'ok' : `${applied.error} at ${action.type}`).toBe('ok');
    if (applied.ok) now = applied.state;
  }
}

describe('properties on played positions', () => {
  it('every plan and every trade list is accepted by the engine', () => {
    void fc.assert(
      fc.property(anyMoment, extra, (m, more) => {
        const state = richer(m, more);
        const view = seen(state, m.seat);
        const hand = view.me?.hand ?? emptyHand();
        for (const plan of turnPlans(view, m.seat, hand, goalsOf(view, m.seat)))
          play(state, m.seat, plan.actions);
        for (const cost of Object.values(COSTS)) {
          const trades = tradesFor(hand, cost, ratesOf(view, m.seat), view.bankCounts);
          if (trades !== null) play(state, m.seat, trades);
        }
      }),
      { numRuns: 60 },
    );
  });

  it('every road of a goal can be built in order and reaches the promised length', () => {
    void fc.assert(
      fc.property(anyMoment, (m) => {
        const view = seen(m.state, m.seat);
        for (const goal of goalsOf(view, m.seat)) {
          const pieces = { ...view.pieces, roads: { ...view.pieces.roads } };
          const facts = {
            ...m.state,
            pieces,
          };
          for (const edge of goal.roads) {
            expect(roadIssue(facts, m.seat, edge, null)).toBeNull();
            pieces.roads[edge] = m.seat;
          }
          if (goal.kind !== 'longestRoad') continue;
          const others = m.state.seatOrder
            .filter((s) => s !== m.seat)
            .map((s) => longestRoadLength(m.state, s));
          const need =
            goal.points === 0
              ? longestRoadLength(m.state, m.seat) + 1
              : Math.max(m.state.config.longestRoadMin, ...others.map((n) => n + 1));
          const after = longestRoadLength({ board: m.state.board, pieces }, m.seat);
          expect(after).toBeGreaterThanOrEqual(need);
        }
      }),
      { numRuns: 60 },
    );
  });

  it('no single road reaches the length when the goal asks for more, or finds none', () => {
    for (let i = 0; i < moments.length; i += 5) {
      const m = moments[i] as Moment;
      const view = seen(m.state, m.seat);
      const holder = view.awards.longestRoad.holder === m.seat;
      if (holder || view.seats[m.seat]?.remaining.roads === 0) continue;
      const plan = longestRoadPlan(view, m.seat);
      if (plan !== null && plan.roads.length < 2) continue;
      const need = Math.max(
        view.config.longestRoadMin,
        ...view.seatOrder
          .filter((s) => s !== m.seat)
          .map((s) => (view.seats[s]?.longestRoadLength ?? 0) + 1),
      );
      for (const edge of legalRoadEdges(m.state, m.seat)) {
        const pieces = { ...view.pieces, roads: { ...view.pieces.roads, [edge]: m.seat } };
        expect(longestRoadLength({ board: view.board, pieces }, m.seat)).toBeLessThan(need);
      }
    }
  });

  it('a card more never makes the wait longer', () => {
    void fc.assert(
      fc.property(anyMoment, extra, fc.constantFrom(...RESOURCES), (m, held, added) => {
        const view = seen(m.state, m.seat);
        const income = incomeOf(view, m.seat, { robber: 'counts' });
        const rates = ratesOf(view, m.seat);
        for (const cost of Object.values(COSTS)) {
          const before = rollsUntil(held, income, rates, cost);
          const more = { ...held, [added]: held[added] + 1 };
          expect(rollsUntil(more, income, rates, cost)).toBeLessThanOrEqual(before);
        }
      }),
      { numRuns: 100 },
    );
  });
});
