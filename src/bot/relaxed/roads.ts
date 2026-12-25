// Where its roads go: to a good open place, leaving alone what the other player is about to take.
import { legalRoadEdges, legalSettlementVertices, type EdgeId } from '../../engine';
import { reachOf } from '../know/reach';
import { spotValue, type Position } from '../position';
import { best } from '../shared';
import type { RelaxedWeights } from './weights';

/** The first road towards the place it likes, or null when none can be reached. */
export function openRoad(p: Position, w: RelaxedWeights): EdgeId | null {
  if ((p.view.seats[p.seat]?.remaining.settlements ?? 0) <= 0) return null;
  const theirs = p.view.seatOrder.filter((s) => s !== p.seat).map((s) => reachOf(p.view, s));
  const places = [...reachOf(p.view, p.seat)].filter(([, way]) => way.roads > 0);
  const found = best(
    places,
    ([at, way]) => {
      const contested = theirs.some((reach) => (reach.get(at)?.roads ?? Infinity) <= way.roads);
      return spotValue(p, at) - w.roadPrice * way.roads - (contested ? w.contested : 0);
    },
    p.random,
  );
  return found?.[1].path[0] ?? null;
}

/** Whether a house could stand somewhere now, so that no road is needed. */
export function placeWaiting(p: Position): boolean {
  return legalSettlementVertices(p.facts, p.seat, false).length > 0;
}

export function freeRoad(p: Position, w: RelaxedWeights): EdgeId | null {
  return openRoad(p, w) ?? best(legalRoadEdges(p.facts, p.seat), () => 0, p.random);
}
