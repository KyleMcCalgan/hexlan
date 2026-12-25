// How long until a cost is paid, on average: a smooth and very fast estimate, trading included.
import type { Vec } from './board';

export const LONGEST = 200;
/** A trade needs whole cards of one kind: what only adds up in fractions is not to be had at once. */
const SOON = 2;

function whole(hand: Vec, rates: Vec, cost: Vec): boolean {
  let lots = 0;
  for (let r = 0; r < 5; r += 1) {
    const spare = (hand[r] ?? 0) - (cost[r] ?? 0);
    lots += spare < 0 ? spare : Math.floor(spare / (rates[r] ?? 4));
  }
  return lots >= -1e-9;
}

/**
 * Rolls until `cost` can be paid from `hand` with `income` per roll, surplus cards being traded at `rates`. The value
 * of the surplus less the shortfall rises with time and flattens, so Newton's steps from 0 never overshoot.
 */
export function rollsFor(hand: Vec, income: Vec, rates: Vec, cost: Vec): number {
  if (whole(hand, rates, cost)) return 0;
  let t = 0;
  for (let step = 0; step < 8; step += 1) {
    let value = 0;
    let slope = 0;
    for (let r = 0; r < 5; r += 1) {
      const spare = (hand[r] ?? 0) + t * (income[r] ?? 0) - (cost[r] ?? 0);
      const weight = spare < -1e-9 ? 1 : 1 / (rates[r] ?? 4);
      value += spare * weight;
      slope += (income[r] ?? 0) * weight;
    }
    if (value >= -1e-9) break;
    if (slope <= 0) return LONGEST;
    t = Math.min(LONGEST, t - value / slope);
  }
  return Math.max(SOON, t);
}
