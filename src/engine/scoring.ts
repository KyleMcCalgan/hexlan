import { topology } from './board/topology';
import type { EdgeId, SeatId, VertexId } from './ids';
import { PIECE_LIMITS, type GameState, type SeatState } from './types';

/** Victory points and awards (docs/03-game-engine/scoring-and-victory.md). */
export function awardPoints(state: GameState, seat: SeatId): number {
  let vp = 0;
  if (state.awards.longestRoad.holder === seat) vp += 2;
  if (state.awards.largestArmy.holder === seat) vp += 2;
  return vp;
}

export function publicVp(state: GameState, seat: SeatState): number {
  // A city returns its settlement piece to the supply, so settlements on the board need no adjustment.
  const settlements = PIECE_LIMITS.settlements - seat.remaining.settlements;
  return settlements + 2 * cities(seat) + awardPoints(state, seat.id);
}

function cities(seat: SeatState): number {
  return PIECE_LIMITS.cities - seat.remaining.cities;
}

export function hiddenVpCards(seat: SeatState): number {
  return seat.devCards.filter((c) => c.type === 'victory_point').length;
}

export function totalVp(state: GameState, seat: SeatState): number {
  return publicVp(state, seat) + hiddenVpCards(seat);
}

/**
 * Longest simple path of the seat's roads. A path may not pass THROUGH a vertex holding an
 * opponent's building; it may start or end there.
 */
export function longestRoadLength(state: GameState, seat: SeatId): number {
  const t = topology();
  const mine: EdgeId[] = Object.keys(state.pieces.roads)
    .filter((e) => state.pieces.roads[e] === seat)
    .sort();
  if (mine.length === 0) return 0;
  const byVertex: Record<VertexId, EdgeId[]> = {};
  for (const e of mine) {
    for (const v of t.edgeVertices[e] ?? []) (byVertex[v] ??= []).push(e);
  }
  const blocked = (v: VertexId): boolean => {
    const b = state.pieces.buildings[v];
    return b !== undefined && b.seat !== seat;
  };
  const used = new Set<EdgeId>();
  let best = 0;
  const walk = (at: VertexId, length: number): void => {
    best = Math.max(best, length);
    // Arriving at a vertex held by an opponent ends the path.
    if (length > 0 && blocked(at)) return;
    for (const e of byVertex[at] ?? []) {
      if (used.has(e)) continue;
      const [a, b] = t.edgeVertices[e] ?? ['', ''];
      const next = a === at ? b : a;
      used.add(e);
      walk(next, length + 1);
      used.delete(e);
    }
  };
  for (const v of Object.keys(byVertex).sort()) walk(v, 0);
  return best;
}

export interface LongestRoadUpdate {
  lengths: Partial<Record<SeatId, number>>;
  holder: SeatId | null;
  length: number;
}

/** Recomputes every seat's length and who holds the award (the rules of scoring-and-victory.md). */
export function resolveLongestRoad(state: GameState): LongestRoadUpdate {
  const lengths: Partial<Record<SeatId, number>> = {};
  for (const id of state.seatOrder) lengths[id] = longestRoadLength(state, id);
  const min = state.config.longestRoadMin;
  const qualifying = state.seatOrder.filter((id) => (lengths[id] ?? 0) >= min);
  const current = state.awards.longestRoad.holder;
  let holder: SeatId | null = null;
  if (qualifying.length > 0) {
    const top = Math.max(...qualifying.map((id) => lengths[id] ?? 0));
    const leaders = qualifying.filter((id) => (lengths[id] ?? 0) === top);
    if (leaders.length === 1) holder = leaders[0] ?? null;
    else if (current !== null && leaders.includes(current)) holder = current;
    else holder = null; // tied challengers: set aside
  }
  const length = holder === null ? 0 : (lengths[holder] ?? 0);
  return { lengths, holder, length };
}
