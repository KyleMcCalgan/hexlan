import { topologyOf } from '../board/topology';
import type { EdgeId, HexId, SeatId, VertexId } from '../ids';
import type { Facts } from '../placement';
import type { RejectReason } from '../reject';

/** Where ships may be built and moved (docs/03-game-engine/seas-rules.md). Like placement.ts, from public facts only. */
const shipsOf = (f: Facts): Record<EdgeId, SeatId> => f.pieces.ships ?? {};

/** The pirate closes every side of its hex to ships. */
const nextToPirate = (f: Facts, edge: EdgeId): boolean =>
  f.pirateHex != null && (topologyOf(f.board).edgeHexes[edge] ?? []).includes(f.pirateHex);

/**
 * `setupSettlement`: the ship has to begin there. `moving`: this ship is on its way, so it neither counts as built nor
 * holds the line together.
 */
export function shipIssue(
  f: Facts,
  seat: SeatId,
  edge: EdgeId,
  setupSettlement: VertexId | null = null,
  moving: EdgeId | null = null,
): RejectReason | null {
  const t = topologyOf(f.board);
  const ends = t.edgeVertices[edge];
  if (ends === undefined || !t.seaEdges.has(edge)) return 'INVALID_LOCATION';
  const ships = shipsOf(f);
  if (f.pieces.roads[edge] !== undefined || ships[edge] !== undefined) return 'OCCUPIED';
  if (nextToPirate(f, edge)) return 'PIRATE_NEAR';
  if (moving === null && (f.remaining(seat).ships ?? 0) <= 0) return 'NO_PIECES_LEFT';
  if (setupSettlement !== null) return ends.includes(setupSettlement) ? null : 'NOT_CONNECTED';
  const connected = ends.some((v) => {
    const b = f.pieces.buildings[v];
    if (b !== undefined) return b.seat === seat; // nobody sails past somebody else's building
    return (t.vertexEdges[v] ?? []).some((e) => e !== edge && e !== moving && ships[e] === seat);
  });
  return connected ? null : 'NOT_CONNECTED';
}

export function legalShipEdges(
  f: Facts,
  seat: SeatId,
  setupSettlement: VertexId | null = null,
): EdgeId[] {
  if (f.config.seas === undefined) return [];
  return topologyOf(f.board).edges.filter((e) => shipIssue(f, seat, e, setupSettlement) === null);
}

/**
 * Whether a ship lies at an open end, by its owner's pieces alone: other players' buildings open nothing.
 *
 * - It is closed when it is part of a line between two different buildings of the owner.
 * - It is open when no other ship and no building of the owner is at one of its ends.
 * - A ring without a building: all its ships are open. A line from a building back to the same building: the two ships
 *   at the building are open (both are answers of the publisher).
 */
export function isOpen(f: Facts, seat: SeatId, edge: EdgeId): boolean {
  const t = topologyOf(f.board);
  const ships = shipsOf(f);
  const mine = (v: VertexId) => f.pieces.buildings[v]?.seat === seat;
  const others = (v: VertexId, without: ReadonlySet<EdgeId>) =>
    (t.vertexEdges[v] ?? []).filter((e) => ships[e] === seat && !without.has(e));
  const [a = '', b = ''] = t.edgeVertices[edge] ?? [];
  const end = (v: VertexId) => !mine(v) && others(v, new Set([edge])).length === 0;
  if (end(a) || end(b)) return true;

  // Every way from one end to a building, or back to the other end, over water without passing a corner twice.
  const lines = (
    from: VertexId,
    used: ReadonlySet<EdgeId>,
    corners: ReadonlySet<VertexId>,
    found: (v: VertexId, used: ReadonlySet<EdgeId>, corners: ReadonlySet<VertexId>) => boolean,
  ): boolean => {
    if (found(from, used, corners)) return true;
    if (mine(from)) return false;
    return others(from, used).some((e) => {
      const [x = '', y = ''] = t.edgeVertices[e] ?? [];
      const next = x === from ? y : x;
      if (corners.has(next)) return false;
      return lines(next, new Set([...used, e]), new Set([...corners, next]), found);
    });
  };
  const start = new Set([edge]);
  const closed = lines(
    a,
    start,
    new Set([a, b]),
    (v, used, corners) => mine(v) && lines(b, used, corners, (w) => mine(w) && w !== v),
  );
  if (closed) return false;
  // Part of a ring: from one end back to the other.
  const ring = (from: VertexId, to: VertexId): boolean =>
    others(to, start).some((last) => {
      const [x = '', y = ''] = t.edgeVertices[last] ?? [];
      const before = x === to ? y : x;
      return lines(
        from,
        new Set([edge, last]),
        new Set([from, to]),
        (v) => v === before && !mine(v),
      );
    });
  return ring(a, b) || ring(b, a);
}

/** Why this ship cannot leave its place now. */
export function shipMoveIssue(f: Facts, seat: SeatId, from: EdgeId): RejectReason | null {
  if (shipsOf(f)[from] !== seat) return 'INVALID_LOCATION';
  if (f.turn.shipMoved === true) return 'SHIP_ALREADY_MOVED';
  if (f.turn.shipsBuilt?.includes(from) === true) return 'SHIP_BUILT_THIS_TURN';
  if (nextToPirate(f, from)) return 'PIRATE_NEAR';
  return isOpen(f, seat, from) ? null : 'SHIP_NOT_OPEN';
}

/** Where a ship can go that may leave its place: wherever a new one could be built without it. */
export function shipTargets(f: Facts, seat: SeatId, from: EdgeId): EdgeId[] {
  return topologyOf(f.board).edges.filter(
    (e) => e !== from && shipIssue(f, seat, e, null, from) === null,
  );
}

export function movableShips(f: Facts, seat: SeatId): EdgeId[] {
  return Object.keys(shipsOf(f))
    .filter((e) => shipMoveIssue(f, seat, e) === null && shipTargets(f, seat, e).length > 0)
    .sort();
}

/** Seats other than `actor` with a ship beside this hex and at least one card. */
export function pirateVictims(f: Facts, hex: HexId | null, actor: SeatId): SeatId[] {
  if (hex === null) return [];
  const beside = new Set(
    (topologyOf(f.board).hexEdges[hex] ?? []).flatMap((e) => shipsOf(f)[e] ?? []),
  );
  return f.seatOrder.filter((id) => id !== actor && beside.has(id) && f.cards(id) > 0);
}

/** Hexes the pirate may sail to, and null for the edge of the map. Empty without the Seas rules. */
export function legalPirateHexes(f: Facts, actor: SeatId): (HexId | null)[] {
  if (f.pirateHex === undefined) return [];
  const all: (HexId | null)[] = [...[...(f.board.sea ?? [])].sort(), null].filter(
    (h) => h !== f.pirateHex,
  );
  if (!f.config.friendlyRobber) return all;
  return all.filter((h) => pirateVictims(f, h, actor).every((id) => f.vp(id) > 2));
}
