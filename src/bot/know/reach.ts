// Where a seat's roads can still take it, and in how many.
import { topologyOf, type EdgeId, type SeatId, type VertexId } from '../../engine';
import type { BotView } from '../types';

/** Pieces that are supposed to stand on the board as well, for looking ahead. */
export interface Extra {
  roads?: Readonly<Record<EdgeId, SeatId>>;
  houses?: Readonly<Record<VertexId, SeatId>>;
}

export interface Way {
  /** Roads still to build. */
  roads: number;
  /** Those roads, in an order in which each can be built. */
  path: EdgeId[];
}

/**
 * Every corner where the seat could put a house once it has built the way there, within the roads it has left. Corners
 * that cannot be reached, for instance on another island, are absent.
 */
export function reachOf(view: BotView, seat: SeatId, extra: Extra = {}): Map<VertexId, Way> {
  const t = topologyOf(view.board);
  const roads = { ...view.pieces.roads, ...extra.roads };
  const owner: Record<VertexId, SeatId> = {};
  for (const [v, b] of Object.entries(view.pieces.buildings)) owner[v] = b.seat;
  Object.assign(owner, extra.houses);
  const added = Object.entries(extra.roads ?? {}).filter(
    ([e, s]) => s === seat && view.pieces.roads[e] === undefined,
  ).length;
  const limit = (view.seats[seat]?.remaining.roads ?? 0) - added;

  const blocked = (v: VertexId) => owner[v] !== undefined && owner[v] !== seat;
  const free = (v: VertexId) =>
    owner[v] === undefined && (t.vertexNeighbours[v] ?? []).every((n) => owner[n] === undefined);
  const found = new Map<VertexId, Way>();
  const seen = new Set<VertexId>();
  let front = t.vertices.filter(
    (v) =>
      owner[v] === seat || (!blocked(v) && (t.vertexEdges[v] ?? []).some((e) => roads[e] === seat)),
  );
  const paths = new Map<VertexId, EdgeId[]>(front.map((v) => [v, []]));
  for (const v of front) seen.add(v);
  for (let length = 0; front.length > 0; length += 1) {
    const next: VertexId[] = [];
    for (const v of front) {
      const path = paths.get(v) ?? [];
      if (free(v)) found.set(v, { roads: length, path });
      if (blocked(v) || length >= limit) continue;
      for (const e of t.vertexEdges[v] ?? []) {
        if (roads[e] !== undefined) continue;
        const ends = t.edgeVertices[e];
        const other = ends?.[0] === v ? ends[1] : ends?.[0];
        if (other === undefined || seen.has(other)) continue;
        seen.add(other);
        paths.set(other, [...path, e]);
        next.push(other);
      }
    }
    front = next;
  }
  return found;
}
