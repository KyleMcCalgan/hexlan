import type { GameView } from '@/engine';
import {
  turn,
  unturn,
  betterTurned,
  boxOf,
  outline,
  place,
  type Area,
  type Box,
} from './flat-geometry';
import { HEX_SIZE, hexPoint } from './board-geometry';
import { isMap, seaOf, spacesOf } from '../board/sea';
import { nearestSpot, tileAt, type AnyTarget } from './targets';
import type { FlatView, Size } from './flat-view';
import type { Point } from '../board/geometry';

// The default view of the flat board on a screen, and what follows from it. Pure maths in CSS pixels.

/** Where the board stands on the surface when nobody has moved it. */
export interface Frame {
  /** CSS pixels for one drawing unit. */
  unit: number;
  left: number;
  top: number;
  width: number;
  height: number;
  turned: boolean;
  /** The part of the drawing that the frame shows. */
  box: Box;
  /** The surface it was made for. */
  surface: Size;
}

export function frameFor(
  view: GameView,
  turned: boolean,
  surface: Size,
  obstacles: readonly Area[],
): Frame {
  const hexes = Object.keys(view.board.hexes).sort();
  const points = outline(
    hexes,
    view.board.harbours.map((h) => h.edge),
    turned,
    seaOf(view),
  );
  const box = boxOf(points);
  const { unit, left, top } = place(points, box, surface.width, surface.height, obstacles);
  return {
    unit,
    left,
    top,
    width: box.width * unit,
    height: box.height * unit,
    turned,
    box,
    surface,
  };
}

/** Whether this board is better shown turned on this upright surface; only a map ever is, never the standard island. */
export function wantsTurn(view: GameView, surface: Size, obstacles: readonly Area[]): boolean {
  if (!isMap(view)) return false;
  return betterTurned(
    frameFor(view, false, surface, obstacles),
    frameFor(view, true, surface, obstacles),
  );
}

/** The size of a tile on the screen: centre to corner, in CSS pixels. */
export const tilePixels = (frame: Frame, view: FlatView) => HEX_SIZE * frame.unit * view.scale;

/** The board position under a point of the surface. */
export function boardAt(frame: Frame, view: FlatView, at: Point): Point {
  const drawn = {
    x: (at.x - frame.left - view.x) / view.scale / frame.unit + frame.box.minX,
    y: (at.y - frame.top - view.y) / view.scale / frame.unit + frame.box.minY,
  };
  return unturn(drawn, frame.turned);
}

/** The view that puts a board position at a point of the surface, with tiles of this size. */
export function viewWith(frame: Frame, board: Point, at: Point, tile: number): FlatView {
  const drawn = turn(board, frame.turned);
  const scale = tile / (HEX_SIZE * frame.unit);
  return {
    x: at.x - frame.left - (drawn.x - frame.box.minX) * frame.unit * scale,
    y: at.y - frame.top - (drawn.y - frame.box.minY) * frame.unit * scale,
    scale,
  };
}

/** A tap this close to a spot is about that place, in CSS pixels; for flying closer to it. */
const NEAR = 44;

/**
 * Where a first tap on a board with tiny tiles flies to: the tile under it, or else the spot near it, as a board
 * position. Null for the sea.
 */
export function placeMeant(
  view: GameView,
  targets: readonly AnyTarget[],
  board: Point,
  tile: number,
): Point | null {
  const tap = { x: board.x / HEX_SIZE, y: board.y / HEX_SIZE };
  const tiles = spacesOf(view).map((id) => ({ id, at: hexPoint(id, 1) }));
  const under = tileAt(tap, tiles, 1);
  if (under !== null) return hexPoint(under.id);
  const spot = nearestSpot(tap, targets, NEAR / tile)?.ends[0];
  return spot === undefined ? null : { x: spot.x * HEX_SIZE, y: spot.y * HEX_SIZE };
}
