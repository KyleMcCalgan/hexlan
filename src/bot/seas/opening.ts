// The two settlements of the opening, each with a road or a ship.
import type { Action, GameHints, VertexId } from '../../engine';
import type { Position } from '../position';
import { best } from '../shared';
import { cornerValue, goalOf, newIsland } from './value';
import { isFree, waysFrom } from './ways';

/** What a second settlement gets for a small island within reach of a few ships. */
const ISLAND_NEAR = 3;
const NEAR = 4;

const facesIsland = (p: Position, vertex: VertexId): boolean =>
  [...waysFrom(p.facts, p.seat, vertex)].some(
    ([v, way]) => way.cost <= NEAR && newIsland(p, v) && isFree(p.facts, p.seat, v),
  );

export function opening(p: Position, hints: GameHints): Action | null {
  const step = p.view.turn.setupStep;
  if (step === null) return null;
  if (step.expecting === 'settlement') {
    const ranked = hints.settlementVertices
      .map((vertex) => ({ vertex, value: cornerValue(p, vertex) }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 10)
      .map(({ vertex, value }) => ({
        vertex,
        value: value + (step.round === 2 && facesIsland(p, vertex) ? ISLAND_NEAR : 0),
      }));
    const found = best(ranked, (r) => r.value, p.random);
    return found === null ? null : { type: 'SETUP_PLACE_SETTLEMENT', vertex: found.vertex };
  }
  const first = goalOf(p, null, step.lastSettlement ?? undefined)?.way.steps[0];
  if (first?.kind === 'road' && hints.roadEdges.includes(first.at))
    return { type: 'SETUP_PLACE_ROAD', edge: first.at };
  if (first?.kind === 'ship' && hints.shipEdges.includes(first.at))
    return { type: 'SETUP_PLACE_SHIP', edge: first.at };
  const road = best(hints.roadEdges, () => 0, p.random);
  if (road !== null) return { type: 'SETUP_PLACE_ROAD', edge: road };
  const ship = best(hints.shipEdges, () => 0, p.random);
  return ship === null ? null : { type: 'SETUP_PLACE_SHIP', edge: ship };
}
