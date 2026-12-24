// What a corner is worth, in its parts. The levels weigh the parts themselves.
import {
  RESOURCES,
  TERRAIN_RESOURCE,
  topologyOf,
  type Hand,
  type SeatId,
  type VertexId,
} from '../../engine';
import { pips } from '../shared';
import type { BotView } from '../types';
import { incomeOf, ratesOf, type Income, type Rates } from './income';

/** How rare each resource is here: 1 is average, more is rarer (0.5 to 2.5). */
export function scarcity(view: BotView): Hand {
  const ways: Hand = { brick: 0, lumber: 0, wool: 0, grain: 0, ore: 0 };
  for (const cell of Object.values(view.board.hexes)) {
    const resource = TERRAIN_RESOURCE[cell.terrain];
    if (resource !== null) ways[resource] += pips(cell.token);
  }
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
  for (const h of t.vertexHexes[vertex] ?? []) {
    const cell = view.board.hexes[h];
    const resource = cell === undefined ? null : TERRAIN_RESOURCE[cell.terrain];
    if (cell === undefined || cell.token === null || resource === null) continue;
    const has = income.perRoll[resource] * 36;
    // Up to half as much again for a resource the seat has little or none of.
    const lack = 1 + 0.5 * Math.max(0, 1 - has / 5);
    cards += pips(cell.token) * ctx.scarcity[resource] * lack;
    ways[resource] += pips(cell.token);
    const known = RESOURCES.some(
      (_, i) => (income.byRoll[((cell.token ?? 2) - 2) * 5 + i] ?? 0) > 0,
    );
    if (!known) numbers.add(cell.token);
  }
  const variety = RESOURCES.filter((r) => ways[r] > 0 && income.perRoll[r] === 0).length;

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
