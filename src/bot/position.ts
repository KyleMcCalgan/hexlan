import {
  factsOfView,
  settlementIssue,
  topologyOf,
  TERRAIN_RESOURCE,
  type EdgeId,
  type Facts,
  type Hand,
  type Resource,
  type SeatId,
  type VertexId,
} from '../engine';
import type { BotView, Random } from './types';

/** What the simple player looks at while it decides. */
export interface Position {
  view: BotView;
  facts: Facts;
  seat: SeatId;
  hand: Hand;
  random: Random;
}

export function positionOf(view: BotView, seat: SeatId, hand: Hand, random: Random): Position {
  return { view, facts: factsOfView(view), seat, hand, random };
}

/** The best of a list; ties go to chance, so that games differ. */
export function best<T>(list: readonly T[], score: (item: T) => number, random: Random): T | null {
  let found: T[] = [];
  let top = -Infinity;
  for (const item of list) {
    const value = score(item);
    if (value > top) [top, found] = [value, [item]];
    else if (value === top) found.push(item);
  }
  return found[Math.floor(random() * found.length)] ?? null;
}

/** Ways in 36 to roll a number. */
export function pips(token: number | null | undefined): number {
  return token === null || token === undefined ? 0 : 6 - Math.abs(7 - token);
}

function resourcesAt(p: Position, vertex: VertexId): { resource: Resource; pips: number }[] {
  const { board } = p.view;
  return (topologyOf(board).vertexHexes[vertex] ?? []).flatMap((h) => {
    const cell = board.hexes[h];
    const resource = cell === undefined ? null : TERRAIN_RESOURCE[cell.terrain];
    return resource === null ? [] : [{ resource, pips: pips(cell?.token) }];
  });
}

/** How much a house here is worth: numbers, resources the seat lacks, a harbour. */
export function spotValue(p: Position, vertex: VertexId): number {
  const t = topologyOf(p.view.board);
  const owned = new Set(
    Object.entries(p.view.pieces.buildings).flatMap(([v, b]) =>
      b.seat === p.seat ? resourcesAt(p, v).map((r) => r.resource) : [],
    ),
  );
  const here = resourcesAt(p, vertex);
  const fresh = new Set(here.map((r) => r.resource).filter((r) => !owned.has(r)));
  const harbour = p.view.board.harbours.some((h) => t.edgeVertices[h.edge]?.includes(vertex));
  return here.reduce((n, r) => n + r.pips, 0) + 2 * fresh.size + (harbour ? 1 : 0);
}

/**
 * The first road of the best way to a place where a house can stand once the road is there, or null when the roads
 * that are left reach none.
 */
export function roadTowardsSpot(p: Position): EdgeId | null {
  const left = p.facts.remaining(p.seat);
  if (left.roads <= 0 || left.settlements <= 0) return null;
  const t = topologyOf(p.view.board);
  const { roads, buildings } = p.view.pieces;
  const blocked = (v: VertexId) => buildings[v] !== undefined && buildings[v].seat !== p.seat;
  const start = t.vertices.filter(
    (v) =>
      !blocked(v) &&
      (buildings[v] !== undefined || (t.vertexEdges[v] ?? []).some((e) => roads[e] === p.seat)),
  );
  const seen = new Set(start);
  let front: { vertex: VertexId; first: EdgeId | null }[] = start.map((vertex) => ({
    vertex,
    first: null,
  }));
  const targets: { first: EdgeId; value: number }[] = [];
  for (let length = 1; length <= left.roads && front.length > 0; length += 1) {
    const next: typeof front = [];
    for (const { vertex, first } of front) {
      if (blocked(vertex)) continue;
      for (const edge of t.vertexEdges[vertex] ?? []) {
        if (roads[edge] !== undefined) continue;
        const other = t.edgeVertices[edge]?.find((v) => v !== vertex);
        if (other === undefined || seen.has(other)) continue;
        seen.add(other);
        const way = first ?? edge;
        next.push({ vertex: other, first: way });
        if (settlementIssue(p.facts, p.seat, other, true) === null)
          targets.push({ first: way, value: spotValue(p, other) - 4 * length });
      }
    }
    front = next;
  }
  return best(targets, (x) => x.value, p.random)?.first ?? null;
}
