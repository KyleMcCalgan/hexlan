// What could be done this turn: one goal, or two or three that can be paid together.
import {
  COSTS,
  RESOURCES,
  addHand,
  bankRate,
  factsOfView,
  roadIssue,
  settlementIssue,
  subHand,
  topologyOf,
  type Action,
  type Facts,
  type Hand,
  type SeatId,
} from '../../engine';
import type { BotView } from '../types';
import { costOf, houseGoals, type Goal } from './goals';
import { ratesOf, type Rates } from './income';
import { tradesFor } from './spend';

export interface TurnPlan {
  goals: Goal[];
  /** Trades and builds, in the order to take them. */
  actions: Action[];
  /** The hand afterwards. */
  left: Hand;
}

/** The bounds on the combinations: the cheapest goals to combine, and so many plans. */
const MOST_GOALS = 12;
const MOST_PLANS = 80;

interface Table {
  view: BotView;
  seat: SeatId;
  facts: Facts;
  rates: Rates;
  /** The corners of the goals that lie on a harbour. */
  harbours: ReadonlySet<string>;
}

function harbourCorners(view: BotView): Set<string> {
  const t = topologyOf(view.board);
  return new Set(view.board.harbours.flatMap((h) => t.edgeVertices[h.edge] ?? []));
}

const harbourHouse = (table: Table, goal: Goal): boolean =>
  goal.kind === 'settlement' && table.harbours.has(goal.at ?? '');

/** Harbour houses first (their rates serve the rest), cities before other houses (they give a house back). */
function ordered(table: Table, goals: readonly Goal[]): Goal[] {
  const houses = table.view.seats[table.seat]?.remaining.settlements ?? 0;
  const rank = (g: Goal) => {
    if (g.kind === 'city') return houses > 0 ? 1 : 0;
    if (g.kind === 'settlement') return harbourHouse(table, g) ? (houses > 0 ? 0 : 1) : 2;
    return g.kind === 'longestRoad' ? 3 : 4;
  };
  return [...goals].sort((a, b) => rank(a) - rank(b));
}

/** Goes through the goals one after the other on a supposed board; null when one cannot be done. */
function attempt(table: Table, hand: Hand, goals: readonly Goal[]): TurnPlan | null {
  const { view, seat } = table;
  const pieces = {
    roads: { ...view.pieces.roads },
    buildings: { ...view.pieces.buildings },
  };
  const own = view.seats[seat];
  const left = { ...(own?.remaining ?? { roads: 0, settlements: 0, cities: 0 }) };
  const facts: Facts = { ...table.facts, pieces, remaining: () => left };
  const list = ordered(table, goals);
  // A road that an earlier goal of the set has laid is not paid again.
  const laid = new Set<string>();
  const roadsOf = list.map((g) => g.roads.filter((e) => !laid.has(e) && !!laid.add(e)));
  const costs = list.map((g, i) =>
    g.kind === 'city' || g.kind === 'devCard' || g.kind === 'largestArmy'
      ? g.cost
      : costOf(roadsOf[i]?.length ?? 0, g.kind === 'settlement' ? COSTS.settlement : {}),
  );

  let now = hand;
  let bank = view.bankCounts;
  let rates = table.rates;
  const actions: Action[] = [];
  for (const [i, goal] of list.entries()) {
    const cost = costs[i] ?? costOf(0, {});
    const later = costs.slice(i + 1).reduce((sum, c) => addHand(sum, c), costOf(0, {}));
    const trades = tradesFor(now, cost, rates, bank, later);
    if (trades === null) return null;
    for (const trade of trades) {
      now = addHand(subHand(now, { [trade.give]: trade.giveCount }), { [trade.take]: 1 });
      bank = subHand(addHand(bank, { [trade.give]: trade.giveCount }), { [trade.take]: 1 });
      actions.push(trade);
    }
    now = subHand(now, cost);
    bank = addHand(bank, cost);
    for (const edge of roadsOf[i] ?? []) {
      if (roadIssue(facts, seat, edge, null) !== null) return null;
      pieces.roads[edge] = seat;
      left.roads -= 1;
      actions.push({ type: 'BUILD_ROAD', edge });
    }
    const at = goal.at ?? '';
    if (goal.kind === 'settlement') {
      if (settlementIssue(facts, seat, at, false) !== null) return null;
      pieces.buildings[at] = { seat, kind: 'settlement' };
      left.settlements -= 1;
      actions.push({ type: 'BUILD_SETTLEMENT', vertex: at });
      // The only build that can change what the next trades cost.
      if (harbourHouse(table, goal))
        rates = Object.fromEntries(RESOURCES.map((r) => [r, bankRate(facts, seat, r)])) as Rates;
    } else if (goal.kind === 'city') {
      if (left.cities <= 0 || pieces.buildings[at]?.kind !== 'settlement') return null;
      pieces.buildings[at] = { seat, kind: 'city' };
      left.cities -= 1;
      left.settlements += 1;
      actions.push({ type: 'BUILD_CITY', vertex: at });
    } else if (goal.kind === 'devCard') {
      if (view.devDeckCount <= 0) return null;
      actions.push({ type: 'BUY_DEV_CARD' });
    }
  }
  return actions.length === 0 ? null : { goals: list, actions, left: now };
}

