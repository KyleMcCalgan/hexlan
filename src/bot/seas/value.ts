// What a corner is worth, and the one goal: the nearest good place for a settlement.
import {
  SCENARIOS,
  SEEN_RESOURCE,
  regionOf,
  topologyOf,
  type Resource,
  type VertexId,
} from '../../engine';
import type { Position } from '../position';
import { pips } from '../shared';
import { isFree, waysFrom, type Way } from './ways';

/** What one more road or ship on the way takes off the worth of a place. */
const WAY_PRICE = 2.5;
const NEW_ISLAND = 11;
const GOLD_WORTH = 1.3;
const NEW_KIND = 2.5;

type Kind = Resource | 'gold';

function yields(p: Position, vertex: VertexId): { kind: Kind; ways: number }[] {
  return (topologyOf(p.view.board).vertexHexes[vertex] ?? []).flatMap((h) => {
    const cell = p.view.board.hexes[h];
    if (cell === undefined) return [];
    const kind = cell.terrain === 'gold' ? 'gold' : SEEN_RESOURCE[cell.terrain];
    return kind === null ? [] : [{ kind, ways: pips(cell.token) }];
  });
}

/** Cards that can be expected, kinds the seat does not get yet, and a harbour. */
export function cornerValue(p: Position, vertex: VertexId): number {
  const t = topologyOf(p.view.board);
  const owned = new Set<Kind>(
    Object.entries(p.view.pieces.buildings).flatMap(([v, b]) =>
      b.seat === p.seat ? yields(p, v).map((y) => y.kind) : [],
    ),
  );
  const here = yields(p, vertex);
  const cards = here.reduce((n, y) => n + y.ways * (y.kind === 'gold' ? GOLD_WORTH : 1), 0);
  const fresh = new Set(here.map((y) => y.kind).filter((k) => !owned.has(k))).size;
  const harbour = p.view.board.harbours.some((h) => t.edgeVertices[h.edge]?.includes(vertex));
  return cards + NEW_KIND * fresh + (harbour ? 1.5 : 0);
}

/** A first settlement on this corner's island would bring bonus points. */
export function newIsland(p: Position, vertex: VertexId): boolean {
  const { seas } = p.view.config;
  if (seas === undefined) return false;
  const island = regionOf(p.view.config, p.view.board, vertex);
  return (
    island !== null &&
    !SCENARIOS[seas.scenario].start.includes(island) &&
    p.view.seats[p.seat]?.islands?.includes(island) !== true
  );
}

export const settleValue = (p: Position, vertex: VertexId): number =>
  cornerValue(p, vertex) + (newIsland(p, vertex) ? NEW_ISLAND : 0);

export interface Goal {
  vertex: VertexId;
  way: Way;
}

/**
 * The corner to go for, by land or sea. No random numbers, so that it stays the same from one move to the next;
 * `last` keeps it when two are as good.
 */
export function goalOf(p: Position, last: VertexId | null, from?: VertexId): Goal | null {
  if (p.facts.remaining(p.seat).settlements <= 0) return null;
  let found: Goal | null = null;
  let top = -Infinity;
  for (const [vertex, way] of waysFrom(p.facts, p.seat, from)) {
    if (!isFree(p.facts, p.seat, vertex)) continue;
    const score = settleValue(p, vertex) - WAY_PRICE * way.cost + (vertex === last ? 1 : 0);
    if (score > top) [top, found] = [score, { vertex, way }];
  }
  return found;
}
