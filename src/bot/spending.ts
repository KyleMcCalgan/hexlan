import {
  COSTS,
  RESOURCES,
  bankRate,
  legalCityVertices,
  legalSettlementVertices,
  type Action,
  type Bundle,
  type Hand,
  type Resource,
} from '../engine';
import { roadTowardsSpot, type Position } from './position';
import { best } from './shared';
import type { Random } from './types';

/** What could be paid for now if the cards were there, in the order the simple player wants it. */
function goals(p: Position): Partial<Hand>[] {
  const out: Partial<Hand>[] = [];
  if (legalCityVertices(p.facts, p.seat).length > 0) out.push(COSTS.city);
  if (legalSettlementVertices(p.facts, p.seat, false).length > 0) out.push(COSTS.settlement);
  else if (roadTowardsSpot(p) !== null) out.push(COSTS.road);
  if (p.view.devDeckCount > 0) out.push(COSTS.devCard);
  return out;
}

function missingFor(hand: Hand, cost: Partial<Hand>): Resource[] {
  return RESOURCES.flatMap((r) => Array<Resource>(Math.max(0, (cost[r] ?? 0) - hand[r])).fill(r));
}

/** The bank counts are read to see whether the bank can hand the cards out, and for nothing else. */
function bankHas(p: Position, cards: readonly Resource[]): boolean {
  return cards.every((r) => p.view.bankCounts[r] >= cards.filter((c) => c === r).length);
}

/** A bank trade, only when the trades now possible complete something. */
export function completingTrade(p: Position): Action | null {
  for (const cost of goals(p)) {
    const missing = missingFor(p.hand, cost);
    const [take] = missing;
    // Ready to be paid: trading on would break it up again, and with a 1:1 harbour that goes round for ever.
    if (take === undefined) return null;
    if (!bankHas(p, missing)) continue;
    const spare = RESOURCES.map((give) => {
      const rate = bankRate(p.facts, p.seat, give);
      return {
        give,
        rate,
        lots: Math.max(0, Math.floor((p.hand[give] - (cost[give] ?? 0)) / rate)),
      };
    });
    if (spare.reduce((n, s) => n + s.lots, 0) < missing.length) continue;
    const from = best(
      spare.filter((s) => s.lots > 0),
      (s) => s.lots,
      p.random,
    );
    if (from !== null) return { type: 'BANK_TRADE', give: from.give, giveCount: from.rate, take };
  }
  return null;
}

/** Year of Plenty when its two cards help with the next thing to build. */
export function yearOfPlenty(p: Position): Action | null {
  for (const cost of goals(p)) {
    const [first, second] = missingFor(p.hand, cost);
    if (first === undefined) continue;
    for (const other of [second, first, ...RESOURCES]) {
      if (other !== undefined && bankHas(p, [first, other]))
        return { type: 'PLAY_YEAR_OF_PLENTY', take: [first, other] };
    }
  }
  return null;
}

/** The card that takes all of one resource: whatever is most needed for the next thing to build. */
export function monopoly(p: Position): Action | null {
  for (const cost of goals(p)) {
    const missing = missingFor(p.hand, cost);
    const resource = best(missing, (r) => missing.filter((m) => m === r).length, p.random);
    if (resource !== null) return { type: 'PLAY_MONOPOLY', resource };
  }
  return null;
}

/** After a 7: what there is most of goes first. */
export function cardsToDiscard(hand: Hand, owed: number, random: Random): Bundle {
  const left = { ...hand };
  const out: Bundle = {};
  for (let n = 0; n < owed; n += 1) {
    const r = best(RESOURCES, (x) => left[x], random);
    if (r === null || left[r] <= 0) break;
    left[r] -= 1;
    out[r] = (out[r] ?? 0) + 1;
  }
  return out;
}
