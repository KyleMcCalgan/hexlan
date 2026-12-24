// What it takes to win, or to keep, Longest Road and Largest Army.
import type { EdgeId, SeatId } from '../../engine';
import type { BotView } from '../types';
import { MOST_NEW, roadsForLength } from './trail';
import { unseenCards } from './unseen';

export interface RoadPlan {
  roads: EdgeId[];
  /** True when the seat holds the award and this only makes it safer. */
  hold: boolean;
}

/** The length that takes the award, or that makes a held one safer. */
function wantedLength(view: BotView, seat: SeatId): number | null {
  const mine = view.seats[seat]?.longestRoadLength ?? 0;
  const theirs = Math.max(
    0,
    ...view.seatOrder.filter((s) => s !== seat).map((s) => view.seats[s]?.longestRoadLength ?? 0),
  );
  if (view.awards.longestRoad.holder !== seat)
    return Math.max(view.config.longestRoadMin, theirs + 1);
  // Held and nobody near: nothing to do.
  return theirs < mine - 2 ? null : mine + 1;
}

/** Whether the award could still come to a seat that does not hold it: never says no too early. */
export function longestRoadPossible(view: BotView, seat: SeatId): boolean {
  if (view.awards.longestRoad.holder === seat) return false;
  if (longestRoadPlan(view, seat) !== null) return true;
  // The plan looks only a few roads ahead; with more in the supply, count pieces.
  const left = view.seats[seat]?.remaining.roads ?? 0;
  const built = view.config.supplies.roads - left;
  return left > MOST_NEW && (wantedLength(view, seat) ?? 0) <= built + left;
}

export function longestRoadPlan(view: BotView, seat: SeatId): RoadPlan | null {
  const target = wantedLength(view, seat);
  if (target === null) return null;
  const roads = roadsForLength(view, seat, target);
  return roads === null ? null : { roads, hold: view.awards.longestRoad.holder === seat };
}

export interface ArmyPlan {
  /** Knights still to be played. */
  knights: number;
  /** Development cards still to be bought, on average; 0 when the knights are in hand. */
  cards: number;
  hold: boolean;
}

export function largestArmyPlan(view: BotView, seat: SeatId): ArmyPlan | null {
  const mine = view.seats[seat]?.playedKnights ?? 0;
  const theirs = Math.max(
    0,
    ...view.seatOrder.filter((s) => s !== seat).map((s) => view.seats[s]?.playedKnights ?? 0),
  );
  const hold = view.awards.largestArmy.holder === seat;
  if (hold && theirs < mine - 1) return null;
  const target = hold ? mine + 1 : Math.max(view.config.largestArmyMin, theirs + 1);
  const knights = target - mine;
  const held =
    view.forSeat === seat
      ? (view.me?.devCards.filter((c) => c.type === 'knight' && !c.played).length ?? 0)
      : 0;
  const buy = Math.max(0, knights - held);
  if (buy === 0) return { knights, cards: 0, hold };
  const unseen = unseenCards(view);
  // Another seat may hold knights already.
  const hidden = view.forSeat === seat ? 0 : (view.seats[seat]?.devCardCount ?? 0);
  if (unseen.counts.knight < buy || view.devDeckCount + hidden < buy) return null;
  return { knights, cards: Math.min(view.devDeckCount, buy / unseen.chance.knight), hold };
}