/** A quick no: even at the best rates these goals could give, the cards are not enough. */
function hopeless(table: Table, hand: Hand, goals: readonly Goal[]): boolean {
  const harbour = goals.some((g) => harbourHouse(table, g));
  const { generic, specific } = table.view.config.portRates;
  // Shared roads make a set cheaper than the sum of its goals, so take the dearest road part once.
  const roads = new Set(goals.flatMap((g) => g.roads)).size;
  let total = costOf(roads, {});
  for (const g of goals) total = addHand(total, subHand(g.cost, costOf(g.roads.length, {})));
  let missing = 0;
  let lots = 0;
  for (const r of RESOURCES) {
    const spare = hand[r] - total[r];
    const rate = harbour ? Math.min(table.rates[r], generic, specific) : table.rates[r];
    if (spare < 0) missing -= spare;
    else lots += Math.floor(spare / rate);
  }
  return lots < missing;
}

/** Largest Army is not a thing of one turn: buying a card is the devCard goal. */
export function turnPlans(
  view: BotView,
  seat: SeatId,
  hand: Hand,
  goals: readonly Goal[],
): TurnPlan[] {
  const table: Table = {
    view,
    seat,
    facts: factsOfView(view),
    rates: ratesOf(view, seat),
    harbours: harbourCorners(view),
  };
  const usable = goals.filter((g) => g.kind !== 'largestArmy');
  // With every house on the board, a city first gives one back.
  if (view.seats[seat]?.remaining.settlements === 0 && usable.some((g) => g.kind === 'city'))
    usable.push(...houseGoals(view, seat));
  const size = (g: Goal) => RESOURCES.reduce((n, r) => n + g.cost[r], 0);
  usable.sort((a, b) => size(a) - size(b));

  const out: TurnPlan[] = [];
  const grow = (from: readonly Goal[], chosen: Goal[], start: number, count: number): void => {
    if (chosen.length === count) {
      if (out.length >= MOST_PLANS || hopeless(table, hand, chosen)) return;
      const plan = attempt(table, hand, chosen);
      if (plan !== null) out.push(plan);
      return;
    }
    for (const [i, goal] of from.entries())
      if (i >= start) grow(from, [...chosen, goal], i + 1, count);
  };
  grow(usable, [], 0, 1);
  // Sets are made of goals that could be paid at all, at the best rates any of the goals could bring.
  const best = usable.some((g) => harbourHouse(table, g));
  const pool = usable.filter((g) => best || !hopeless(table, hand, [g])).slice(0, MOST_GOALS);
  // The city that such a house depends on must not fall out of a full list.
  const city = usable.find((g) => g.kind === 'city');
  if (city !== undefined && !pool.includes(city)) pool.push(city);
  for (const count of [2, 3]) grow(pool, [], 0, count);
  return out;
}
