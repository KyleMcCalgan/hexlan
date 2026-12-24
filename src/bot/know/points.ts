// How far a seat is from winning, and where the missing points could still come from.
import type { SeatId } from '../../engine';
import type { BotView } from '../types';
import { largestArmyPlan, longestRoadPossible } from './awards';
import { reachOf } from './reach';
import { unseenCards } from './unseen';

export interface WaysToWin {
  /** Points now; for the own seat the hidden point cards too. */
  points: number;
  missing: number;
  /** The most points each source could still add. */
  houses: number;
  cities: number;
  longestRoad: number;
  largestArmy: number;
  cards: number;
  /** An upper bound of the points the seat could end up with. */
  reachable: number;
  /** Points of the target that houses and cities alone can never give (2 of 15 with 5 and 4). */
  beyondPieces: number;
}

export function waysToWin(view: BotView, seat: SeatId): WaysToWin {
  const own = view.forSeat === seat ? view.me : undefined;
  const pub = view.seats[seat];
  const points = own?.totalVp ?? pub?.publicVp ?? 0;
  const { victoryTarget, supplies } = view.config;
  const missing = Math.max(0, victoryTarget - points);
  const left = pub?.remaining ?? { roads: 0, settlements: 0, cities: 0 };

  const places = reachOf(view, seat).size;
  const standing = Object.values(view.pieces.buildings).filter(
    (b) => b.seat === seat && b.kind === 'settlement',
  ).length;
  // Each city gives a house piece back, and each new house can become a city.
  let houses = Math.min(places, left.settlements);
  let cities = Math.min(left.cities, standing + houses);
  for (;;) {
    const more = Math.min(places, left.settlements + cities);
    if (more <= houses) break;
    houses = more;
    cities = Math.min(left.cities, standing + houses);
  }

  const army = largestArmyPlan(view, seat);
  const longestRoad = longestRoadPossible(view, seat) ? 2 : 0;
  const largestArmy = army !== null && !army.hold ? 2 : 0;
  const unseen = unseenCards(view).counts.victory_point;
  // Another seat may hold point cards already.
  const open = view.devDeckCount + (own === undefined ? (pub?.devCardCount ?? 0) : 0);
  const cards = Math.min(unseen, open);
  return {
    points,
    missing,
    houses,
    cities,
    longestRoad,
    largestArmy,
    cards,
    reachable: points + houses + cities + longestRoad + largestArmy + cards,
    beyondPieces: Math.max(0, victoryTarget - supplies.settlements - 2 * supplies.cities),
  };
}
