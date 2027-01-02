import type { Point } from '../board/geometry';
import { HEX_SIZE, edgeEnds, edgeHexIds, hexPoint, hexPolygonCorners } from './board-geometry';
import { TURN_GAIN } from './tiny-tiles';

// Where things lie on the flat board, and where the board goes on the screen. Pure maths. "Drawing units" are those of
// the SVG (a tile is HEX_SIZE from centre to corner); a turned board has north on the right, like the 3D one.

/** A board position as drawn: a turned board is a quarter turned clockwise. */
export const turn = (p: Point, turned: boolean): Point => (turned ? { x: -p.y, y: p.x } : p);
/** The board position behind a point of the drawing. */
export const unturn = (p: Point, turned: boolean): Point => (turned ? { x: p.y, y: -p.x } : p);

/** How far out to sea a harbour sign stands, its radius on the drawing and the gap kept between two, in tile sizes. */
export const SIGN_OUT = 0.74;
export const SIGN_DRAWN = 0.36;
/** How far ships reach out from the middle of a tile, where its edge is 1. The same as in board3d/BoardScene.ts. */
const SHIPS_OUT = 1.35;
const SIGN_GAP = 0.04;

export interface HarbourSpot {
  /** The middle of the edge that the dock starts at, as drawn. */
  dock: Point;
  /** The middle of the sign. */
  sign: Point;
  /** The way out to sea, in degrees clockwise from east: a multiple of 30. */
  angle: number;
}

/**
 * Where the harbours go. Two that face the same piece of sea, in a bay or a strait, would run through each other:
 * those come closer to their own shore until their signs are apart.
 */
export function harbourSpots(
  edges: readonly string[],
  land: ReadonlySet<string>,
  turned: boolean,
): HarbourSpot[] {
  const places = edges.map((edge) => {
    const [a, b] = edgeEnds(edge).map((p) => turn(p, turned)) as [Point, Point];
    const own = edgeHexIds(edge).find((h) => land.has(h)) ?? edgeHexIds(edge)[0] ?? 'h0,0';
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const from = turn(hexPoint(own), turned);
    const degrees = (Math.atan2(mid.y - from.y, mid.x - from.x) * 180) / Math.PI;
    const angle = (((Math.round(degrees / 30) * 30) % 360) + 360) % 360;
    const way = { x: Math.cos((angle * Math.PI) / 180), y: Math.sin((angle * Math.PI) / 180) };
    return { mid, way, angle, out: SIGN_OUT };
  });
  const signOf = (p: (typeof places)[number]) => ({
    x: p.mid.x + p.way.x * p.out * HEX_SIZE,
    y: p.mid.y + p.way.y * p.out * HEX_SIZE,
  });
  const apart = (2 * SIGN_DRAWN + SIGN_GAP) * HEX_SIZE;
  for (let round = 0; round < 20; round += 1) {
    let close = false;
    for (const [i, a] of places.entries())
      for (const b of places.slice(i + 1)) {
        const [p, q] = [signOf(a), signOf(b)];
        if (Math.hypot(p.x - q.x, p.y - q.y) >= apart) continue;
        close = true;
        a.out = Math.max(0, a.out - 0.04);
        b.out = Math.max(0, b.out - 0.04);
      }
    if (!close) break;
  }
  return places.map((p) => {
    const sign = signOf(p);
    const back = (SIGN_OUT - p.out) * HEX_SIZE;
    return {
      dock: { x: p.mid.x - p.way.x * back, y: p.mid.y - p.way.y * back },
      sign,
      angle: p.angle,
    };
  });
}

export interface Box {
  minX: number;
  minY: number;
  width: number;
  height: number;
}

/** Points around and across the board, harbours included, that the default view keeps in sight. */
export function outline(
  hexIds: readonly string[],
  harbourEdges: readonly string[],
  turned: boolean,
  sea: readonly string[] = [],
): Point[] {
  const land = new Set(hexIds);
  const tiles = hexIds.flatMap((id) => {
    const corners = hexPolygonCorners(id).map((p) => turn(p, turned));
    return corners.flatMap((a, i) => {
      const b = corners[(i + 1) % corners.length] ?? a;
      // The side of the slab shows under the lowest corners.
      return [a, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, { x: a.x, y: a.y + HEX_SIZE * 0.15 }];
    });
  });
  const signs = harbourSpots(harbourEdges, land, turned).flatMap(({ sign }) =>
    Array.from({ length: 8 }, (_, k) => ({
      x: sign.x + Math.cos((k * Math.PI) / 4) * HEX_SIZE * 0.48,
      y: sign.y + Math.sin((k * Math.PI) / 4) * HEX_SIZE * 0.48,
    })),
  );
  const water = sea.flatMap((id) => {
    const corners = hexPolygonCorners(id).map((p) => turn(p, turned));
    return corners.flatMap((a, i) => {
      const b = corners[(i + 1) % corners.length] ?? a;
      return [a, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }];
    });
  });
  // Ships on the shore at the edge of the map lie a little outside it.
  const ships = (sea.length === 0 ? [] : hexIds).flatMap((id) => {
    const centre = turn(hexPoint(id), turned);
    const corners = hexPolygonCorners(id).map((p) => turn(p, turned));
    return corners.map((a, i) => {
      const b = corners[(i + 1) % corners.length] ?? a;
      return {
        x: centre.x + ((a.x + b.x) / 2 - centre.x) * SHIPS_OUT,
        y: centre.y + ((a.y + b.y) / 2 - centre.y) * SHIPS_OUT,
      };
    });
  });
  return [...tiles, ...signs, ...water, ...ships];
}

