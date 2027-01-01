import { useState } from 'react';
import type { GameView } from '@/engine';

type Pieces = GameView['pieces'];
type Seen = GameView['board'];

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

/** Tiles that have come out of the fog between two looks at the same island. */
export function newlyFound(before: Seen, after: Seen): string[] {
  return Object.entries(after.hexes)
    .filter(([hex, cell]) => cell.terrain !== 'unknown' && before.hexes[hex]?.terrain === 'unknown')
    .map(([hex]) => hex);
}

/** The tiles found last, whose clouds lift. They stay the same until more are found. */
export function useFound(board: Seen): ReadonlySet<string> {
  const [state, setState] = useState(() => ({ board, found: new Set<string>() }));
  if (state.board === board) return state.found;
  const fresh = newlyFound(state.board, board);
  const next = { board, found: fresh.length === 0 ? state.found : new Set(fresh) };
  setState(next);
  return next.found;
}

/** Whether this has changed since it was first shown, such as the tile of the robber: then it is put down there. */
export function useMoved(value: string): boolean {
  const [first, setFirst] = useState<string | null>(value);
  if (first === null || first === value) return first === null;
  setFirst(null);
  return true;
}
