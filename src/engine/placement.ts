import type { SeenBoard } from './board/generate';
import { topologyOf } from './board/topology';
import { baseBankRate, type GameConfig } from './config';
import { neutralRemaining } from './duel/seats';
import { handTotal } from './hand';
import type { EdgeId, HexId, SeatId, VertexId } from './ids';
import type { RejectReason } from './reject';
import { publicVp } from './scoring';
import { seatOf } from './seats';
import { startsHere } from './seas/board';
import type { GameState, Remaining, TurnState } from './types';

/**
 * Placement predicates, shared by the action handlers, by getLegalActions and by the hints a seat
 * computes from its own view, so there is one rule path (engine-overview.md, design rule 3). Each
 * returns a reject reason or null. They read only what a seat can see: the board, the pieces, the
 * piece counts, card counts and public points.
 */
export interface Facts {
  pieces: GameState['pieces'];
  board: SeenBoard;
  config: GameConfig;
  /** Null off the board. */
  robberHex: HexId | null;
  /** Undefined without the Seas rules, null at the edge of the map. */
  pirateHex?: HexId | null | undefined;
  turn: Pick<TurnState, 'shipsBuilt' | 'shipMoved'>;
  seatOrder: readonly SeatId[];
  remaining(seat: SeatId): Remaining;
  cards(seat: SeatId): number;
  vp(seat: SeatId): number;
}

/** The facts of the authoritative state. */
export function factsOf(state: GameState): Facts {
  const neutral = (id: SeatId) => state.seats[id] === undefined;
  return {
    pieces: state.pieces,
    board: state.board,
    config: state.config,
    robberHex: state.robberHex,
    pirateHex: state.pirateHex,
    turn: state.turn,
    seatOrder: state.seatOrder,
    remaining: (id) => state.seats[id]?.remaining ?? neutralRemaining(state, id),
    cards: (id) => (neutral(id) ? 0 : handTotal(seatOf(state, id).hand)),
    // Nobody spares a colour without a player.
    vp: (id) => (neutral(id) ? Infinity : publicVp(state, seatOf(state, id))),
  };
}

function facts(x: GameState | Facts): Facts {
  return 'rng' in x ? factsOf(x) : x;
}

export function vertexIssue(x: GameState | Facts, vertex: VertexId): RejectReason | null {
  const f = facts(x);
  const t = topologyOf(f.board);
  if (t.vertexHexes[vertex]?.some((h) => t.isLand[h] === true) !== true) return 'INVALID_LOCATION';
  if (f.pieces.buildings[vertex] !== undefined) return 'OCCUPIED';
  for (const n of t.vertexNeighbours[vertex] ?? []) {
    if (f.pieces.buildings[n] !== undefined) return 'DISTANCE_RULE';
  }
  return null;
}

/** A road or a ship of this seat ends here. */
function ownWayTo(f: Facts, seat: SeatId, vertex: VertexId): boolean {
  return (topologyOf(f.board).vertexEdges[vertex] ?? []).some(
    (e) => f.pieces.roads[e] === seat || f.pieces.ships?.[e] === seat,
  );
}

export function settlementIssue(
  x: GameState | Facts,
  seat: SeatId,
  vertex: VertexId,
  setup: boolean,
): RejectReason | null {
  const f = facts(x);
  const base = vertexIssue(f, vertex);
  if (base !== null) return base;
  if (setup && !startsHere(f.config, f.board, vertex)) return 'INVALID_LOCATION';
  if (!setup && !ownWayTo(f, seat, vertex)) return 'NOT_CONNECTED';
  if (f.remaining(seat).settlements <= 0) return 'NO_PIECES_LEFT';
  return null;
}

export function cityIssue(
  x: GameState | Facts,
  seat: SeatId,
  vertex: VertexId,
): RejectReason | null {
  const f = facts(x);
  if (topologyOf(f.board).vertexHexes[vertex] === undefined) return 'INVALID_LOCATION';
  const b = f.pieces.buildings[vertex];
  if (b?.seat !== seat) return 'INVALID_LOCATION';
  if (b.kind === 'city') return 'OCCUPIED';
  if (f.remaining(seat).cities <= 0) return 'NO_PIECES_LEFT';
  return null;
}

