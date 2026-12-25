import type { Point } from '../board/geometry';
import { edgeEnds } from './board-geometry';

/** How far the glow stops short of the two corners where the route ends, as a share of an edge. */
const SHORT = 0.1;
/** The lines from the bottom up, with their widths in tile sizes. */
const LINES = [
  ['route-rim', 0.5],
  ['route-light', 0.42],
] as const;
/** The 3D board draws over the picture: this much stays open along the middle, where the roads lie. */
const OPEN = 0.24;

/** The corners along a route, as board positions with a tile size of 1. Its roads are in the order of the way. */
export function routePoints(route: readonly string[]): Point[] {
  const same = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y) < 0.01;
  const ways = route.map((edge) => edgeEnds(edge, 1));
  const [first, second] = ways;
  if (first === undefined) return [];
  const backwards = second?.some((p) => same(p, first[0])) === true;
  let at = backwards ? first[1] : first[0];
  const points = [at];
  for (const [a, b] of ways) {
    at = same(a, at) ? b : a;
    points.push(at);
  }
  const towards = (p: Point | undefined, q: Point | undefined): Point =>
    p === undefined || q === undefined
      ? { x: 0, y: 0 }
      : { x: p.x + (q.x - p.x) * SHORT, y: p.y + (q.y - p.y) * SHORT };
  return [
    towards(points[0], points[1]),
    ...points.slice(1, -1),
    towards(points.at(-1), points.at(-2)),
  ];
}

/** Puts the lines where the route is now. `at` says where a board position is, `unit` how large a tile is. */
function shapeOf(route: readonly string[], unit: number, at: (p: Point) => Point) {
  const points = routePoints(route).map(at);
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
  at: (p: Point) => Point,
): void {
  if (group === null || route.length === 0) return;
  const { d, width } = shapeOf(route, unit, at);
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
}: {
  route: readonly string[];
  unit: number;
  at: (p: Point) => Point;
}) {
  if (route.length === 0) return null;
  const { d, width } = shapeOf(route, unit, at);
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
