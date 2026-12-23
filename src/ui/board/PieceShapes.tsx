// Houses, cities and roads of the flat board, drawn here so that they can take any colour. Seen as the tile pictures
// are: everything keeps its place on the ground and heights lean up. All sizes are in drawing units (a tile is 40 from
// centre to corner), around the point on the ground that the piece stands on. The colour picker shows them too.
import type { Point } from './geometry';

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

interface Look {
  seat: Seat;
  /** Another colour than the seat's here and now: a choice of colours. */
  paint?: string | undefined;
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

function Face({ corners, light, seat, paint }: Look & { corners: Corner[]; light: number }) {
  const points = corners
    .map(([x, y, z]) => `${x.toFixed(2)},${(y - z * PIECE_LEAN).toFixed(2)}`)
    .join(' ');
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
    </g>
  );
}
