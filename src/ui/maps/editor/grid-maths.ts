import type { EdgeId, HexId } from '@/engine';
import { hexCenter, type Point } from '../../board/geometry';
import { HEX_SIZE, edgeEnds, edgeHexIds, hexPoint, parseHex } from '../../game/board-geometry';
import type { FlatView, Size } from '../../game/flat-view';
import type { Room } from './shape';

// The endless grid: where a finger is on it, and which part of it is on the screen. A point p of the grid is drawn at
// p * scale + (x, y), in CSS pixels from the top left of the surface.

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

const WIDTH = Math.sqrt(3) * HEX_SIZE;
const MIN_SCALE = 0.3;
const MAX_SCALE = 2.2;
/** An empty grid and small maps are not blown up beyond this. */
const REST_SCALE = 0.85;
const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));

export const toGrid = (view: FlatView, p: Point): Point => ({
  x: (p.x - view.x) / view.scale,
  y: (p.y - view.y) / view.scale,
});

/** The hex around a point of the grid. */
export function hexAt({ x, y }: Point): HexId {
  const fr = y / (1.5 * HEX_SIZE);
  const fq = x / WIDTH - fr / 2;
  let q = Math.round(fq);
  let r = Math.round(fr);
  const s = Math.round(-fq - fr);
  const [dq, dr, ds] = [Math.abs(q - fq), Math.abs(r - fr), Math.abs(s + fq + fr)];
  if (dq > dr && dq > ds) q = -r - s;
  else if (dr > ds) r = -q - s;
  return `h${q},${r}`;
}

/** All hexes a quick finger went over between two moves. */
export function hexesBetween(a: Point, b: Point): HexId[] {
  const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / (HEX_SIZE / 3)));
  const out = Array.from({ length: steps + 1 }, (_, i) =>
    hexAt({ x: a.x + ((b.x - a.x) * i) / steps, y: a.y + ((b.y - a.y) * i) / steps }),
  );
  return [...new Set(out)];
}

/** How far the sign of a harbour stands off the coast, in hex sizes. */
const SIGN = 0.55;
/** A free place lies close to its side: in a narrow bay the places of all sides would meet further out. */
export const FREE_PLACE = 0.2;

/** The sign of a harbour: out on the water, in front of the middle of its side. */
export function portPoint(edge: EdgeId, tiles: ReadonlySet<HexId>, off = SIGN): Point {
  const [a, b] = edgeEnds(edge);
  const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const water = edgeHexIds(edge).find((h) => !tiles.has(h));
  if (water === undefined) return middle;
  const out = hexPoint(water);
  const k = (off * HEX_SIZE) / Math.hypot(out.x - middle.x, out.y - middle.y);
  return { x: middle.x + (out.x - middle.x) * k, y: middle.y + (out.y - middle.y) * k };
}

/** The nearest of these points, unless all of them are further away than `reach`. */
export function nearest<T>(items: readonly T[], at: (item: T) => Point, p: Point, reach: number) {
  let best: T | null = null;
  let least = reach;
  for (const item of items) {
    const q = at(item);
    const away = Math.hypot(q.x - p.x, q.y - p.y);
    if (away <= least) [best, least] = [item, away];
  }
  return best;
}

/** The next hex in a direction. Up and down go in a zigzag, so that they stay in the same column. */
export function stepHex(hex: HexId, key: Arrow): HexId {
  const { q, r } = parseHex(hex) ?? { q: 0, r: 0 };
  if (key === 'ArrowLeft') return `h${q - 1},${r}`;
  if (key === 'ArrowRight') return `h${q + 1},${r}`;
  const down = key === 'ArrowDown' ? 1 : -1;
  const column = 2 * q + r + (r % 2 === 0 ? 1 : -1);
  return `h${(column - r - down) / 2},${r + down}`;
}

export type Arrow = 'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown';
export const isArrow = (key: string): key is Arrow =>
  ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(key);

