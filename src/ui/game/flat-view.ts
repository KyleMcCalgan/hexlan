import type { Point } from '../board/geometry';

// Moving and zooming the flat board. Pure maths in CSS pixels, measured from the top left of the box the board fills
// by default; a point p of that box is drawn at p * scale + (x, y).

export interface FlatView {
  x: number;
  y: number;
  scale: number;
}
export interface Size {
  width: number;
  height: number;
}

export const REST: FlatView = { x: 0, y: 0, scale: 1 };
const MIN_SCALE = 0.7;
const MAX_SCALE = 4;
/** The flat drawing of the standard island, in its own units (`bounds` in Board.tsx). */
const STANDARD: Size = { width: 394.4, height: 368 };

/** The largest zoom: a tile of a big board can be made as large on the screen as one of the standard island. */
export function mostZoom(board: Size, box: Size): number {
  const fit = (size: Size) => Math.min(box.width / size.width, box.height / size.height);
  return MAX_SCALE * Math.max(1, fit(STANDARD) / fit(board));
}

const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));

/** Keeps a part of the board in the middle of the box, so it cannot be lost off the screen. */
function hold({ x, y, scale }: FlatView, box: Size): FlatView {
  const along = (shift: number, length: number) =>
    clamp(shift, length / 2 - length * scale, length / 2);
  return { x: along(x, box.width), y: along(y, box.height), scale };
}

export function zoomAt(
  view: FlatView,
  at: Point,
  factor: number,
  box: Size,
  most = MAX_SCALE,
): FlatView {
  const scale = clamp(view.scale * factor, MIN_SCALE, most);
  const k = scale / view.scale;
  return hold({ x: at.x - (at.x - view.x) * k, y: at.y - (at.y - view.y) * k, scale }, box);
}

/** What one or two fingers did: the board stays under them. More fingers count as the first two. */
export function follow(
  view: FlatView,
  before: readonly Point[],
  after: readonly Point[],
  box: Size,
  most = MAX_SCALE,
): FlatView {
  const [a0, b0] = before;
  const [a1, b1] = after;
  if (a0 === undefined || a1 === undefined) return view;
  if (b0 === undefined || b1 === undefined)
    return hold({ ...view, x: view.x + a1.x - a0.x, y: view.y + a1.y - a0.y }, box);
  const middle = (p: Point, q: Point) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  // Fingers that almost touch have no useful distance.
  const reach = (p: Point, q: Point) => Math.max(Math.hypot(p.x - q.x, p.y - q.y), 1);
  const [from, to] = [middle(a0, b0), middle(a1, b1)];
  const slid = { ...view, x: view.x + to.x - from.x, y: view.y + to.y - from.y };
  return zoomAt(slid, to, reach(a1, b1) / reach(a0, b0), box, most);
}
