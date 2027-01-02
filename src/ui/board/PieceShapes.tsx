// Houses, cities, roads and ships of the flat board, drawn here so that they can take any colour. Seen as the tile pictures
// are: everything keeps its place on the ground and heights lean up. All sizes are in drawing units (a tile is 40 from
// centre to corner), around the point on the ground that the piece stands on. The colour picker shows them too.
import { toPoints, type Point } from './geometry';

type Seat = 1 | 2 | 3 | 4;

/** Pieces lean further than the ground pictures do, so that their walls can be seen on a small screen. */
const PIECE_LEAN = 0.75;
/** A part of a drawing around one house or city, for showing one on its own. */
export const PIECE_VIEWBOX = '-16 -30 32 40';

const FILL: Record<Seat, string> = {
  1: 'fill-seat-1',
  2: 'fill-seat-2',
  3: 'fill-seat-3',
  4: 'fill-seat-4',
};

export interface Look {
  seat: Seat;
  /** Another colour than the seat's here and now: a choice of colours. */
  paint?: string | undefined;
  /** One light band across the piece, or two: a neutral colour, which belongs to nobody. */
  mark?: 1 | 2 | undefined;
}

/** A corner of a piece: on the ground at (x, y), this high. */
type Corner = [x: number, y: number, z: number];

/** How much light a face gets: the sun stands to the right and in front, as on the 3D board. */
const LIGHT = {
  top: 0.16,
  right: 0.04,
  front: -0.14,
  left: -0.3,
  roofLeft: -0.14,
  roofRight: 0.24,
};

const pointsOf = (corners: readonly Corner[]) =>
  corners.map(([x, y, z]) => `${x.toFixed(2)},${(y - z * PIECE_LEAN).toFixed(2)}`).join(' ');

/** The bands of a neutral piece. `across` gives the line of the band that lies this far from the middle. */
function Bands({ mark, across }: { mark: Look['mark']; across: (off: number) => Corner[] }) {
  if (mark === undefined) return null;
  return (mark === 1 ? [0] : [-1, 1]).map((off) => (
    <polyline
      key={off}
      points={pointsOf(across(off))}
      fill="none"
      stroke="#fff6df"
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
  ));
}

function Face({ corners, light, seat, paint }: Look & { corners: Corner[]; light: number }) {
  const points = pointsOf(corners);
  return (
    <>
      <polygon
        points={points}
        className={FILL[seat]}
        style={paint === undefined ? undefined : { fill: paint }}
      />
      <polygon
        points={points}
        className="stroke-ink-900"
        fill={light > 0 ? 'white' : 'black'}
        fillOpacity={Math.abs(light)}
        strokeWidth="0.9"
        strokeLinejoin="round"
      />
    </>
  );
}

/** A house with walls up to `wall` and the ridge of its roof at `ridge`, running from front to back. */
function Gable({
  x,
  wide,
  deep,
  wall,
  ridge,
  ...look
}: Look & { x: number; wide: number; deep: number; wall: number; ridge: number }) {
  const [l, r] = [x - wide, x + wide];
  const eaves = wide + 1;
  return (
    <>
      <Face
        {...look}
        light={LIGHT.front}
        corners={[
          [l, deep, 0],
          [r, deep, 0],
          [r, deep, wall],
          [x, deep, ridge],
          [l, deep, wall],
        ]}
      />
      <Face
        {...look}
        light={LIGHT.roofLeft}
        corners={[
          [x - eaves, deep + 0.6, wall - 0.8],
          [x, deep + 0.6, ridge],
          [x, -deep, ridge],
          [x - eaves, -deep, wall - 0.8],
        ]}
      />
      <Face
        {...look}
        light={LIGHT.roofRight}
        corners={[
          [x, deep + 0.6, ridge],
          [x + eaves, deep + 0.6, wall - 0.8],
          [x + eaves, -deep, wall - 0.8],
          [x, -deep, ridge],
        ]}
      />
      <Bands
        mark={look.mark}
        across={(off) => [
          [x - eaves, off * deep * 0.5, wall - 0.8],
          [x, off * deep * 0.5, ridge],
          [x + eaves, off * deep * 0.5, wall - 0.8],
        ]}
      />
    </>
  );
}

const door = (x: number, deep: number) => (
  <rect
    x={x - 1.6}
    y={deep - 4.2}
    width="3.2"
    height="4.2"
    rx="1.4"
    className="fill-ink-900"
    fillOpacity="0.7"
  />
);

interface PieceProps extends Look {
  /** The point on the ground that the piece stands on. */
  at?: Point;
}

/** A settlement: a small house with a roof. */
export function HouseShape({ at = { x: 0, y: 0 }, ...look }: PieceProps) {
  return (
    <g transform={`translate(${at.x} ${at.y})`}>
      <ellipse cx="1" cy="4" rx="10" ry="4.5" fill="black" fillOpacity="0.25" />
      <Gable {...look} x={0} wide={6.5} deep={4.5} wall={8} ridge={15} />
      {door(0, 4.5)}
    </g>
  );
}

