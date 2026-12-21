import { topology } from './board/topology';
import type { EdgeId, HexId, SeatId, VertexId } from './ids';
import type { RejectReason } from './reject';
import { seatOf } from './seats';
import { publicVp } from './scoring';
import type { GameState } from './types';

/**
 * Placement predicates, shared by the action handlers and by getLegalActions so there is one rule
 * path (engine-overview.md, design rule 3). Each returns a reject reason or null.
 */
export function vertexIssue(state: GameState, vertex: VertexId): RejectReason | null {
  const t = topology();
  if (t.vertexHexes[vertex] === undefined) return 'INVALID_LOCATION';
  if (state.pieces.buildings[vertex] !== undefined) return 'OCCUPIED';
  for (const n of t.vertexNeighbours[vertex] ?? []) {
    if (state.pieces.buildings[n] !== undefined) return 'DISTANCE_RULE';
  }
  return null;
}

function ownRoadAt(state: GameState, seat: SeatId, vertex: VertexId): boolean {
  return (topology().vertexEdges[vertex] ?? []).some((e) => state.pieces.roads[e] === seat);
}

export function settlementIssue(
  state: GameState,
  seat: SeatId,
  vertex: VertexId,
  setup: boolean,
): RejectReason | null {
  const base = vertexIssue(state, vertex);
  if (base !== null) return base;
  if (!setup && !ownRoadAt(state, seat, vertex)) return 'NOT_CONNECTED';
  if (seatOf(state, seat).remaining.settlements <= 0) return 'NO_PIECES_LEFT';
  return null;
}

export function cityIssue(state: GameState, seat: SeatId, vertex: VertexId): RejectReason | null {
  if (topology().vertexHexes[vertex] === undefined) return 'INVALID_LOCATION';
  const b = state.pieces.buildings[vertex];
  if (b?.seat !== seat) return 'INVALID_LOCATION';
  if (b.kind === 'city') return 'OCCUPIED';
  if (seatOf(state, seat).remaining.cities <= 0) return 'NO_PIECES_LEFT';
  return null;
}

/** `setupSettlement` limits the road to one endpoint (the settlement just placed). */
export function roadIssue(
  state: GameState,
  seat: SeatId,
  edge: EdgeId,
  setupSettlement: VertexId | null,
): RejectReason | null {
  const t = topology();
  const ends = t.edgeVertices[edge];
  if (ends === undefined) return 'INVALID_LOCATION';
  if (state.pieces.roads[edge] !== undefined) return 'OCCUPIED';
  if (seatOf(state, seat).remaining.roads <= 0) return 'NO_PIECES_LEFT';
  if (setupSettlement !== null) return ends.includes(setupSettlement) ? null : 'NOT_CONNECTED';
  const connected = ends.some((v) => {
    const b = state.pieces.buildings[v];
    if (b?.seat === seat) return true;
    if (b !== undefined) return false; // an opponent's building blocks continuing through v
    return (t.vertexEdges[v] ?? []).some((e) => e !== edge && state.pieces.roads[e] === seat);
  });
  return connected ? null : 'NOT_CONNECTED';
}

export function legalSettlementVertices(
  state: GameState,
  seat: SeatId,
  setup: boolean,
): VertexId[] {
  return topology().vertices.filter((v) => settlementIssue(state, seat, v, setup) === null);
}

export function legalCityVertices(state: GameState, seat: SeatId): VertexId[] {
  return topology().vertices.filter((v) => cityIssue(state, seat, v) === null);
}

export function legalRoadEdges(
  state: GameState,
  seat: SeatId,
  setupSettlement: VertexId | null = null,
): EdgeId[] {
  return topology().edges.filter((e) => roadIssue(state, seat, e, setupSettlement) === null);
}

/** Seats other than `actor` with a building on `hex` and at least one card. */
export function stealVictims(state: GameState, hex: HexId, actor: SeatId): SeatId[] {
  const t = topology();
  const found = new Set<SeatId>();
  for (const v of t.hexVertices[hex] ?? []) {
    const b = state.pieces.buildings[v];
    if (b === undefined || b.seat === actor) continue;
    const seat = seatOf(state, b.seat);
    const cards = Object.values(seat.hand).reduce((a, n) => a + n, 0);
    if (cards > 0) found.add(b.seat);
  }
  return state.seatOrder.filter((s) => found.has(s));
}

/** Hexes the robber may move to (friendly robber applied). */
export function legalRobberHexes(state: GameState, actor: SeatId): HexId[] {
  const t = topology();
  const candidates = t.hexes.filter((h) => h !== state.robberHex);
  if (!state.config.friendlyRobber) return candidates;
  const protectedHex = (h: HexId): boolean =>
    (t.hexVertices[h] ?? []).some((v) => {
      const b = state.pieces.buildings[v];
      return b !== undefined && b.seat !== actor && publicVp(state, seatOf(state, b.seat)) <= 2;
    });
  const allowed = candidates.filter((h) => !protectedHex(h));
  // "unless all land hexes qualify": when every hex is protected, anything goes.
  return allowed.length > 0 ? allowed : candidates;
}

/** The bank rate this seat gets for giving `give` (2, 3 or the base rate). */
export function bankRate(state: GameState, seat: SeatId, give: string): number {
  const base = state.config.twoPlayer?.bankRate ?? 4;
  let rate: number = base;
  for (const hb of state.board.harbours) {
    const owns = (topology().edgeVertices[hb.edge] ?? []).some(
      (v) => state.pieces.buildings[v]?.seat === seat,
    );
    if (!owns) continue;
    if (hb.kind === 'generic') rate = Math.min(rate, 3);
    else if (hb.kind === give) rate = Math.min(rate, 2);
  }
  return rate;
}
