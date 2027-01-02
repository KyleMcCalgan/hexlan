// What a seat has in a supposed state, as a number: income, room, cards and how near they are to the next build.
import { handTotal, topologyOf, type Hand, type SeatId } from '../../engine';
import { reachOf } from '../know/reach';
import { PRICE, cornersOf, vecOf, zero, type Vec } from './board';
import { rollsFor } from './time';
import { pointsOf, ratesIn, type World } from './world';
import type { Weights } from './weights';

// Supposed states share their pieces unless something was built: what depends on them is worked out once.
const reaches = new WeakMap<object, Map<string, ReturnType<typeof reachOf>>>();

function reachIn(world: World, seat: SeatId): ReturnType<typeof reachOf> {
  const { pieces } = world.view;
  let found = reaches.get(pieces);
  if (found === undefined)
    reaches.set(pieces, (found = new Map<string, ReturnType<typeof reachOf>>()));
  const key = `${seat}|${world.view.seats[seat]?.remaining.roads}`;
  let reach = found.get(key);
  if (reach === undefined) found.set(key, (reach = reachOf(world.view, seat)));
  return reach;
}

/** Income with the hex under the robber left out, and whether any house could become a city. */
function incomeIn(world: World, seat: SeatId): { income: Vec; houses: number } {
  const corners = cornersOf(world.view.board);
  const income = zero();
  let houses = 0;
  for (const [vertex, b] of Object.entries(world.view.pieces.buildings)) {
    if (b.seat !== seat) continue;
    if (b.kind === 'settlement') houses += 1;
    for (const { hex, resource, cards } of corners.get(vertex)?.hexes ?? []) {
      // The robber moves on after a while, so a part of what it covers still counts.
      const worth = hex === world.view.robberHex ? cards * 0.3 : cards;
      income[resource] = (income[resource] ?? 0) + (b.kind === 'city' ? 2 : 1) * worth;
    }
  }
  return { income, houses };
}

/** The share of a cost that the hand covers, spare cards traded. */
function near(hand: Vec, rates: Vec, cost: Vec): number {
  let short = 0;
  let lots = 0;
  let size = 0;
  for (let r = 0; r < 5; r += 1) {
    const spare = (hand[r] ?? 0) - (cost[r] ?? 0);
    size += cost[r] ?? 0;
    if (spare < 0) short -= spare;
    else lots += Math.floor(spare / (rates[r] ?? 4));
  }
  const share = 1 - Math.max(0, short - lots) / size;
  return share * share;
}

/** The best income of a place at 0, 1 and 2 roads; the second best at 0 counts half. */
function room(world: World, seat: SeatId): [number, number, number] {
  const corners = cornersOf(world.view.board);
  const out: [number, number, number] = [0, 0, 0];
  if ((world.view.seats[seat]?.remaining.settlements ?? 0) <= 0) return out;
  let second = 0;
  for (const [at, way] of reachIn(world, seat)) {
    if (way.roads > 2) continue;
    const corner = corners.get(at);
    const total = (corner?.total ?? 0) + (corner?.harbour === null ? 0 : 0.04);
    const slot = way.roads as 0 | 1 | 2;
    if (total > out[slot]) {
      if (slot === 0) second = out[0];
      out[slot] = total;
    } else if (slot === 0 && total > second) second = total;
  }
  out[0] += second / 2;
  return out;
}

/** Whether the robber stands on a tile the seat builds on. */
function robbed(world: World, seat: SeatId): boolean {
  const corners = topologyOf(world.view.board).hexVertices[world.view.robberHex ?? ''] ?? [];
  return corners.some((v) => world.view.pieces.buildings[v]?.seat === seat);
}

