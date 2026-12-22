import { useState } from 'react';
import type { GameView } from '@/engine';

type Buildings = GameView['pieces']['buildings'];

/** Corners where a house has just been built or has become a city. */
export function newlyBuilt(before: Buildings, after: Buildings): string[] {
  return Object.entries(after)
    .filter(([vertex, b]) => before[vertex]?.kind !== b.kind)
    .map(([vertex]) => vertex);
}

/**
 * The newest houses and cities, which drop onto the board. The set stays the same object until something else is
 * built; what stood there when the board appeared is not new.
 */
export function usePlaced(buildings: Buildings): ReadonlySet<string> {
  const [state, setState] = useState(() => ({ buildings, placed: new Set<string>() }));
  if (state.buildings === buildings) return state.placed;
  const fresh = newlyBuilt(state.buildings, buildings);
  const next = { buildings, placed: fresh.length === 0 ? state.placed : new Set(fresh) };
  setState(next);
  return next.placed;
}
