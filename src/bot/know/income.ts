// What a seat can expect from the dice: cards per number and resource, and its bank and harbour rates.
import {
  RESOURCES,
  bankRate,
  factsOfView,
  type Hand,
  type Resource,
  type SeatId,
  type VertexId,
} from '../../engine';
import type { BotView } from '../types';
import { yieldsAt } from './land';

export interface Income {
  /** Cards for dice number n (2..12) and resource i of RESOURCES, at `(n - 2) * 5 + i`. */
  byRoll: Int32Array;
  /** Expected cards of each resource per roll. */
  perRoll: Hand;
  /** Whether the hex under the robber gives nothing here. */
  robber: 'counts' | 'ignored';
}

export type Rates = Record<Resource, number>;

function addAt(income: Income, view: BotView, vertex: VertexId, cards: number): void {
  for (const { hex, resource, chance, ways, token } of yieldsAt(view.board, vertex)) {
    if (income.robber === 'counts' && hex === view.robberHex) continue;
    income.perRoll[resource] += (cards * chance * ways) / 36;
    if (token === null) continue;
    const at = (token - 2) * 5 + RESOURCES.indexOf(resource);
    income.byRoll[at] = (income.byRoll[at] ?? 0) + cards;
  }
}

/** Bank shortages are left out: they cannot be foreseen. */
export function incomeOf(
  view: BotView,
  seat: SeatId,
  options: { robber: Income['robber'] },
): Income {
  const income: Income = {
    byRoll: new Int32Array(55),
    perRoll: { brick: 0, lumber: 0, wool: 0, grain: 0, ore: 0 },
    robber: options.robber,
  };
  for (const [vertex, b] of Object.entries(view.pieces.buildings)) {
    if (b.seat === seat) addAt(income, view, vertex, b.kind === 'city' ? 2 : 1);
  }
  return income;
}

/** The income with one more card per roll of this corner: a new house, or a house made a city. */
export function withBuilding(income: Income, view: BotView, vertex: VertexId, extra = 1): Income {
  const out = {
    byRoll: income.byRoll.slice(),
    perRoll: { ...income.perRoll },
    robber: income.robber,
  };
  addAt(out, view, vertex, extra);
  return out;
}

export function ratesOf(view: BotView, seat: SeatId): Rates {
  const facts = factsOfView(view);
  return Object.fromEntries(RESOURCES.map((r) => [r, bankRate(facts, seat, r)])) as Rates;
}
