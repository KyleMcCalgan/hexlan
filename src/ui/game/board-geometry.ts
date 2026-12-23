import { hexCenter, hexCorners, type HexCoord, type Point } from '../board/geometry';

/**
 * Pixel positions for the engine's board ids (docs/03-game-engine/board-representation.md), worked
 * out from the id text alone so the UI imports no engine code. Pointy-top hexes; corners run
 * N, NE, SE, S, SW, NW. `tests/ui/board-geometry.test.ts` checks this against the engine topology.
 */
export const HEX_SIZE = 40;

const HEX_RE = /^h(-?\d+),(-?\d+)$/;
const VERTEX_RE = /^v(-?\d+),(-?\d+)([NS])$/;
const EDGE_RE = /^e(-?\d+),(-?\d+)(NE|E|SE)$/;

export function parseHex(id: string): HexCoord | null {
  const m = HEX_RE.exec(id);
  return m === null ? null : { q: Number(m[1]), r: Number(m[2]) };
}

export function hexPoint(id: string, size = HEX_SIZE): Point {
  const c = parseHex(id) ?? { q: 0, r: 0 };
  return hexCenter(c, size);
}

export function hexPolygonCorners(id: string, size = HEX_SIZE): Point[] {
  return hexCorners(hexPoint(id, size), size);
}

export function vertexPoint(id: string, size = HEX_SIZE): Point {
  const m = VERTEX_RE.exec(id);
  if (m === null) return { x: 0, y: 0 };
  const c = hexCenter({ q: Number(m[1]), r: Number(m[2]) }, size);
  return { x: c.x, y: c.y + (m[3] === 'N' ? -size : size) };
}

/** The land hexes around a vertex (only ids that exist on the board are kept by the caller). */
export function vertexHexIds(id: string): string[] {
  const m = VERTEX_RE.exec(id);
  if (m === null) return [];
  const a = Number(m[1]);
  const b = Number(m[2]);
  const ids =
    m[3] === 'N'
      ? [
          `h${String(a)},${String(b)}`,
          `h${String(a)},${String(b - 1)}`,
          `h${String(a + 1)},${String(b - 1)}`,
        ]
      : [
          `h${String(a)},${String(b)}`,
          `h${String(a - 1)},${String(b + 1)}`,
          `h${String(a)},${String(b + 1)}`,
        ];
  return ids;
}

export function edgeEnds(id: string, size = HEX_SIZE): [Point, Point] {
  const m = EDGE_RE.exec(id);
  if (m === null)
    return [
      { x: 0, y: 0 },
      { x: 0, y: 0 },
    ];
  const c = hexCorners(hexCenter({ q: Number(m[1]), r: Number(m[2]) }, size), size);
  const [n, ne, se, s] = [c[0], c[1], c[2], c[3]] as [Point, Point, Point, Point];
  if (m[3] === 'NE') return [n, ne];
  if (m[3] === 'E') return [ne, se];
  return [se, s];
}

/** The two hexes an edge lies between (one may be sea). */
export function edgeHexIds(id: string): string[] {
  const m = EDGE_RE.exec(id);
  if (m === null) return [];
  const q = Number(m[1]);
  const r = Number(m[2]);
  const own = `h${String(q)},${String(r)}`;
  const other =
    m[3] === 'NE'
      ? `h${String(q + 1)},${String(r - 1)}`
      : m[3] === 'E'
        ? `h${String(q + 1)},${String(r)}`
        : `h${String(q)},${String(r + 1)}`;
  return [own, other];
}

/**
 * The outer shore of every island, corner after corner, a little out to sea. Built from the sides that only one tile
 * has. The shores of lakes are left out.
 */
export function coastlines(hexIds: readonly string[], size = HEX_SIZE): Point[][] {
  const key = (p: Point) => `${Math.round((p.x / size) * 100)},${Math.round((p.y / size) * 100)}`;
  const sides = new Map<string, { from: Point; to: Point }>();
  /** The middles of the tiles around each corner. */
  const around = new Map<string, Point[]>();
  for (const id of hexIds) {
    const corners = hexPolygonCorners(id, size);
    corners.forEach((from, i) => {
      const to = corners[(i + 1) % corners.length] ?? from;
      around.set(key(from), [...(around.get(key(from)) ?? []), hexPoint(id, size)]);
      // The neighbour has the same side the other way round.
      if (!sides.delete(`${key(to)} ${key(from)}`))
        sides.set(`${key(from)} ${key(to)}`, { from, to });
    });
  }
  /** Away from the land: every side of the line moves out by the same distance. */
  const outwards = (p: Point): Point => {
    const land = around.get(key(p)) ?? [];
    const dx = p.x - land.reduce((sum, c) => sum + c.x, 0) / land.length;
    const dy = p.y - land.reduce((sum, c) => sum + c.y, 0) / land.length;
    const k = (COAST_OUT * size) / Math.hypot(dx, dy);
    return { x: p.x + dx * k, y: p.y + dy * k };
  };
  const next = new Map([...sides.values()].map((s) => [key(s.from), s]));
  const lines: Point[][] = [];
  for (const [start] of next) {
    const line: Point[] = [];
    let area = 0;
    let at = start;
    for (let side = next.get(at); side !== undefined; side = next.get(at)) {
      next.delete(at);
      line.push(side.from);
      area += side.from.x * side.to.y - side.to.x * side.from.y;
      at = key(side.to);
    }
    // Land lies to the right on the way round an island, so the way round a lake goes against the clock.
    if (area > 0) lines.push(line.map(outwards));
  }
  return lines;
}
/** In tile sizes. */
const COAST_OUT = 0.23;

/** A closed SVG path through these points. */
export function closedPath(points: readonly Point[]): string {
  return points.length === 0
    ? ''
    : `M${points.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L')}Z`;
}

export function bounds(points: Point[], margin: number) {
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
