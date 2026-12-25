// The first two houses and roads: a good place, not the best one, and then towards open land.
import {
  legalRoadEdges,
  legalSettlementVertices,
  topologyOf,
  type Action,
  type EdgeId,
  type VertexId,
} from '../../engine';
import { spotValue, type Position } from '../position';
import { best } from '../shared';
import type { RelaxedWeights } from './weights';

export function opening(p: Position, w: RelaxedWeights): Action | null {
  const step = p.view.turn.setupStep;
  if (step === null) return null;
  const free = legalSettlementVertices(p.facts, p.seat, true);
  if (step.expecting === 'settlement') {
    const ranked = free
      .map((vertex) => ({ vertex, value: spotValue(p, vertex) + p.random() * 1e-6 }))
      .sort((a, b) => b.value - a.value)
      .slice(0, w.openChoices);
    const found = ranked[Math.floor(p.random() * ranked.length)];
    return found === undefined ? null : { type: 'SETUP_PLACE_SETTLEMENT', vertex: found.vertex };
  }
  const edge = best(
    legalRoadEdges(p.facts, p.seat, step.lastSettlement),
    (e) => openLand(p, e, step.lastSettlement, free),
    p.random,
  );
  return edge === null ? null : { type: 'SETUP_PLACE_ROAD', edge };
}

/** The worth of the free places one and two roads beyond the road's end. */
function openLand(
  p: Position,
  edge: EdgeId,
  from: VertexId | null,
  free: readonly VertexId[],
): number {
  const t = topologyOf(p.view.board);
  const end = t.edgeVertices[edge]?.find((v) => v !== from) ?? '';
  const near = (t.vertexNeighbours[end] ?? []).filter((v) => v !== from);
  const far = near.flatMap((v) => (t.vertexNeighbours[v] ?? []).filter((x) => x !== end));
  return [...new Set([...near, ...far])]
    .filter((v) => free.includes(v))
    .reduce((n, v) => n + spotValue(p, v), 0);
}
