import { topologyOf, type Ground } from './board/topology';
import { neutralsOf } from './duel/seats';
import type { EdgeId, SeatId } from './ids';
import type { GameState, SeatState } from './types';

/** Victory points and awards (docs/03-game-engine/scoring-and-victory.md). */
export function awardPoints(state: GameState, seat: SeatId): number {
  let vp = 0;
  if (state.awards.longestRoad.holder === seat) vp += 2;
  if (state.awards.largestArmy.holder === seat) vp += 2;
  return vp;
}

/** Points that no piece on the board and no award stands for. */
export const bonusPoints = (seat: SeatState): number =>
  Object.values(seat.bonusVp ?? {}).reduce((sum, n) => sum + n, 0);

export function publicVp(state: GameState, seat: SeatState): number {
  // A city returns its settlement piece to the supply, so settlements on the board need no adjustment.
  const { supplies } = state.config;
  const settlements = supplies.settlements - seat.remaining.settlements;
  const cities = supplies.cities - seat.remaining.cities;
  return settlements + 2 * cities + awardPoints(state, seat.id) + bonusPoints(seat);
}

export function hiddenVpCards(seat: SeatState): number {
  return seat.devCards.filter((c) => c.type === 'victory_point').length;
}

export function totalVp(state: GameState, seat: SeatState): number {
  return publicVp(state, seat) + hiddenVpCards(seat);
}

export interface RoadNetwork {
  /** The roads that meet at each corner, by their place in the list. */
  at: number[][];
  /** The two corners of each road. */
  ends: [number, number][];
}

/** What the length of a road depends on; a view has it too. */
export type RoadFacts = Pick<GameState, 'pieces'> & {
  board: Ground;
};

/** The roads and ships of a seat. */
export function waysOf({ pieces }: RoadFacts, seat: SeatId): EdgeId[] {
  const own = (ways: Readonly<Record<EdgeId, SeatId>>) =>
    Object.keys(ways).filter((e) => ways[e] === seat);
  return pieces.ships === undefined
    ? own(pieces.roads)
    : [...own(pieces.roads), ...own(pieces.ships)];
}

/**
 * How these roads and ships of a seat hang together. Roads that meet at an opponent's building do not, and a road and a
 * ship only do at a building of their owner.
 */
export function roadNetwork(state: RoadFacts, seat: SeatId, mine: readonly EdgeId[]): RoadNetwork {
  const t = topologyOf(state.board);
  const corners = new Map<string, number>();
  const at: number[][] = [];
  const ends = mine.map((e, road): [number, number] => {
    const [a, b] = (t.edgeVertices[e] ?? []).map((v) => {
      const building = state.pieces.buildings[v];
      // There each road gets a corner of its own.
      const name =
        building !== undefined && building.seat !== seat
          ? `${v} ${road}`
          : building === undefined && state.pieces.ships?.[e] !== undefined
            ? `${v} ship`
            : v;
      const corner = corners.get(name) ?? at.length;
      if (corner === at.length) {
        corners.set(name, corner);
        at.push([]);
      }
      at[corner]?.push(road);
      return corner;
    });
    return [a ?? 0, b ?? 0];
  });
  return { at, ends };
}

/**
 * Longest simple path of the seat's roads. A path may not pass THROUGH a vertex holding an
 * opponent's building; it may start or end there.
 *
 * Tries every path, but stops as soon as none can be longer: a path uses an even number of the roads at every corner
 * except its two ends, so of all other corners with an odd number each leaves one road out. With up to 50 roads for
 * each player (D-084) that matters.
 */
export function longestRoadLength(state: RoadFacts, seat: SeatId): number {
  const mine = waysOf(state, seat);
  const { at, ends } = roadNetwork(state, seat, mine);
  const odd = at.filter((roads) => roads.length % 2 === 1).length;
  const most = mine.length - Math.max(0, (odd - 2) / 2);
  const used = mine.map(() => false);
  let best = 0;
  const walk = (corner: number, length: number): void => {
    if (length > best) best = length;
    for (const road of at[corner] ?? []) {
      if (used[road] === true) continue;
      if (best >= most) return;
      const [a, b] = ends[road] ?? [0, 0];
      used[road] = true;
      walk(a === corner ? b : a, length + 1);
      used[road] = false;
    }
  };
  at.forEach((_, corner) => {
    walk(corner, 0);
  });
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
  // A neutral colour can have the longest route as well.
  const ids = [...state.seatOrder, ...neutralsOf(state)];
  for (const id of ids) lengths[id] = longestRoadLength(state, id);
  const min = state.config.longestRoadMin;
  const qualifying = ids.filter((id) => (lengths[id] ?? 0) >= min);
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
