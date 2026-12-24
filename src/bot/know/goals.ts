// Everything a seat could work towards, with its cost.
import {
  COSTS,
  addHand,
  emptyHand,
  type EdgeId,
  type Hand,
  type SeatId,
  type VertexId,
} from '../../engine';
import type { BotView } from '../types';
import { largestArmyPlan, longestRoadPlan } from './awards';
import { reachOf } from './reach';

export type GoalKind = 'city' | 'settlement' | 'devCard' | 'longestRoad' | 'largestArmy';

export interface Goal {
  kind: GoalKind;
  /** The corner of a house or city. */
  at: VertexId | null;
  /** Roads to build first, in order. */
  roads: EdgeId[];
  cost: Hand;
  /** Points it brings: 0 for a card, and for making a held award safer. */
  points: number;
  pieces: { roads: number; settlements: number; cities: number };
  /** Largest Army only: knights still to play, and cards still to buy on average. */
  army?: { knights: number; cards: number };
}

/** A house further off than this is only listed when there is none nearer. */
const FAR = 4;

export function costOf(roads: number, base: Partial<Hand>): Hand {
  return addHand(addHand(emptyHand(), base), {
    brick: roads * COSTS.road.brick,
    lumber: roads * COSTS.road.lumber,
  });
}

/** The houses that could be built, whether or not a house piece is left. */
export function houseGoals(view: BotView, seat: SeatId): Goal[] {
  const reach = [...reachOf(view, seat)];
  const near = Math.max(FAR, Math.min(...reach.map(([, way]) => way.roads)));
  return reach
    .filter(([, way]) => way.roads <= near)
    .map(([at, way]) => ({
      kind: 'settlement',
      at,
      roads: way.path,
      cost: costOf(way.roads, COSTS.settlement),
      points: 1,
      pieces: { roads: way.roads, settlements: 1, cities: 0 },
    }));
}

function cityGoals(view: BotView, seat: SeatId): Goal[] {
  if ((view.seats[seat]?.remaining.cities ?? 0) <= 0) return [];
  return Object.entries(view.pieces.buildings)
    .filter(([, b]) => b.seat === seat && b.kind === 'settlement')
    .map(([at]) => ({
      kind: 'city',
      at,
      roads: [],
      cost: costOf(0, COSTS.city),
      points: 1,
      pieces: { roads: 0, settlements: 0, cities: 1 },
    }));
}

export function goalsOf(view: BotView, seat: SeatId): Goal[] {
  const out = cityGoals(view, seat);
  if ((view.seats[seat]?.remaining.settlements ?? 0) > 0) out.push(...houseGoals(view, seat));
  const none = { roads: 0, settlements: 0, cities: 0 };
  if (view.devDeckCount > 0) {
    const cost = costOf(0, COSTS.devCard);
    out.push({ kind: 'devCard', at: null, roads: [], cost, points: 0, pieces: none });
  }
  const road = longestRoadPlan(view, seat);
  if (road !== null) {
    out.push({
      kind: 'longestRoad',
      at: null,
      roads: road.roads,
      cost: costOf(road.roads.length, {}),
      points: road.hold ? 0 : 2,
      pieces: { ...none, roads: road.roads.length },
    });
  }
  const army = largestArmyPlan(view, seat);
  if (army !== null) {
    const bought = Math.ceil(army.cards);
    out.push({
      kind: 'largestArmy',
      at: null,
      roads: [],
      cost: costOf(0, {
        ore: bought * COSTS.devCard.ore,
        wool: bought * COSTS.devCard.wool,
        grain: bought * COSTS.devCard.grain,
      }),
      points: army.hold ? 0 : 2,
      pieces: none,
      army: { knights: army.knights, cards: army.cards },
    });
  }
  return out;
}
