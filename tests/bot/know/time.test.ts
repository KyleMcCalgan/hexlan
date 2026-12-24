import { describe, expect, it } from 'vitest';
import { goalsOf } from '../../../src/bot/know/goals';
import { incomeOf, ratesOf, type Income, type Rates } from '../../../src/bot/know/income';
import { NEVER, rollsUntil } from '../../../src/bot/know/time';
import { COSTS, RESOURCES, emptyHand, type Hand } from '../../../src/engine';
import { seededRandom } from '../../../tools/sim/random';
import { playedMoments } from '../positions';
import { c, position, seen } from './kit';

const four: Rates = { brick: 4, lumber: 4, wool: 4, grain: 4, ore: 4 };

describe('time to a goal', () => {
  const view = seen(position({ tiles: { 'h0,0': ['fields', 6] }, houses: { s0: [c[0]] } }));
  const income = incomeOf(view, 's0', { robber: 'ignored' });

  it('is nothing when the cards, or trades, pay now', () => {
    expect(rollsUntil({ ...emptyHand(), brick: 1, lumber: 1 }, income, four, COSTS.road)).toBe(0);
    expect(rollsUntil({ ...emptyHand(), wool: 8 }, income, four, COSTS.road)).toBe(0);
  });

  it('is the mean wait for one number', () => {
    // A six comes in 5 of 36 rolls: 7.2 rolls on average.
    const rolls = rollsUntil(emptyHand(), income, four, { grain: 1 });
    expect(Math.abs(rolls - 7.2)).toBeLessThan(0.72);
  });

  it('is never without income', () => {
    const none = incomeOf(view, 's1', { robber: 'ignored' });
    expect(rollsUntil(emptyHand(), none, four, COSTS.road)).toBe(NEVER);
  });
});

/** Plain dice from another generator, one roll at a time. */
function simulate(hand: Hand, income: Income, rates: Rates, cost: Partial<Hand>, label: string) {
  const random = seededRandom(label);
  const die = () => 1 + Math.floor(random() * 6);
  let total = 0;
  for (let run = 0; run < 4_000; run += 1) {
    const now = { ...hand };
    let rolls = 0;
    for (; rolls < 2_000; rolls += 1) {
      let missing = 0;
      let lots = 0;
      for (const r of RESOURCES) {
        const spare = now[r] - (cost[r] ?? 0);
        if (spare < 0) missing -= spare;
        else lots += Math.floor(spare / rates[r]);
      }
      if (lots >= missing) break;
      const n = die() + die();
      if (n !== 7) RESOURCES.forEach((r, i) => (now[r] += income.byRoll[(n - 2) * 5 + i] ?? 0));
    }
    total += rolls;
  }
  return total / 4_000;
}

describe('time against simulated dice', () => {
  it('agrees within 15% in every case and within 6% on average', () => {
    const moments = playedMoments(['know-t1', 'know-t2', 'know-t3', 'know-t4']).filter(
      (m) => m.state.turn.phase === 'MAIN',
    );
    const errors: number[] = [];
    let harbours = 0;
    for (let i = 0; errors.length < 60 && i < moments.length; i += 7) {
      const m = moments[i];
      if (m === undefined) continue;
      const seat = seen(m.state, m.seat);
      const hand = seat.me?.hand ?? emptyHand();
      const income = incomeOf(seat, m.seat, { robber: 'counts' });
      // Every third case supposes harbours, so that they are surely in the sample.
      const rates: Rates =
        errors.length % 3 === 0
          ? { ...ratesOf(seat, m.seat), grain: 2, ore: 3, wool: 3 }
          : ratesOf(seat, m.seat);
      const goals = goalsOf(seat, m.seat);
      // A different goal each time: from the dearest to the cheapest.
      const goal = goals[(errors.length * 5) % goals.length];
      if (goal === undefined) continue;
      const estimate = rollsUntil(hand, income, rates, goal.cost);
      if (estimate < 1 || estimate > 40) continue;
      if (RESOURCES.some((r) => rates[r] < 4)) harbours += 1;
      const truth = simulate(hand, income, rates, goal.cost, `case-${i}`);
      errors.push(Math.abs(estimate - truth) / truth);
    }
    const mean = errors.reduce((a, b) => a + b, 0) / errors.length;
    const worst = Math.max(...errors);
    expect(errors.length).toBeGreaterThanOrEqual(40);
    expect(harbours).toBeGreaterThanOrEqual(10);
    expect(worst).toBeLessThan(0.15);
    expect(mean).toBeLessThan(0.06);
  });
});
