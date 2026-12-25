// Trading with the bank, and never a card back in the same turn: so a turn ends, at any rate.
import { RESOURCES, bankRate, type Action, type Resource } from '../../engine';
import type { Position } from '../position';
import { best } from '../shared';
import { wishes } from './wishes';
import type { RelaxedWeights } from './weights';

export interface Traded {
  turn: number;
  given: Set<Resource>;
  taken: Set<Resource>;
}

export function mayTrade(traded: Traded, action: Action): boolean {
  return (
    action.type !== 'BANK_TRADE' ||
    (!traded.taken.has(action.give) && !traded.given.has(action.take))
  );
}

/** Only with far too many of one card: for one that the next thing to build lacks, else the scarcest in hand. */
export function surplusTrade(p: Position, w: RelaxedWeights, traded: Traded): Action | null {
  const give = best(
    RESOURCES.filter(
      (r) =>
        !traded.taken.has(r) && p.hand[r] >= Math.max(w.farTooMany, bankRate(p.facts, p.seat, r)),
    ),
    (r) => p.hand[r],
    p.random,
  );
  if (give === null) return null;
  const next =
    wishes(p)
      .map((cost) => RESOURCES.filter((r) => (cost[r] ?? 0) > p.hand[r]))
      .find((lacked) => lacked.some((r) => r !== give)) ?? [];
  const take = best(
    RESOURCES.filter(
      (r) =>
        r !== give &&
        !traded.given.has(r) &&
        p.view.bankCounts[r] > 0 &&
        // Never up to "far too many" again.
        p.hand[r] + 1 < w.farTooMany,
    ),
    (r) => (next.includes(r) ? 100 : 0) - p.hand[r],
    p.random,
  );
  if (take === null) return null;
  return { type: 'BANK_TRADE', give, giveCount: bankRate(p.facts, p.seat, give), take };
}