/** `setupSettlement` limits the road to one endpoint (the settlement just placed). */
export function roadIssue(
  x: GameState | Facts,
  seat: SeatId,
  edge: EdgeId,
  setupSettlement: VertexId | null,
): RejectReason | null {
  const f = facts(x);
  const t = topologyOf(f.board);
  const ends = t.edgeVertices[edge];
  if (ends === undefined || !t.landEdges.has(edge)) return 'INVALID_LOCATION';
  if (f.pieces.roads[edge] !== undefined || f.pieces.ships?.[edge] !== undefined) return 'OCCUPIED';
  if (f.remaining(seat).roads <= 0) return 'NO_PIECES_LEFT';
  if (setupSettlement !== null) return ends.includes(setupSettlement) ? null : 'NOT_CONNECTED';
  const connected = ends.some((v) => {
    const b = f.pieces.buildings[v];
    if (b?.seat === seat) return true;
    if (b !== undefined) return false; // an opponent's building blocks continuing through v
    return (t.vertexEdges[v] ?? []).some((e) => e !== edge && f.pieces.roads[e] === seat);
  });
  return connected ? null : 'NOT_CONNECTED';
}

export function legalSettlementVertices(
  x: GameState | Facts,
  seat: SeatId,
  setup: boolean,
): VertexId[] {
  const f = facts(x);
  return topologyOf(f.board).vertices.filter((v) => settlementIssue(f, seat, v, setup) === null);
}

export function legalCityVertices(x: GameState | Facts, seat: SeatId): VertexId[] {
  const f = facts(x);
  return topologyOf(f.board).vertices.filter((v) => cityIssue(f, seat, v) === null);
}

export function legalRoadEdges(
  x: GameState | Facts,
  seat: SeatId,
  setupSettlement: VertexId | null = null,
): EdgeId[] {
  const f = facts(x);
  return topologyOf(f.board).edges.filter((e) => roadIssue(f, seat, e, setupSettlement) === null);
}

/** Seats other than `actor` with a building on `hex` and at least one card. */
export function stealVictims(x: GameState | Facts, hex: HexId, actor: SeatId): SeatId[] {
  const f = facts(x);
  const found = new Set<SeatId>();
  for (const v of topologyOf(f.board).hexVertices[hex] ?? []) {
    const b = f.pieces.buildings[v];
    if (b === undefined || b.seat === actor) continue;
    if (f.cards(b.seat) > 0) found.add(b.seat);
  }
  return f.seatOrder.filter((s) => found.has(s));
}

/** Hexes the robber may move to (friendly robber applied). */
export function legalRobberHexes(x: GameState | Facts, actor: SeatId): HexId[] {
  const f = facts(x);
  const t = topologyOf(f.board);
  const candidates = t.landHexes.filter((h) => h !== f.robberHex);
  if (!f.config.friendlyRobber) return candidates;
  const protectedHex = (h: HexId): boolean =>
    (t.hexVertices[h] ?? []).some((v) => {
      const b = f.pieces.buildings[v];
      return b !== undefined && b.seat !== actor && f.vp(b.seat) <= 2;
    });
  const allowed = candidates.filter((h) => !protectedHex(h));
  // "unless all land hexes qualify": when every hex is protected, anything goes.
  return allowed.length > 0 ? allowed : candidates;
}

/** The bank rate this seat gets for giving `give` (its best harbour's rate or the base rate). */
export function bankRate(x: GameState | Facts, seat: SeatId, give: string): number {
  const f = facts(x);
  const { generic, specific } = f.config.portRates;
  let rate = baseBankRate(f.config);
  for (const hb of f.board.harbours) {
    const owns = (topologyOf(f.board).edgeVertices[hb.edge] ?? []).some(
      (v) => f.pieces.buildings[v]?.seat === seat,
    );
    if (!owns) continue;
    if (hb.kind === 'generic') rate = Math.min(rate, generic);
    else if (hb.kind === give) rate = Math.min(rate, specific);
  }
  return rate;
}
