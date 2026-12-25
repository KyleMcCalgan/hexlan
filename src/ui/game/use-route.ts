import { useMemo, useState } from 'react';
import type { GameView, SeatId } from '@/engine';
import { longestRouteThrough } from '@/session';

export interface ShownRoute {
  owner: SeatId;
  /** Its roads in the order of the way. */
  route: readonly string[];
}

const NO_ROUTE: readonly string[] = [];

/** The route through the road that was tapped. It follows what is built, and ends with the road itself. */
export function useRoute(view: GameView | null) {
  const [edge, setEdge] = useState<string | null>(null);
  const shown = useMemo((): ShownRoute | null => {
    const owner = edge === null ? undefined : view?.pieces.roads[edge];
    if (view === null || edge === null || owner === undefined) return null;
    return { owner, route: longestRouteThrough(view, edge) };
  }, [view, edge]);
  return {
    shown,
    roads: shown?.route ?? NO_ROUTE,
    /** A second tap on the shown route takes it away. */
    tap: (road: string) => {
      setEdge(shown?.route.includes(road) === true ? null : road);
    },
    clear: () => {
      setEdge(null);
    },
  };
}
