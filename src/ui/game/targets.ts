import type { GameHints, GameView, SeatId } from '@/engine';
import { t } from '@/i18n';
import { edgeEnds, edgeHexIds, hexPoint, vertexHexIds, vertexPoint } from './board-geometry';
import type { Point } from '../board/geometry';
import { shipEnds } from '../board/sea';

export type Placeable = 'road' | 'settlement' | 'city';
/** What the board is waiting for. 'any' is everything the player can pay for on their own turn. */
export type PlaceMode = Placeable | 'robber' | 'any' | null;

/** What a tap can be about in an ordinary game, and with the sea as well. */
export type ClassicPiece = Placeable | 'robber';
export type TargetPiece = ClassicPiece | 'ship' | 'pirate';

/** A spot the player may tap now. `ends` are board positions with a tile size of 1: one point, or a road's two. */
export interface Target<P extends TargetPiece = ClassicPiece> {
  kind: 'vertex' | 'edge' | 'hex';
  /** What a tap here is about. Two spots may have the same id: a road and a ship fit on the same coast. */
  piece: P;
  id: string;
  label: string;
  ends: [Point] | [Point, Point];
  /** Whose piece would stand here, when it is not the viewer's: a neutral colour. */
  seat?: SeatId;
  /** The piece stands here already, and a tap picks it up. */
  take?: true;
}
export type AnyTarget = Target<TargetPiece>;

/** Whether two spots are one and the same. */
export const sameSpot = (a: AnyTarget | null, b: AnyTarget | null): boolean =>
  a !== null && b !== null && a.id === b.id && a.piece === b.piece;

export function terrainLabel(view: GameView, id: string): string {
  const cell = view.board.hexes[id];
  if (cell === undefined) return t('board.sea');
  const terrain = t(`terrain.${cell.terrain}`);
  if (cell.tokenHidden === true) return t('board.numberHidden', { terrain });
  return cell.token === null ? terrain : `${terrain} ${String(cell.token)}`;
}

export function targetsFor(view: GameView, hints: GameHints, mode: PlaceMode): Target[] {
  const near = (ids: string[]) =>
    ids
      .filter((h) => view.board.hexes[h] !== undefined)
      .map((h) => terrainLabel(view, h))
      .join(', ');
  const vertices = (piece: 'settlement' | 'city', ids: readonly string[]) =>
    ids.map((id): Target => ({
      kind: 'vertex',
      piece,
      id,
      label: t(`board.spot.${piece}`, { hexes: near(vertexHexIds(id)) }),
      ends: [vertexPoint(id, 1)],
    }));
  const settlements = () => vertices('settlement', hints.settlementVertices);
  const cities = () => vertices('city', hints.cityVertices);
  const roads = () =>
    hints.roadEdges.map((id): Target => ({
      kind: 'edge',
      piece: 'road',
      id,
      label: t('board.spot.road', { hexes: near(edgeHexIds(id)) }),
      ends: edgeEnds(id, 1),
    }));
  switch (mode) {
    case 'settlement':
      return settlements();
    case 'city':
      return cities();
    case 'road':
      return roads();
    case 'any':
      return [...roads(), ...settlements(), ...cities()];
    case 'robber':
      return hints.robberHexes.map((id) => ({
        kind: 'hex',
        piece: 'robber',
        id,
        label: t('board.moveRobber', { hex: terrainLabel(view, id) }),
        ends: [hexPoint(id, 1)],
      }));
    case null:
      return [];
  }
}

/** What the land and sea beside an edge are called, for the name of a spot. */
const beside = (view: GameView, edge: string) =>
  edgeHexIds(edge)
    .map((h) => terrainLabel(view, h))
    .join(', ');

interface SpotOptions {
  seat?: SeatId;
  take?: true;
}

/**
 * Spots for ships: `hints.shipEdges`, `shipTargetsIn(...)`, or with `take` the ships of `hints.movableShips`. Beside
 * land they lie a little out to sea, so that a road and a ship can be offered on the same coast: the nearer one counts.
 * `label` gets the names of the tiles beside the edge.
 */
export const shipSpots = (
  view: GameView,
  edges: readonly string[],
  label: (places: string) => string,
  options: SpotOptions = {},
): Target<'ship'>[] =>
  edges.map((id) => ({
    kind: 'edge',
    piece: 'ship',
    id,
    label: label(beside(view, id)),
    ends: shipEnds(view, id),
    ...options,
  }));

/** Sea spaces for the pirate, from `hints.pirateHexes`. Null there is the edge of the map: no spot on the board. */
export const pirateSpots = (
  view: GameView,
  hexes: readonly (string | null)[],
  label: (place: string) => string,
): Target<'pirate'>[] =>
  hexes.flatMap((id) =>
    id === null
      ? []
      : [
          {
            kind: 'hex',
            piece: 'pirate',
            id,
            label: label(terrainLabel(view, id)),
            ends: [hexPoint(id, 1)],
          },
        ],
  );

/** Only this middle part of a road spot counts, so that a tap near its end means the corner there. */
const ROAD_PART = 0.35;

/** How far a point is from a spot or a road. Of a road only the middle counts, without `skip` at both ends. */
export function distance(p: Point, ends: readonly Point[], skip = ROAD_PART): number {
  const [from, to] = ends;
  if (from === undefined) return Infinity;
  if (to === undefined) return Math.hypot(p.x - from.x, p.y - from.y);
  const part = (k: number) => ({
    x: from.x + (to.x - from.x) * k,
    y: from.y + (to.y - from.y) * k,
  });
  const [a, b] = [part(skip), part(1 - skip)];
  const length = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
  const along = ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / (length || 1);
  const k = Math.min(1, Math.max(0, along));
  return Math.hypot(p.x - a.x - k * (b.x - a.x), p.y - a.y - k * (b.y - a.y));
}

/**
 * The spot a tap was meant for: the nearest one within `reach` pixels. Spots sit closer together on a small phone
 * than a finger is wide, so the nearest wins and not whichever happens to lie on top.
 */
export function nearestSpot<T extends { ends: readonly Point[] }>(
  tap: Point,
  spots: readonly T[],
  reach: number,
): T | null {
  let best: T | null = null;
  let nearest = reach;
  for (const spot of spots) {
    const d = distance(tap, spot.ends);
    if (d <= nearest) {
      nearest = d;
      best = spot;
    }
  }
  return best;
}

/** Taps this close to the middle of a tile, in tile sizes, are meant for its number and not for a spot beside it. */
const NUMBER = 0.36;

/** The tile under a tap, or null for the sea. `unit` is the size of a tile in the same pixels. */
export function tileAt(
  tap: Point,
  tiles: readonly { id: string; at: Point }[],
  unit: number,
): { id: string; onNumber: boolean } | null {
  let best: { id: string; far: number } | null = null;
  for (const { id, at } of tiles) {
    const far = Math.hypot(tap.x - at.x, tap.y - at.y) / unit;
    if (far <= 0.9 && far < (best?.far ?? Infinity)) best = { id, far };
  }
  return best === null ? null : { id: best.id, onNumber: best.far <= NUMBER };
}