/** The part of the drawing that is the board: what the SVG shows. */
export function boxOf(points: readonly Point[], margin = HEX_SIZE * 0.12): Box {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const minX = Math.min(...xs) - margin;
  const minY = Math.min(...ys) - margin;
  return {
    minX,
    minY,
    width: Math.max(...xs) + margin - minX,
    height: Math.max(...ys) + margin - minY,
  };
}

export interface Area {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface Placement {
  /** CSS pixels for one drawing unit. */
  unit: number;
  /** Where the drawing's box goes, from the top left of the surface. */
  left: number;
  top: number;
}

const COLUMNS = 26;
const ROWS = 18;
const STEPS = 12;
/** Room kept around the controls, in CSS pixels. */
const CLEAR = 6;

/**
 * The largest size at which the outline fits on the surface without going under a control, in the middle of the room
 * that is left. Like the framing of the 3D board, but flat: the drawing only grows and moves.
 */
export function place(
  points: readonly Point[],
  box: Box,
  width: number,
  height: number,
  obstacles: readonly Area[],
): Placement {
  const margin = Math.max(6, Math.min(width, height) * 0.015);
  const blocked = obstacles.map((o) => ({
    left: o.left - CLEAR,
    top: o.top - CLEAR,
    right: o.right + CLEAR,
    bottom: o.bottom + CLEAR,
  }));
  const at = points.map((p) => ({ x: p.x - box.minX, y: p.y - box.minY }));
  const free = (unit: number): Placement[] => {
    const x0 = margin - Math.min(...at.map((p) => p.x)) * unit;
    const x1 = width - margin - Math.max(...at.map((p) => p.x)) * unit;
    const y0 = margin - Math.min(...at.map((p) => p.y)) * unit;
    const y1 = height - margin - Math.max(...at.map((p) => p.y)) * unit;
    const found: Placement[] = [];
    if (x1 < x0 || y1 < y0) return found;
    for (let c = 0; c <= COLUMNS; c += 1)
      for (let r = 0; r <= ROWS; r += 1) {
        const left = x0 + ((x1 - x0) * c) / COLUMNS;
        const top = y0 + ((y1 - y0) * r) / ROWS;
        const clear = blocked.every((o) =>
          at.every((p) => {
            const x = left + p.x * unit;
            const y = top + p.y * unit;
            return x <= o.left || x >= o.right || y <= o.top || y >= o.bottom;
          }),
        );
        if (clear) found.push({ unit, left, top });
      }
    return found;
  };
  let low = 0.02;
  let high = 40;
  let spots: Placement[] = [];
  for (let i = 0; i < STEPS; i += 1) {
    const unit = Math.sqrt(low * high);
    const found = free(unit);
    if (found.length > 0) {
      low = unit;
      spots = found;
    } else high = unit;
  }
  const mean = {
    left: spots.reduce((sum, s) => sum + s.left, 0) / spots.length,
    top: spots.reduce((sum, s) => sum + s.top, 0) / spots.length,
  };
  const far = (s: Placement) => Math.hypot(s.left - mean.left, s.top - mean.top);
  const best = spots.reduce<Placement | null>(
    (found, s) => (found === null || far(s) < far(found) ? s : found),
    null,
  );
  // Nothing fits between the controls: the whole surface, and the controls lie over the board.
  if (best !== null) return best;
  const unit = Math.min(width / box.width, height / box.height);
  return { unit, left: (width - box.width * unit) / 2, top: (height - box.height * unit) / 2 };
}

/** Whether a board is better turned on an upright screen. Only drawn maps may be. */
export function betterTurned(plain: Placement, turned: Placement): boolean {
  return turned.unit > plain.unit * TURN_GAIN;
}
