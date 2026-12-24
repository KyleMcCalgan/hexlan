import {
  longestRoadLength,
  legalRoadEdges,
  settlementIssue,
  topologyOf,
  totalVp,
  type GameState,
  type SeatId,
  type SeatState,
  type VertexId,
} from '../../src/engine';

/**
 * Can nobody win any more (docs/06-application-features/playing-against-the-computer.md, "Stuck games")? On the safe
 * side: everything is assumed payable, so a stuck game may be missed but one that can be won is never reported.
 */
export function isStuck(state: GameState): boolean {
  const { phase } = state.turn;
  if (phase === 'SETUP' || phase === 'GAME_OVER') return false;
  if (state.devDeck.length > 0) return false;
  return state.seatOrder.every((id) => {
    const seat = state.seats[id];
    return seat !== undefined && !canStillScore(state, id, seat);
  });
}

function canStillScore(state: GameState, id: SeatId, seat: SeatState): boolean {
  // Enough already: it wins at its next turn.
  if (totalVp(state, seat) >= state.config.victoryTarget) return true;
  return (
    canBuildCity(state, id, seat) ||
    canReachSpot(state, id, seat) ||
    canTakeArmy(state, id, seat) ||
    canTakeRoad(state, id, seat)
  );
}

function canBuildCity(state: GameState, id: SeatId, seat: SeatState): boolean {
  return (
    seat.remaining.cities > 0 &&
    Object.values(state.pieces.buildings).some((b) => b.seat === id && b.kind === 'settlement')
  );
}

/** A place for a house at the end of the own network, or within the roads that are left. */
function canReachSpot(state: GameState, id: SeatId, seat: SeatState): boolean {
  if (seat.remaining.settlements <= 0) return false;
  const t = topologyOf(state.board);
  const { roads, buildings } = state.pieces;
  const blocked = (v: VertexId) => buildings[v] !== undefined && buildings[v].seat !== id;
  let front = t.vertices.filter(
    (v) => !blocked(v) && (t.vertexEdges[v] ?? []).some((e) => roads[e] === id),
  );
  const seen = new Set(front);
  for (let length = 0; front.length > 0; length += 1) {
    // `true` as for the opening: whether a road gets there is what this search finds out.
    if (front.some((v) => settlementIssue(state, id, v, true) === null)) return true;
    if (length >= seat.remaining.roads) return false;
    const next: VertexId[] = [];
    for (const v of front) {
      for (const e of t.vertexEdges[v] ?? []) {
        if (roads[e] !== undefined && roads[e] !== id) continue;
        const other = t.edgeVertices[e]?.find((x) => x !== v);
        if (other === undefined || seen.has(other) || blocked(other)) continue;
        seen.add(other);
        next.push(other);
      }
    }
    front = next;
  }
  return false;
}

/** No card is left to buy, so only the knights in hand count. */
function canTakeArmy(state: GameState, id: SeatId, seat: SeatState): boolean {
  const { holder } = state.awards.largestArmy;
  if (holder === id) return false;
  const knights =
    seat.playedKnights + seat.devCards.filter((c) => c.type === 'knight' && !c.played).length;
  const theirs = holder === null ? 0 : (state.seats[holder]?.playedKnights ?? 0);
  return knights >= state.config.largestArmyMin && knights > theirs;
}

/** An upper bound: every road that is left makes the longest one longer. Nobody can cut a road any more. */
function canTakeRoad(state: GameState, id: SeatId, seat: SeatState): boolean {
  if (state.awards.longestRoad.holder === id) return false;
  const mine = Object.values(state.pieces.roads).filter((s) => s === id).length;
  const bound =
    legalRoadEdges(state, id).length > 0
      ? mine + seat.remaining.roads
      : longestRoadLength(state, id);
  return (
    bound >= state.config.longestRoadMin &&
    state.seatOrder.every((other) => other === id || bound > longestRoadLength(state, other))
  );
}