/** A city: a longer hall with a taller tower beside it, clearly bigger than a house. */
export function CityShape({ at = { x: 0, y: 0 }, ...look }: PieceProps) {
  const [left, right, deep, high] = [-12, -3, 4.5, 21];
  const peak: Corner = [(left + right) / 2, 0, 31];
  return (
    <g transform={`translate(${at.x} ${at.y})`}>
      <ellipse cx="0" cy="4" rx="15" ry="6" fill="black" fillOpacity="0.25" />
      <Gable {...look} x={5} wide={8} deep={5} wall={10} ridge={18} />
      {door(6, 5)}
      <Face
        {...look}
        light={LIGHT.front}
        corners={[
          [left, deep, 0],
          [right, deep, 0],
          [right, deep, high],
          [left, deep, high],
        ]}
      />
      <Face
        {...look}
        light={LIGHT.roofLeft}
        corners={[[left - 0.8, -deep, high], [left - 0.8, deep + 0.6, high], peak]}
      />
      <Face
        {...look}
        light={LIGHT.top}
        corners={[[right + 0.8, -deep, high], [left - 0.8, -deep, high], peak]}
      />
      <Face
        {...look}
        light={LIGHT.roofRight}
        corners={[[right + 0.8, deep + 0.6, high], [right + 0.8, -deep, high], peak]}
      />
      <Face
        {...look}
        light={LIGHT.right}
        corners={[[left - 0.8, deep + 0.6, high], [right + 0.8, deep + 0.6, high], peak]}
      />
      <rect
        x={(left + right) / 2 - 1.5}
        y={deep - 12}
        width="3"
        height="4.5"
        rx="1.4"
        className="fill-ink-900"
        fillOpacity="0.7"
      />
    </g>
  );
}

/** How much of its edge a road covers, how wide it is and how high. */
const ROAD = { length: 0.64, wide: 7, high: 5.5 };

/** A road: a thick beam along the edge between two corners, with a top and the sides that can be seen. */
export function RoadShape({ from, to, ...look }: Look & { from: Point; to: Point }) {
  const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  const along = { x: (to.x - from.x) / length, y: (to.y - from.y) / length };
  const mid = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
  const [half, side] = [(length * ROAD.length) / 2, ROAD.wide / 2];
  const corner = (a: number, b: number): Point => ({
    x: mid.x + along.x * a * half - along.y * b * side,
    y: mid.y + along.y * a * half + along.x * b * side,
  });
  const ground = [corner(1, 1), corner(-1, 1), corner(-1, -1), corner(1, -1)];
  const sides = ground.flatMap((a, i) => {
    const b = ground[(i + 1) % ground.length] ?? a;
    // Only a side that faces down the screen, towards the reader, can be seen.
    const out = { x: (a.x + b.x) / 2 - mid.x, y: (a.y + b.y) / 2 - mid.y };
    if (out.y <= 0.01) return [];
    return [{ a, b, light: out.x >= 0 ? LIGHT.front : LIGHT.left }];
  });
  return (
    <g>
      <polygon
        points={ground.map((p) => `${(p.x + 1).toFixed(2)},${(p.y + 2.5).toFixed(2)}`).join(' ')}
        fill="black"
        fillOpacity="0.25"
      />
      {sides.map(({ a, b, light }, i) => (
        <Face
          key={i}
          {...look}
          light={light}
          corners={[
            [a.x, a.y, 0],
            [b.x, b.y, 0],
            [b.x, b.y, ROAD.high],
            [a.x, a.y, ROAD.high],
          ]}
        />
      ))}
      <Face {...look} light={LIGHT.top} corners={ground.map((p) => [p.x, p.y, ROAD.high])} />
      <Bands
        mark={look.mark}
        across={(off) =>
          ([-1, 1] as const).map((side): Corner => {
            const p = corner(off * 0.35, side * 0.9);
            return [p.x, p.y, ROAD.high];
          })
        }
      />
    </g>
  );
}

/** Half the length of a ship and half its width, how high its sides are, and how high its mast. */
const SHIP = { long: 14.5, wide: 6, high: 5, mast: 25 };
/** The rail of the hull from the bow round to the stern, in shares of its length and width; the third is its height. */
const RAIL: readonly Corner[] = [
  [1, 0, 1.55],
  [0.62, 0.72, 1.1],
  [0.1, 1, 0.95],
  [-0.5, 0.95, 1.1],
  [-0.94, 0.62, 1.5],
  [-0.94, -0.62, 1.5],
  [-0.5, -0.95, 1.1],
  [0.1, -1, 0.95],
  [0.62, -0.72, 1.1],
];

