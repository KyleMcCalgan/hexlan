import type { Point } from '../board/geometry';
import { edgeEnds } from './board-geometry';
import { distance } from './targets';

/** A road piece covers its edge but for this much at both ends. */
const PIECE_FROM = 0.18;
/** How far from the piece a tap still means it: in CSS pixels, and never further than this share of a tile. */
const REACH = 22;
const MOST_REACH = 0.5;
/** A tap means a road rather than a spot beside it only when it is this much nearer to the road, in tile sizes. */
const CLEARLY = 0.25;

/**
 * The road piece a tap was meant for, or null. A spot where something can be built comes first, so that no road is in
 * the way of building. `unit` is the size of a tile in the units of the tap, `pixels` the same in CSS pixels, and
 * `at` says where a board position (tile size 1) is.
 */
export function roadMeant(
  tap: Point,
  roads: readonly string[],
  spots: readonly { ends: readonly Point[] }[],
  { unit, pixels, at }: { unit: number; pixels: number; at: (p: Point) => Point },
): string | null {
  const reach = Math.min(REACH / pixels, MOST_REACH);
  let best: string | null = null;
  let nearest = reach;
  for (const id of roads) {
    const far = distance(tap, edgeEnds(id, 1).map(at), PIECE_FROM) / unit;
    if (far <= nearest) {
      nearest = far;
      best = id;
    }
  }
  if (best === null) return null;
  const spot = Math.min(...spots.map((s) => distance(tap, s.ends.map(at)) / unit));
  return nearest + CLEARLY < spot ? best : null;
}
