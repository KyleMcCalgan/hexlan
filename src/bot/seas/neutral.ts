// A piece of a neutral colour: out of its own way, and in the other player's if that can be had.
import { topologyOf, type Action, type NeutralPlace, type VertexId } from '../../engine';
import type { Position } from '../position';
import { best } from '../shared';
import { cornerValue, type Goal } from './value';

export function placeNeutralPiece(
  p: Position,
  places: readonly NeutralPlace[],
  piece: 'road' | 'settlement',
  goal: Goal | null,
): Action | null {
  const t = topologyOf(p.view.board);
  const { roads, ships = {}, buildings } = p.view.pieces;
  const mine = (e: string, who: boolean) => {
    const owner = roads[e] ?? ships[e];
    return owner !== undefined && (owner === p.seat) === who && p.view.seats[owner] !== undefined;
  };
  const beside = (v: VertexId, own: boolean) => (t.vertexEdges[v] ?? []).some((e) => mine(e, own));
  const wanted = new Set<string>(goal?.way.steps.map((s) => s.at) ?? []);
  if (goal !== null) wanted.add(goal.vertex);

  const value = ({ at }: NeutralPlace): number => {
    if (piece === 'settlement') {
      let out = 0;
      for (const v of [at, ...(t.vertexNeighbours[at] ?? [])]) {
        if (wanted.has(v)) out -= 30;
        // A corner the neighbours of which it takes: good when the other is near it, bad when itself is.
        if (buildings[v] === undefined) {
          if (beside(v, false)) out += cornerValue(p, v) / 3;
          if (beside(v, true)) out -= cornerValue(p, v) / 2;
        }
      }
      return out;
    }
    let out = wanted.has(at) ? -30 : 0;
    for (const v of t.edgeVertices[at] ?? []) {
      if (wanted.has(v)) out -= 5;
      if (beside(v, false)) out += 3;
      if (beside(v, true)) out -= 2;
    }
    return out;
  };
  const found = best(places, value, p.random);
  return found === null ? null : { type: 'PLACE_NEUTRAL', owner: found.owner, at: found.at };
}
