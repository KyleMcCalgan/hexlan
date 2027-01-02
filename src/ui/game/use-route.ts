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
    const owner =
      edge === null ? undefined : (view?.pieces.roads[edge] ?? view?.pieces.ships?.[edge]);
    if (view === null || edge === null || owner === undefined) return null;
    return { owner, route: longestRouteThrough(view, edge) };
  }, [view, edge]);
  return {
    shown,
    roads: shown?.route ?? NO_ROUTE,
    /** A tap on a road of the shown route asks about that road if it has a longer one, and else takes the route away. */
    tap: (road: string) => {
      const again =
        view !== null &&
        shown?.route.includes(road) === true &&
        longestRouteThrough(view, road).length <= shown.route.length;
      setEdge(again ? null : road);
    },
    clear: () => {
      setEdge(null);
    },
  };
}
