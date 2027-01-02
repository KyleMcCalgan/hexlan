import { useState } from 'react';
import type { GameView } from '@/engine';
import { edgeEnds, edgeHexIds, hexPoint } from '../game/board-geometry';
import type { Point } from './geometry';

// What the sea of a board (ADR-016) means for drawing it, on both boards. Classic games have no sea spaces.

/** How far a ship beside land lies from its edge, in tile sizes. The 3D board has the same number (board3d/layout.ts). */
export const SHIP_OFF = 0.2;

/** The spaces of the board without land, as hex ids. */
export const seaOf = (view: Pick<GameView, 'board'>): readonly string[] => view.board.sea ?? [];

/** Everything that is a space of the board. */
export const spacesOf = (view: Pick<GameView, 'board'>): string[] => [
  ...Object.keys(view.board.hexes),
  ...seaOf(view),
];

/** A map that is not the standard island: it may be shown a quarter turned, and a tap may come closer first. */
export const isMap = (view: Pick<GameView, 'board' | 'config'>): boolean =>
  view.config.board.map !== undefined || view.board.sea !== undefined;

/** On which side of its edge a ship lies: 1 away from the hex that the edge is named after, -1 in it, 0 between two. */
export function shipSide(view: Pick<GameView, 'board'>, edge: string): 1 | 0 | -1 {
  const [own = '', other = ''] = edgeHexIds(edge);
  const land = [own, other].map((h) => view.board.hexes[h] !== undefined);
  return land[0] === land[1] ? 0 : land[0] === true ? 1 : -1;
}

/** The two ends of a ship's place, as board positions with a tile size of 1: its edge, moved into the water. */
export function shipEnds(view: Pick<GameView, 'board'>, edge: string): [Point, Point] {
  const [a, b] = edgeEnds(edge, 1);
  const side = shipSide(view, edge);
  if (side === 0) return [a, b];
  const own = hexPoint(edgeHexIds(edge)[0] ?? '', 1);
  const out = { x: (a.x + b.x) / 2 - own.x, y: (a.y + b.y) / 2 - own.y };
  const k = (side * SHIP_OFF) / Math.hypot(out.x, out.y);
  const move = (p: Point): Point => ({ x: p.x + out.x * k, y: p.y + out.y * k });
  return [move(a), move(b)];
}

type Ships = GameView['pieces']['ships'];
const NONE: ReadonlySet<string> = new Set();

/** The newest ships, built or moved, which drop into the water. What lay there from the start is not new. */
export function useNewShips(ships: Ships): ReadonlySet<string> {
  const [state, setState] = useState(() => ({ ships, fresh: NONE }));
  if (state.ships === ships) return state.fresh;
  const fresh = Object.keys(ships ?? {}).filter((edge) => state.ships?.[edge] === undefined);
  const next = { ships, fresh: fresh.length === 0 ? state.fresh : new Set(fresh) };
  setState(next);
  return next.fresh;
}

/** Where the pirate stands aside for the signs of harbours on its space, in tile sizes. `ASIDE` of the 3D board. */
export function besideSigns(view: Pick<GameView, 'board'>, hex: string): Point {
  const aside = { x: 0, y: 0 };
  const centre = hexPoint(hex, 1);
  for (const { edge } of view.board.harbours) {
    if (!edgeHexIds(edge).includes(hex)) continue;
    const [a, b] = edgeEnds(edge, 1);
    const from = { x: centre.x - (a.x + b.x) / 2, y: centre.y - (a.y + b.y) / 2 };
    const far = Math.hypot(from.x, from.y);
    aside.x += (from.x / far) * ASIDE;
    aside.y += (from.y / far) * ASIDE;
  }
  return aside;
}
const ASIDE = 0.4;

/** The tile of the robber, or null while it is off the board: with the Seas rules it can leave, as the pirate can. */
export const robberAt = (view: { robberHex: string | null }): string | null => view.robberHex;
