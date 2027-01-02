import type { GameView } from '@/engine';
import type { Point } from '../board/geometry';
import { shipEnds } from '../board/sea';
import { edgeEnds } from './board-geometry';

/** How far the glow stops short of the two corners where the route ends, as a share of an edge. */
const SHORT = 0.1;
/** Where along a ship the glow lies beside it. */
const BEND = [0.24, 0.76] as const;
/** The lines from the bottom up, with their widths in tile sizes. */
const LINES = [
  ['route-rim', 0.5],
  ['route-light', 0.42],
] as const;
/** The 3D board draws over the picture: this much stays open along the middle, where the roads lie. */
const OPEN = 0.24;

/** A point of the route. `sea`: it is at the level of the water, where ships lie, and not on the land. */
export type RoutePoint = Point & { sea?: true };
/** Where the ships of a route lie. The glow bends out to them. */
export type Bends = ReadonlyMap<string, readonly [Point, Point]>;
const STRAIGHT: Bends = new Map();

export const shipBends = (view: GameView, route: readonly string[]): Bends =>
  new Map(
    route.flatMap((edge) =>
      view.pieces.ships?.[edge] === undefined ? [] : [[edge, shipEnds(view, edge)] as const],
    ),
  );

/** The corners along a route, as board positions with a tile size of 1. Its roads are in the order of the way. */
export function routePoints(route: readonly string[], bends: Bends = STRAIGHT): RoutePoint[] {
  const same = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y) < 0.01;
  const ways = route.map((edge) => edgeEnds(edge, 1));
  const [first, second] = ways;
  if (first === undefined) return [];
  const backwards = second?.some((p) => same(p, first[0])) === true;
  let at = backwards ? first[1] : first[0];
  const wet = (i: number) => bends.has(route[i] ?? '');
  const corner = (p: Point, i: number): RoutePoint =>
    bends.size > 0 && (wet(i - 1) || i === 0) && (wet(i) || i === ways.length)
      ? { ...p, sea: true }
      : p;
  const points = [corner(at, 0)];
  ways.forEach(([a, b], i) => {
    const on = same(a, at);
    const bend = bends.get(route[i] ?? '');
    if (bend !== undefined) {
      const [from, to] = on ? bend : [bend[1], bend[0]];
      for (const k of BEND)
        points.push({
          x: from.x + (to.x - from.x) * k,
          y: from.y + (to.y - from.y) * k,
          sea: true,
        });
    }
    at = on ? b : a;
    points.push(corner(at, i + 1));
  });
  const towards = (p: RoutePoint | undefined, q: RoutePoint | undefined): RoutePoint =>
    p === undefined || q === undefined
      ? { x: 0, y: 0 }
      : { ...p, x: p.x + (q.x - p.x) * SHORT, y: p.y + (q.y - p.y) * SHORT };
  return [
    towards(points[0], points[1]),
    ...points.slice(1, -1),
    towards(points.at(-1), points.at(-2)),
  ];
}

/** Puts the lines where the route is now. `at` says where a board position is, `unit` how large a tile is. */
function shapeOf(
  route: readonly string[],
  unit: number,
  at: (p: RoutePoint) => Point,
  bends?: Bends,
) {
  const points = routePoints(route, bends).map(at);
  const d =
    points.length === 0
      ? ''
      : `M${points.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L')}`;
  return { d, width: (share: number) => (share * unit).toFixed(1) };
}

/** Moves the glow over the 3D board along with the camera. */
export function moveRoute(
  group: SVGGElement | null,
  route: readonly string[],
  unit: number,
  at: (p: RoutePoint) => Point,
  bends?: Bends,
): void {
  if (group === null || route.length === 0) return;
  const { d, width } = shapeOf(route, unit, at, bends);
  for (const line of group.querySelectorAll('[data-width]')) {
    line.setAttribute('d', d);
    line.setAttribute('stroke-width', width(Number(line.getAttribute('data-width'))));
  }
}

/** The glow along the route on the flat board. It lies under the pieces. */
export function FlatRoute({
  route,
  unit,
  at,
  bends,
}: {
  route: readonly string[];
  unit: number;
  at: (p: RoutePoint) => Point;
  bends?: Bends;
}) {
  if (route.length === 0) return null;
  const { d, width } = shapeOf(route, unit, at, bends);
  return (
    <g className="route" data-testid="route" data-edges={route.join(' ')} aria-hidden="true">
      {LINES.map(([name, share]) => (
        <path key={name} className={name} d={d} strokeWidth={width(share)} />
      ))}
    </g>
  );
}

/** The same over the picture of the 3D board, which moves the lines itself (moveRoute). */
export function RouteOver({
  route,
  houses,
}: {
  route: readonly string[];
  /** Corners with a house or city, which stay in sight. The board places these holes too. */
  houses: readonly string[];
}) {
  if (route.length === 0) return null;
  return (
    <g className="route" data-testid="route" data-edges={route.join(' ')}>
      <mask id="route-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%">
        <rect width="100%" height="100%" fill="white" />
        <path className="route-open" data-width={OPEN} />
        <g fill="black">
          {houses.map((id) => (
            <circle key={id} data-at={id} />
          ))}
        </g>
      </mask>
      <g mask="url(#route-mask)">
        {LINES.map(([name, share]) => (
          <path key={name} className={name} data-width={share} />
        ))}
      </g>
    </g>
  );
}
