// What it would build if it could pay: houses first.
import { COSTS, legalCityVertices, type Hand } from '../../engine';
import type { Position } from '../position';
import { placeWaiting } from './roads';

export function wishes(p: Position): Partial<Hand>[] {
  const out: Partial<Hand>[] = [];
  const left = p.view.seats[p.seat]?.remaining;
  if (placeWaiting(p)) out.push(COSTS.settlement);
  if (legalCityVertices(p.facts, p.seat).length > 0) out.push(COSTS.city);
  if (!placeWaiting(p) && (left?.settlements ?? 0) > 0 && (left?.roads ?? 0) > 0)
    out.push(COSTS.road);
  if (p.view.devDeckCount > 0) out.push(COSTS.devCard);
  return out;
}
