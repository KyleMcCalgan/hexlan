// Before the end: whether the points that are missing can be had in this turn, and the first step to them.
import {
  COSTS,
  RESOURCES,
  bankRate,
  legalCityVertices,
  legalRoadEdges,
  legalSettlementVertices,
  legalShipEdges,
  longestRoadLength,
  neutralsOf,
  type Action,
} from '../../engine';
import type { Position } from '../position';
import { tradeFor, lacked, type Cost, type Traded } from './cards';
import { newIsland } from './value';

interface Move {
  action: Action;
  cost: Cost;
  points: number;
  /** Only one of each group can be counted on together. */
  group: string;
}

/** The length the longest route would have with this road or ship as well. */
export function lengthWith(p: Position, kind: 'roads' | 'ships', edge: string): number {
  const { pieces, board } = p.view;
  const ways = { ...(kind === 'roads' ? pieces.roads : pieces.ships), [edge]: p.seat };
  return longestRoadLength({ board, pieces: { ...pieces, [kind]: ways } }, p.seat);
}

/** What a route needs to be the longest. */
export function lengthToBeat(p: Position): number {
  const { view, seat } = p;
  const { holder, length } = view.awards.longestRoad;
  const others =
    holder === null
      ? [
          ...view.seatOrder
            .filter((s) => s !== seat)
            .map((s) => view.seats[s]?.longestRoadLength ?? 0),
          ...neutralsOf(view).map((s) => longestRoadLength(view, s)),
        ]
      : [length];
  return Math.max(view.config.longestRoadMin, ...others.map((n) => n + 1));
}

export function knightTakesArmy(p: Position): boolean {
  const { holder, size } = p.view.awards.largestArmy;
  const mine = (p.view.seats[p.seat]?.playedKnights ?? 0) + 1;
  return (
    holder !== p.seat && mine >= p.view.config.largestArmyMin && (holder === null || mine > size)
  );
}

function moves(p: Position, beforeRoll: boolean): Move[] {
  const out: Move[] = [];
  for (const vertex of legalCityVertices(p.facts, p.seat))
    out.push({
      action: { type: 'BUILD_CITY', vertex },
      cost: COSTS.city,
      points: 1,
      group: vertex,
    });
  const island = p.view.config.seas === undefined ? 0 : 2;
  for (const vertex of legalSettlementVertices(p.facts, p.seat, false))
    out.push({
      action: { type: 'BUILD_SETTLEMENT', vertex },
      cost: COSTS.settlement,
      points: 1 + (newIsland(p, vertex) ? island : 0),
      group: 'settlement',
    });
  const knight = p.view.me?.devCards.some((c) => c.type === 'knight' && c.playable) === true;
  if (knight && !p.view.turn.devCardPlayedThisTurn && knightTakesArmy(p))
    out.push({ action: { type: 'PLAY_KNIGHT' }, cost: {}, points: 2, group: 'army' });
  // Before the roll nothing can be built, and the routes are work.
  if (!beforeRoll && p.view.awards.longestRoad.holder !== p.seat) {
    const need = lengthToBeat(p);
    for (const edge of legalRoadEdges(p.facts, p.seat))
      if (lengthWith(p, 'roads', edge) >= need)
        out.push({
          action: { type: 'BUILD_ROAD', edge },
          cost: COSTS.road,
          points: 2,
          group: 'route',
        });
    for (const edge of legalShipEdges(p.facts, p.seat))
      if (lengthWith(p, 'ships', edge) >= need)
        out.push({
          action: { type: 'BUILD_SHIP', edge },
          cost: COSTS.ship,
          points: 2,
          group: 'route',
        });
  }
  return out;
}

/** Whether the hand, with what the bank would give for the rest, pays for all of these. */
function affords(p: Position, costs: readonly Cost[]): boolean {
  const total: Record<string, number> = {};
  for (const cost of costs) for (const r of RESOURCES) total[r] = (total[r] ?? 0) + (cost[r] ?? 0);
  const missing = lacked(p.hand, total).length;
  const lots = RESOURCES.reduce(
    (n, r) =>
      n + Math.floor(Math.max(0, p.hand[r] - (total[r] ?? 0)) / bankRate(p.facts, p.seat, r)),
    0,
  );
  return missing <= lots && lacked(p.hand, total).every((r) => p.view.bankCounts[r] > 0);
}

/** The first step of two or fewer things that win the game now, or null. */
export function winningMove(p: Position, traded: Traded, beforeRoll: boolean): Action | null {
  const need = p.view.config.victoryTarget - (p.view.me?.totalVp ?? 0);
  if (need > 6) return null;
  const all = moves(p, beforeRoll).filter((m) => !beforeRoll || m.action.type === 'PLAY_KNIGHT');
  const sets: Move[][] = all.map((m) => [m]);
  all.forEach((a, i) => {
    for (const b of all.slice(i + 1)) if (a.group !== b.group) sets.push([a, b]);
  });
  for (const set of sets) {
    if (set.reduce((n, m) => n + m.points, 0) < need) continue;
    if (
      !affords(
        p,
        set.map((m) => m.cost),
      )
    )
      continue;
    const now = set.find((m) => lacked(p.hand, m.cost).length === 0);
    if (now !== undefined) return now.action;
    const first = set.find((m) => lacked(p.hand, m.cost).length > 0);
    const trade = first === undefined ? null : tradeFor(p, first.cost, traded);
    if (trade !== null) return trade;
  }
  return null;
}
