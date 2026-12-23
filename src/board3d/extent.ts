// How far a board reaches. Pure maths, no three.js: the camera and the sun follow these numbers, so a board may have
// any shape and size.
import { hexToWorld, type HexCoord } from './layout';

export interface Extent {
  /** The middle of the land, in board positions. */
  x: number;
  z: number;
  /** From the middle to the far side of the outermost tile. */
  radius: number;
}

/** From the middle of a tile of size 1 to its side. */
const APOTHEM = Math.sqrt(3) / 2;
/** The radius of the standard island: two rings of tiles around the one in the middle. */
export const STANDARD_RADIUS = 5 * APOTHEM;

const span = (values: readonly number[]) => ({
  min: Math.min(...values),
  max: Math.max(...values),
});

export function extentOf(tiles: readonly HexCoord[], size = 1): Extent {
  if (tiles.length === 0) return { x: 0, z: 0, radius: STANDARD_RADIUS * size };
  const at = tiles.map((tile) => hexToWorld(tile, size));
  const xs = span(at.map((p) => p.x));
  const zs = span(at.map((p) => p.z));
  const x = (xs.min + xs.max) / 2;
  const z = (zs.min + zs.max) / 2;
  const far = Math.max(...at.map((p) => Math.hypot(p.x - x, p.z - z)));
  return { x, z, radius: far + APOTHEM * size };
}

/** What the shadow map covers, seen from the sun, and how many pixels it has. */
export interface ShadowBox {
  left: number;
  right: number;
  bottom: number;
  top: number;
  width: number;
  height: number;
}

/** Half of the box that the standard island needs; a smaller one gets the same. */
const REACH = 6.5;
/** Pieces and trees stand up above the outline. */
const ROOM = 0.7;
/** Pixels for one tile size, as on the standard island. */
const DENSITY = 2048 / (2 * REACH);
/** 36 MB of graphics memory. */
const MOST_PIXELS = 9_000_000;

/**
 * The smallest box around the points, given as the sun sees them (x to its right, y up). Shadows on a big board are
 * as sharp as on the standard one, unless that would cost too much memory.
 */
export function shadowBox(
  points: readonly { x: number; y: number }[],
  most = 4096,
  room = MOST_PIXELS,
): ShadowBox {
  const xs = span([-REACH + ROOM, REACH - ROOM, ...points.map((p) => p.x)]);
  const ys = span([-REACH + ROOM, REACH - ROOM, ...points.map((p) => p.y)]);
  const box = {
    left: xs.min - ROOM,
    right: xs.max + ROOM,
    bottom: ys.min - ROOM,
    top: ys.max + ROOM,
  };
  const [w, h] = [box.right - box.left, box.top - box.bottom];
  const density = Math.min(DENSITY, most / w, most / h, Math.sqrt(room / (w * h)));
  return { ...box, width: Math.round(w * density), height: Math.round(h * density) };
}