export function valueOf(world: World, seat: SeatId, w: Weights): number {
  const { view } = world;
  const { config } = view;
  const { income, houses } = incomeIn(world, seat);
  const rates = ratesIn(world, seat);
  const hand: Hand = world.hands[seat] ?? { brick: 0, lumber: 0, wool: 0, grain: 0, ore: 0 };
  const cards = handTotal(hand);
  const vec = vecOf(hand);
  const per = [w.brick, w.lumber, w.wool, w.grain, w.ore];
  const best = Math.min(config.portRates.generic, config.portRates.specific);

  let value = w.point * pointsOf(world, seat);
  for (let r = 0; r < 5; r += 1) {
    const got = income[r] ?? 0;
    value += (per[r] ?? 0) * got + w.variety * Math.min(1, got * 12);
    value += w.harbour * got * Math.max(0, 4 - Math.max(best, rates[r] ?? 4));
  }
  const [brick = 0, lumber = 0, wool = 0, grain = 0, ore = 0] = income;
  value += w.pairRoad * Math.min(brick, lumber) + w.pairCity * Math.min(grain, ore);
  value += w.pairCard * Math.min(wool, grain, ore);
  value += w.upgrade * Math.min(houses, view.seats[seat]?.remaining.cities ?? 0);
  const [now, one, two] = room(world, seat);
  if ((view.seats[seat]?.remaining.settlements ?? 0) > 0) {
    let spots = 0;
    for (const way of reachIn(world, seat).values()) if (way.roads <= 1) spots += 1;
    value += w.spots * Math.min(3, spots);
  }
  value += w.reach0 * now + w.reach1 * one + w.reach2 * two;

  const length = view.seats[seat]?.longestRoadLength ?? 0;
  const built = config.supplies.roads - (view.seats[seat]?.remaining.roads ?? 0);
  // Roads of a supposed state are longer by at most what was added.
  const grown = built - (world.base[seat] ?? built);
  value += w.road * Math.min(length + grown, config.longestRoadMin + 3);
  let rival = 0;
  for (const other of view.seatOrder)
    if (other !== seat) rival = Math.max(rival, view.seats[other]?.longestRoadLength ?? 0);
  value += w.roadLead * Math.max(0, Math.min(2, length + grown - rival));
  value += w.army * Math.min(world.played[seat] ?? 0, config.largestArmyMin + 2);
  value += w.knight * Math.min(world.held[seat] ?? 0, 3) + w.card * (world.extra[seat] ?? 0);

  if ((world.held[seat] ?? 0) >= 0.9 && robbed(world, seat)) value += w.rescue;

  value += w.hand * Math.min(cards, config.discardLimit);
  value += w.over * Math.max(0, cards - config.discardLimit);
  const left = view.seats[seat]?.remaining;
  if ((left?.cities ?? 0) > 0 && houses > 0) value += w.nearCity * near(vec, rates, PRICE.city);
  if ((left?.settlements ?? 0) > 0) {
    if (now > 0) value += w.nearHouse * near(vec, rates, PRICE.settlement);
    else if ((left?.roads ?? 0) > 0) value += w.nearRoad * near(vec, rates, PRICE.road);
  }
  if (world.cardsLeft > 0) value += w.nearCard * near(vec, rates, PRICE.devCard);
  // How soon the next things can be had, from cards and income together: 1 now, towards 0 when far off.
  const soon = (cost: Vec) => 1 / (1 + rollsFor(vec, income, rates, cost) / 6);
  if ((left?.cities ?? 0) > 0 && houses > 0) value += w.soonCity * soon(PRICE.city);
  if ((left?.settlements ?? 0) > 0) {
    let roads = Infinity;
    for (const way of reachIn(world, seat).values()) roads = Math.min(roads, way.roads);
    if (roads <= (left?.roads ?? 0))
      value += w.soonHouse * soon(PRICE.settlement.map((n, r) => n + roads * (PRICE.road[r] ?? 0)));
  }
  if (world.cardsLeft > 0) value += w.soonCard * soon(PRICE.devCard);

  // Towards the end, income matters less and other things more.
  const late = Math.min(1, pointsOf(world, seat) / config.victoryTarget) ** 2;
  let all = 0;
  for (const got of income) all += got;
  value += late * (w.lateIncome * all + w.lateCard * Math.min(cards, config.discardLimit));
  value += late * w.lateDev * ((world.held[seat] ?? 0) + (world.extra[seat] ?? 0));
  value += late * w.lateArmy * Math.min(world.played[seat] ?? 0, config.largestArmyMin + 2);
  value += late * w.lateRoad * Math.min(length + grown, config.longestRoadMin + 3);
  return value;
}
