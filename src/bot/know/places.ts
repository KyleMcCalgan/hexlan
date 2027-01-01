// What a corner is worth, in its parts. The levels weigh the parts themselves.
import { RESOURCES, topologyOf, type Hand, type SeatId, type VertexId } from '../../engine';
import type { BotView } from '../types';
import { landOf, yieldsAt } from './land';
import { incomeOf, ratesOf, type Income, type Rates } from './income';

/** How rare each resource is here: 1 is average, more is rarer (0.5 to 2.5). */
export function scarcity(view: BotView): Hand {
  const ways: Hand = { brick: 0, lumber: 0, wool: 0, grain: 0, ore: 0 };
  for (const tile of landOf(view.board).values())
    for (const y of tile) ways[y.resource] += y.chance * y.ways;
  const mean = RESOURCES.reduce((n, r) => n + ways[r], 0) / RESOURCES.length;
  const out = { ...ways };
  for (const r of RESOURCES) {
    out[r] = ways[r] === 0 ? 2.5 : Math.min(2.5, Math.max(0.5, mean / ways[r]));
  }
  return out;
}

export interface PlaceContext {
  scarcity: Hand;
  income: Income;
  rates: Rates;
}

export function placeContext(view: BotView, seat: SeatId): PlaceContext {
  return {
    scarcity: scarcity(view),
    income: incomeOf(view, seat, { robber: 'ignored' }),
    rates: ratesOf(view, seat),
  };
}

export interface PlaceWorth {
  /** Ways to roll the numbers here, weighted by scarcity and by what the seat lacks. */
  cards: number;
  /** Resources the seat gets from nowhere else yet. */
  variety: number;
  /** Dice numbers that bring the seat nothing yet. */
  numbers: number;
  /** Cards (in ways of 36) that the harbour here would add by trading the seat's income; 0 without one. */
  harbour: number;
}

export function placeWorth(
  view: BotView,
  _seat: SeatId,
  vertex: VertexId,
  ctx: PlaceContext,
): PlaceWorth {
  const t = topologyOf(view.board);
  const { income } = ctx;
  const ways: Hand = { brick: 0, lumber: 0, wool: 0, grain: 0, ore: 0 };
  const numbers = new Set<number>();
  let cards = 0;
  for (const { resource, chance, ways: pips, token } of yieldsAt(view.board, vertex)) {
    const has = income.perRoll[resource] * 36;
    // Up to half as much again for a resource the seat has little or none of.
    const lack = 1 + 0.5 * Math.max(0, 1 - has / 5);
    cards += chance * pips * ctx.scarcity[resource] * lack;
    ways[resource] += chance * pips;
    if (token === null) continue;
    const known = RESOURCES.some((_, i) => (income.byRoll[(token - 2) * 5 + i] ?? 0) > 0);
    if (!known) numbers.add(token);
  }
  // A kind that is only possible here counts for as much as it is likely.
  const chances: Hand = { brick: 0, lumber: 0, wool: 0, grain: 0, ore: 0 };
  for (const y of yieldsAt(view.board, vertex))
    chances[y.resource] = 1 - (1 - chances[y.resource]) * (1 - y.chance);
  const variety = RESOURCES.reduce(
    (n, r) => n + (ways[r] > 0 && income.perRoll[r] === 0 ? chances[r] : 0),
    0,
  );

  let harbour = 0;
  const { generic, specific } = view.config.portRates;
  for (const hb of view.board.harbours) {
    if (t.edgeVertices[hb.edge]?.includes(vertex) !== true) continue;
    let gain = 0;
    for (const r of RESOURCES) {
      if (hb.kind !== 'generic' && hb.kind !== r) continue;
      const rate = hb.kind === 'generic' ? generic : specific;
      const traded = income.perRoll[r] * 36 + ways[r];
      gain += traded * Math.max(0, 1 / rate - 1 / ctx.rates[r]);
    }
    harbour = Math.max(harbour, gain);
  }
  return { cards, variety, numbers: numbers.size, harbour };
}
