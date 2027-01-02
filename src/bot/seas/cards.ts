// Choosing cards: to trade with the bank, to give up, and to take.
import {
  COSTS,
  RESOURCES,
  bankRate,
  type Action,
  type Bundle,
  type Hand,
  type Resource,
} from '../../engine';
import type { Position } from '../position';
import { best } from '../shared';

export type Cost = Partial<Hand>;

/** The trades of this turn, so that none is undone. */
export interface Traded {
  given: Set<Resource>;
  taken: Set<Resource>;
}

export function lacked(hand: Hand, cost: Cost): Resource[] {
  return RESOURCES.flatMap((r) => Array<Resource>(Math.max(0, (cost[r] ?? 0) - hand[r])).fill(r));
}

/** The next bank trade on the way to paying `cost`, or null when trading cannot get there. */
export function tradeFor(p: Position, cost: Cost, traded: Traded): Action | null {
  const missing = lacked(p.hand, cost);
  const take = missing.find((r) => p.view.bankCounts[r] > 0 && !traded.given.has(r));
  if (take === undefined) return null;
  const spare = RESOURCES.map((give) => {
    const rate = bankRate(p.facts, p.seat, give);
    const free = p.hand[give] - (cost[give] ?? 0);
    const lots = traded.taken.has(give) ? 0 : Math.max(0, Math.floor(free / rate));
    return { give, rate, lots };
  });
  if (spare.reduce((n, s) => n + s.lots, 0) < missing.length) return null;
  const from = best(
    spare.filter((s) => s.lots > 0),
    (s) => s.lots * 10 - s.rate,
    p.random,
  );
  return from === null ? null : { type: 'BANK_TRADE', give: from.give, giveCount: from.rate, take };
}

/** With a hand that a seven would halve: anything spare for what is lacked most. */
export function dumpTrade(p: Position, wishes: readonly Cost[], traded: Traded): Action | null {
  const total = RESOURCES.reduce((n, r) => n + p.hand[r], 0);
  if (total <= p.view.config.discardLimit - 2) return null;
  const first: Cost = wishes[0] ?? COSTS.devCard;
  const give = best(
    RESOURCES.filter(
      (r) => !traded.taken.has(r) && p.hand[r] - (first[r] ?? 0) >= bankRate(p.facts, p.seat, r),
    ),
    (r) => p.hand[r],
    p.random,
  );
  if (give === null) return null;
  const take = best(
    RESOURCES.filter((r) => r !== give && !traded.given.has(r) && p.view.bankCounts[r] > 0),
    (r) => ((first[r] ?? 0) > p.hand[r] ? 100 : 0) - p.hand[r],
    p.random,
  );
  if (take === null) return null;
  return { type: 'BANK_TRADE', give, giveCount: bankRate(p.facts, p.seat, give), take };
}

/** The cards it can do without best, for a discard or to give back. */
export function shed(p: Position, count: number, wishes: readonly Cost[]): Bundle {
  const left = { ...p.hand };
  const need = { brick: 0, lumber: 0, wool: 0, grain: 0, ore: 0 };
  for (const cost of wishes.slice(0, 2)) for (const r of RESOURCES) need[r] += cost[r] ?? 0;
  const out: Bundle = {};
  for (let n = 0; n < count; n += 1) {
    const r = best(
      RESOURCES.filter((x) => left[x] > 0),
      (x) => (left[x] - need[x]) * 10 + left[x],
      p.random,
    );
    if (r === null) break;
    left[r] -= 1;
    out[r] = (out[r] ?? 0) + 1;
  }
  return out;
}

/** This many cards from the bank, those that the wishes lack first. */
export function pick(p: Position, count: number, wishes: readonly Cost[]): Resource[] {
  const hand = { ...p.hand };
  const bank = { ...p.view.bankCounts };
  const out: Resource[] = [];
  while (out.length < count) {
    let found: Resource | undefined;
    for (const cost of wishes) {
      found = lacked(hand, cost).find((r) => bank[r] > 0);
      if (found !== undefined) break;
    }
    found ??=
      best(
        RESOURCES.filter((r) => bank[r] > 0),
        (r) => -hand[r],
        p.random,
      ) ?? undefined;
    if (found === undefined) break;
    hand[found] += 1;
    bank[found] -= 1;
    out.push(found);
  }
  return out;
}
