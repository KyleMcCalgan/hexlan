// The development cards: when they are of use now, without much thought.
import { RESOURCES, topologyOf, type Action, type DevCardType, type Resource } from '../../engine';
import { incomeOf } from '../know/income';
import type { Position } from '../position';
import { best } from '../shared';
import { openRoad, placeWaiting } from './roads';
import { wishes } from './wishes';
import type { RelaxedWeights } from './weights';

export function mayPlay(p: Position, type: DevCardType): boolean {
  return (
    !p.view.turn.devCardPlayedThisTurn &&
    (p.view.me?.devCards.some((c) => c.type === type && c.playable) ?? false)
  );
}

export function robbed(p: Position): boolean {
  const corners = topologyOf(p.view.board).hexVertices[p.view.robberHex ?? ''] ?? [];
  return corners.some((v) => p.view.pieces.buildings[v]?.seat === p.seat);
}

/** The cards that would pay for one of these at once, or null. */
function plenty(p: Position): Action | null {
  const bank = p.view.bankCounts;
  for (const cost of wishes(p)) {
    const missing = RESOURCES.flatMap((r) =>
      Array<Resource>(Math.max(0, (cost[r] ?? 0) - p.hand[r])).fill(r),
    );
    const [first, second] = missing;
    if (first === undefined || missing.length > 2) continue;
    const other = second ?? RESOURCES.find((r) => bank[r] > (r === first ? 1 : 0)) ?? first;
    if (bank[first] >= (first === other ? 2 : 1) && bank[other] >= 1)
      return { type: 'PLAY_YEAR_OF_PLENTY', take: [first, other] };
  }
  return null;
}

/** Only on a full hand of the other player, and for what their tiles bring most; nothing is counted. */
function monopoly(p: Position, w: RelaxedWeights): Action | null {
  const others = p.view.seatOrder.filter((s) => s !== p.seat);
  if (!others.some((s) => (p.view.seats[s]?.handCount ?? 0) >= w.monopolyHand)) return null;
  const incomes = others.map((s) => incomeOf(p.view, s, { robber: 'ignored' }).perRoll);
  const lacked = new Set(
    wishes(p).flatMap((cost) => RESOURCES.filter((r) => (cost[r] ?? 0) > p.hand[r])),
  );
  const resource = best(
    RESOURCES,
    (r) => incomes.reduce((n, i) => n + i[r], 0) * (lacked.has(r) ? 2 : 1),
    p.random,
  );
  return resource === null ? null : { type: 'PLAY_MONOPOLY', resource };
}

export function playCard(p: Position, w: RelaxedWeights): Action | null {
  const knights = p.view.me?.devCards.filter((c) => c.type === 'knight' && !c.played).length ?? 0;
  if (mayPlay(p, 'knight') && (robbed(p) || knights >= w.knightsHeld))
    return { type: 'PLAY_KNIGHT' };
  if (mayPlay(p, 'road_building') && !placeWaiting(p) && openRoad(p, w) !== null)
    return { type: 'PLAY_ROAD_BUILDING' };
  const two = mayPlay(p, 'year_of_plenty') ? plenty(p) : null;
  if (two !== null) return two;
  return mayPlay(p, 'monopoly') ? monopoly(p, w) : null;
}
