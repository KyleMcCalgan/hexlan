import {
  factsOfView,
  settlementIssue,
  topologyOf,
  type EdgeId,
  type Facts,
  type Hand,
  type Resource,
  type SeatId,
  type VertexId,
} from '../engine';
import { yieldsAt } from './know/land';
import { best } from './shared';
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

function resourcesAt(
  p: Position,
  vertex: VertexId,
): { resource: Resource; pips: number; chance: number }[] {
  return yieldsAt(p.view.board, vertex).map(({ resource, chance, ways }) => ({
    resource,
    pips: chance * ways,
    chance,
  }));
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
  const fresh = new Map<Resource, number>();
  for (const { resource, chance } of here)
    if (!owned.has(resource))
      fresh.set(resource, 1 - (1 - (fresh.get(resource) ?? 0)) * (1 - chance));
  const kinds = [...fresh.values()].reduce((n, chance) => n + chance, 0);
  const harbour = p.view.board.harbours.some((h) => t.edgeVertices[h.edge]?.includes(vertex));
  return here.reduce((n, r) => n + r.pips, 0) + 2 * kinds + (harbour ? 1 : 0);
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