/** The next point in a direction, a little to the side counting as further. Null at the end. */
export function stepPoint<T>(items: readonly T[], at: (item: T) => Point, from: Point, key: Arrow) {
  const flat = key === 'ArrowLeft' || key === 'ArrowRight';
  const sign = key === 'ArrowRight' || key === 'ArrowDown' ? 1 : -1;
  let best: T | null = null;
  let least = Infinity;
  for (const item of items) {
    const p = at(item);
    const [dx, dy] = [p.x - from.x, p.y - from.y];
    const ahead = sign * (flat ? dx : dy);
    const aside = Math.abs(flat ? dy : dx);
    if (ahead < 1 || aside > 2 * ahead) continue;
    const cost = ahead + 2 * aside;
    if (cost < least) [best, least] = [item, cost];
  }
  return best;
}

/** Shows these hexes as large as they fit into a box of the surface. */
export function fitView(tiles: readonly HexId[], box: Box): FlatView {
  const points = tiles.length === 0 ? [{ x: 0, y: 0 }] : tiles.map((h) => hexPoint(h));
  // Room for a harbour on every side.
  const pad = HEX_SIZE * (tiles.length === 0 ? 1 : 1.9);
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const [minX, maxX, minY, maxY] = [
    Math.min(...xs),
    Math.max(...xs),
    Math.min(...ys),
    Math.max(...ys),
  ];
  const scale = clamp(
    Math.min(box.width / (maxX - minX + 2 * pad), box.height / (maxY - minY + 2 * pad)),
    MIN_SCALE,
    REST_SCALE,
  );
  return {
    x: box.left + box.width / 2 - ((minX + maxX) / 2) * scale,
    y: box.top + box.height / 2 - ((minY + maxY) / 2) * scale,
    scale,
  };
}

/** Keeps the middle of the screen where land can be, so that nobody gets lost at sea. */
function hold({ x, y, scale }: FlatView, size: Size, room: Room): FlatView {
  const min = hexCenter({ q: (room.left - room.top) / 2, r: room.top }, HEX_SIZE);
  const max = hexCenter({ q: (room.right - room.bottom) / 2, r: room.bottom }, HEX_SIZE);
  return {
    x: clamp(x, size.width / 2 - max.x * scale, size.width / 2 - min.x * scale),
    y: clamp(y, size.height / 2 - max.y * scale, size.height / 2 - min.y * scale),
    scale,
  };
}

export function zoomGrid(v: FlatView, at: Point, factor: number, size: Size, room: Room): FlatView {
  const scale = clamp(v.scale * factor, MIN_SCALE, MAX_SCALE);
  const k = scale / v.scale;
  return hold({ x: at.x - (at.x - v.x) * k, y: at.y - (at.y - v.y) * k, scale }, size, room);
}

/** The grid stays under one finger or two. More fingers count as the first two. */
export function moveGrid(
  v: FlatView,
  before: readonly Point[],
  after: readonly Point[],
  size: Size,
  room: Room,
): FlatView {
  const [a0, b0] = before;
  const [a1, b1] = after;
  if (a0 === undefined || a1 === undefined) return v;
  if (b0 === undefined || b1 === undefined)
    return hold({ ...v, x: v.x + a1.x - a0.x, y: v.y + a1.y - a0.y }, size, room);
  const from = { x: (a0.x + b0.x) / 2, y: (a0.y + b0.y) / 2 };
  const to = { x: (a1.x + b1.x) / 2, y: (a1.y + b1.y) / 2 };
  const reach = (p: Point, q: Point) => Math.max(Math.hypot(p.x - q.x, p.y - q.y), 1);
  const slid = { ...v, x: v.x + to.x - from.x, y: v.y + to.y - from.y };
  return zoomGrid(slid, to, reach(a1, b1) / reach(a0, b0), size, room);
}

/** Moves the grid just as far as needed to have a point inside a box of the surface. */
export function reveal(v: FlatView, p: Point, box: Box): FlatView {
  const at = { x: p.x * v.scale + v.x, y: p.y * v.scale + v.y };
  const edge = HEX_SIZE * v.scale;
  const into = (n: number, start: number, length: number) =>
    clamp(n, start + edge, Math.max(start + edge, start + length - edge));
  return {
    ...v,
    x: v.x + into(at.x, box.left, box.width) - at.x,
    y: v.y + into(at.y, box.top, box.height) - at.y,
  };
}