/** The points on the outside of all these: what is seen of a solid body. */
function around(points: readonly Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  const half = (all: readonly Point[]) => {
    const line: Point[] = [];
    for (const p of all) {
      for (let [a, b] = [line.at(-2), line.at(-1)]; a && b; [a, b] = [line.at(-2), line.at(-1)]) {
        if ((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x) > 0) break;
        line.pop();
      }
      line.push(p);
    }
    return line.slice(0, -1);
  };
  return [...half(sorted), ...half(sorted.reverse())];
}

/** A ship on the water along an edge: a round hull with a big sail, both in the player's colour. */
export function ShipShape({ from, to, ...look }: Look & { from: Point; to: Point }) {
  const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  const straight = Math.abs(to.x - from.x) < 0.01 * length;
  // The bow to the right, or up the screen: as on the 3D board.
  const s = (straight ? to.y > from.y : to.x < from.x) ? -1 : 1;
  const along = { x: (s * (to.x - from.x)) / length, y: (s * (to.y - from.y)) / length };
  const mid = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
  const at = (a: number, b: number, z: number): Corner => [
    along.x * a * SHIP.long - along.y * b * SHIP.wide,
    along.y * a * SHIP.long + along.x * b * SHIP.wide,
    z,
  ];
  const seen = ([x, y, z]: Corner): Point => ({ x, y: y - z * PIECE_LEAN });
  const rail = RAIL.map(([a, b, h]) => at(a, b, h * SHIP.high));
  const keel = RAIL.map(([a, b]) => at(a * 0.82, b * 0.72, 0));
  const body = toPoints(around([...rail, ...keel].map(seen)));
  const well = toPoints(
    RAIL.map(([a, b, h]) => seen(at(a * 0.78 - 0.02, b * 0.6, h * SHIP.high - 0.6))),
  );
  // The sail hangs across the ship but turned towards the reader, so that it is wide whichever way the ship lies.
  const foot = seen(at(0, 0, SHIP.high * 0.9));
  const [top, low] = [foot.y - SHIP.mast * PIECE_LEAN, foot.y - 3.2];
  const lean = along.x * 1.6;
  const sailAt = (u: number, v: number): Point => {
    const wide = 7.2 + 1.6 * v;
    return {
      x: foot.x + u * wide + lean * (1 + 2.4 * Math.sin(Math.PI * v) * (1 - u * u * 0.4)),
      y:
        top +
        1.5 +
        (low - top - 1.5) * v +
        Math.abs(u) * (v > 0.5 ? -1.2 : 0.4) -
        u * along.y * 1.4,
    };
  };
  const row = (v: number, back = false) => {
    const us = [-1, -0.5, 0, 0.5, 1].map((u) => sailAt(u, v));
    return back ? us.reverse() : us;
  };
  const rows = [0, 0.2, 0.4, 0.6, 0.8, 1];
  const sail = toPoints([
    ...row(0),
    ...rows.slice(1, -1).map((v) => sailAt(1, v)),
    ...row(1, true),
    ...rows
      .slice(1, -1)
      .reverse()
      .map((v) => sailAt(-1, v)),
  ]);
  const band = toPoints([...row(0.36), ...row(0.62, true)]);
  const shade = toPoints([
    ...rows.map((v) => sailAt(0.35, v)),
    ...[...rows].reverse().map((v) => sailAt(1, v)),
  ]);
  const fill =
    look.paint === undefined ? { className: FILL[look.seat] } : { style: { fill: look.paint } };
  return (
    <g transform={`translate(${mid.x.toFixed(2)} ${mid.y.toFixed(2)})`}>
      {/* The wake: light water round the hull sets any colour off from the sea. */}
      <polygon
        points={toPoints(around(RAIL.map(([a, b]) => seen(at(a * 1.12, b * 1.45, 0)))))}
        fill="#e9fbff"
        fillOpacity="0.55"
      />
      <polygon points={body} {...fill} />
      <polygon
        points={body}
        className="stroke-ink-900"
        fill="black"
        fillOpacity="0.2"
        strokeWidth="1"
        strokeLinejoin="round"
      />
      <polygon points={well} fill="#c48b52" stroke="#5b3a1e" strokeWidth="0.7" />
      <line
        x1={foot.x}
        y1={foot.y}
        x2={foot.x}
        y2={top - 2}
        className="stroke-ink-900"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <polygon points={sail} {...fill} />
      {look.mark === undefined ? (
        <polygon points={band} fill="#fff6df" />
      ) : (
        <Bands
          mark={look.mark}
          across={(off) => row(0.5 + off * 0.2).map(({ x, y }): Corner => [x, y, 0])}
        />
      )}
      <polygon points={shade} fill="black" fillOpacity="0.13" />
      <polygon
        points={sail}
        fill="none"
        className="stroke-ink-900"
        strokeWidth="1"
        strokeLinejoin="round"
      />
    </g>
  );
}
