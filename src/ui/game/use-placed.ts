import { useState } from 'react';
import type { GameView } from '@/engine';

type Pieces = GameView['pieces'];

/** Edges with a new road, and corners where a house has just been built or has become a city. */
export function newlyBuilt(before: Pieces, after: Pieces): string[] {
  return [
    ...Object.keys(after.roads).filter((edge) => before.roads[edge] === undefined),
    ...Object.entries(after.buildings)
      .filter(([vertex, b]) => before.buildings[vertex]?.kind !== b.kind)
      .map(([vertex]) => vertex),
  ];
}

/**
 * The newest pieces, which drop onto the board. The set stays the same object until something else is built; what
 * stood there when the board appeared is not new.
 */
export function usePlaced(pieces: Pieces): ReadonlySet<string> {
  const [state, setState] = useState(() => ({ pieces, placed: new Set<string>() }));
  if (state.pieces === pieces) return state.placed;
  const fresh = newlyBuilt(state.pieces, pieces);
  const next = { pieces, placed: fresh.length === 0 ? state.placed : new Set(fresh) };
  setState(next);
  return next.placed;
}
