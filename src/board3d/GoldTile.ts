// The gold tile, made in code: a lit cave in plum-coloured rock, from which a stream of gold runs round the number.
// The same frame, pad and heights as the tiles made in Blender (prototypes/board-3d/scripts/blender/timber_pilot.py).
import * as THREE from 'three';
import { FRAME, LODE } from './palette';
import { own, part, ringOf, Shaper, type P } from './Shaper';

const PLATEAU = 0.66;
const GROUND = 0.64;
const PAD = 0.405;

/** Pointy-top hexagon with rounded corners, `out` from the middle to its sides. */
function outline(out: number, y: number): P[] {
  const round = Math.max(0.004, 0.09 - (0.862 - out));
  return Array.from({ length: 6 }, (_, c) => {
    const mid = ((90 + 60 * c) * Math.PI) / 180;
    const far = (out - round) / Math.cos(Math.PI / 6);
    return Array.from({ length: 4 }, (_, i): P => {
      const a = mid + ((-30 + 20 * i) * Math.PI) / 180;
      return [
        Math.cos(mid) * far + Math.cos(a) * round,
        y,
        Math.sin(mid) * far + Math.sin(a) * round,
      ];
    });
  }).flat();
}

/** A place on the tile: `deg` from the right, against the clock, so that 90 is at the back. */
const polar = (r: number, deg: number, y = GROUND): P => {
  const a = (deg * Math.PI) / 180;
  return [Math.cos(a) * r, y, -Math.sin(a) * r];
};

/** A crag from points given as (along, outwards, height), standing in the direction `deg`. */
function crag(into: Shaper, deg: number, points: readonly P[], colour: number): void {
  const a = (deg * Math.PI) / 180;
  const [cos, sin] = [Math.cos(a), Math.sin(a)];
  into.rock(
    points.map(([along, out, high]): P => [
      cos * out + sin * along,
      GROUND - 0.01 + high,
      -(sin * out - cos * along),
    ]),
    colour,
    deg,
    0.34,
  );
}

/** Where the stream runs, from the cave round the right of the number to the front. */
export const STREAM: readonly (readonly [x: number, z: number, half: number])[] = [
  [0.03, -0.53, 0.07],
  [0.2, -0.52, 0.075],
  [0.4, -0.42, 0.085],
  [0.54, -0.22, 0.09],
  [0.6, 0.02, 0.095],
  [0.55, 0.26, 0.095],
  [0.41, 0.45, 0.1],
  [0.24, 0.57, 0.11],
  [0.1, 0.69, 0.12],
];

function nugget(into: Shaper, [x, y, z]: P, r: number, seed: number): void {
  const points = [
    ...ringOf(5, r, 0, 0, 0, seed),
    ...ringOf(5, r * 0.72, r * 0.85, 0, 0, seed + 0.5),
  ];
  into.rock(
    points.map(([px, py, pz], i): P => [
      x + px * (0.8 + 0.4 * own(seed + i)),
      y + py,
      z + pz * (0.8 + 0.4 * own(seed * 3 + i)),
    ]),
    seed % 2 < 1 ? LODE.gold : LODE.light,
    seed,
    0.3,
  );
}

let tile: THREE.Group | null = null;

export function goldTile(): THREE.Group {
  if (tile !== null) return tile;
  const s = new Shaper();
  s.loft(
    [outline(0.856, 0), outline(0.862, 0.4), outline(0.862, 0.625)],
    FRAME.wall,
    [0.7, 0.94, 1],
  );
  s.loft([outline(0.862, 0.62), outline(0.859, 0.648)], FRAME.rimLow);
  s.loft(
    [outline(0.859, 0.648), outline(0.841, 0.667), outline(0.816, 0.667), outline(0.797, 0.648)],
    FRAME.rim,
    [0.94, 1, 1, 0.92],
  );
  s.loft([outline(0.797, 0.648), outline(0.792, 0.63)], FRAME.rimLow);
  s.face(outline(0.8, GROUND).reverse(), LODE.ground);
  s.loft([ringOf(36, PAD, GROUND), ringOf(36, PAD - 0.012, PLATEAU)], FRAME.pad);
  s.face(ringOf(36, PAD - 0.012, PLATEAU).reverse(), FRAME.pad);

  // The crag with the cave, its shoulders, and smaller rocks down the left.
  crag(
    s,
    97,
    [
      [-0.3, 0.5, 0],
      [0.3, 0.5, 0],
      [-0.26, 0.66, 0],
      [0.26, 0.66, 0],
      [-0.08, 0.73, 0],
      [0.08, 0.73, 0],
      [-0.2, 0.56, 0.26],
      [0.16, 0.56, 0.3],
      [-0.05, 0.6, 0.44],
      [0.08, 0.63, 0.4],
    ],
    LODE.rock,
  );
  crag(
    s,
    138,
    [
      [-0.2, 0.5, 0],
      [0.2, 0.5, 0],
      [0.16, 0.71, 0],
      [-0.1, 0.72, 0],
      [-0.2, 0.62, 0],
      [-0.1, 0.54, 0.22],
      [0.13, 0.55, 0.3],
      [0.02, 0.63, 0.34],
    ],
    LODE.rockDark,
  );
  crag(
    s,
    176,
    [
      [-0.17, 0.51, 0],
      [0.17, 0.5, 0],
      [0.19, 0.6, 0],
      [0.08, 0.72, 0],
      [-0.1, 0.71, 0],
      [-0.18, 0.62, 0],
      [-0.08, 0.55, 0.12],
      [0.1, 0.56, 0.2],
      [0.0, 0.62, 0.22],
    ],
    LODE.rock,
  );
  crag(
    s,
    212,
    [
      [-0.11, 0.52, 0],
      [0.1, 0.5, 0],
      [0.12, 0.6, 0],
      [0.01, 0.68, 0],
      [-0.1, 0.63, 0],
      [-0.04, 0.55, 0.11],
      [0.05, 0.56, 0.13],
    ],
    LODE.rockDark,
  );
  crag(
    s,
    54,
    [
      [-0.13, 0.6, 0],
      [0.12, 0.6, 0],
      [0.1, 0.7, 0],
      [-0.1, 0.71, 0],
      [-0.04, 0.63, 0.15],
      [0.05, 0.64, 0.12],
    ],
    LODE.rockDark,
  );
  // The mouth of the cave, held open by timber.
  const mouth = (x: number, y: number, z = -0.485): P => [x + 0.02, GROUND + y, z];
  s.face([mouth(-0.1, 0), mouth(0.1, 0), mouth(0.085, 0.19), mouth(-0.085, 0.19)], LODE.cave);
  s.beam(mouth(-0.115, 0, -0.47), mouth(-0.092, 0.21, -0.475), 0.034, LODE.wood);
  s.beam(mouth(0.115, 0, -0.47), mouth(0.092, 0.21, -0.475), 0.034, LODE.wood);
  s.beam(mouth(-0.13, 0.215, -0.47), mouth(0.13, 0.215, -0.47), 0.04, LODE.wood, 0.9);

  const g = new Shaper();
  // The stream: a raised band, lighter along the middle.
  const bank = (i: number, side: number, lift: number): P => {
    const [x, z, half] = STREAM[i] ?? [0, 0, 0];
    const [px, pz] = STREAM[Math.max(0, i - 1)] ?? [x, z];
    const [nx, nz] = STREAM[Math.min(STREAM.length - 1, i + 1)] ?? [x, z];
    const long = Math.hypot(nx - px, nz - pz) || 1;
    return [
      x - ((nz - pz) / long) * half * side,
      GROUND + lift,
      z + ((nx - px) / long) * half * side,
    ];
  };
  for (let i = 0; i < STREAM.length - 1; i += 1) {
    const strip = (a: number, la: number, b: number, lb: number, colour: number, shade: number) =>
      g.face(
        [bank(i, a, la), bank(i + 1, a, la), bank(i + 1, b, lb), bank(i, b, lb)],
        colour,
        shade,
      );
    strip(1, 0.002, 0.55, 0.024, LODE.gold, 0.86);
    strip(0.55, 0.024, -0.45, 0.024, LODE.light, i % 2 === 0 ? 1 : 0.95);
    strip(-0.45, 0.024, -1, 0.002, LODE.gold, 0.9);
  }
  // Light deep in the cave.
  g.face(
    [
      mouth(-0.055, 0.0, -0.48),
      mouth(0.055, 0.0, -0.48),
      mouth(0.04, 0.12, -0.48),
      mouth(-0.04, 0.12, -0.48),
    ],
    LODE.gold,
  );
  // Nuggets: a heap at the front left, some in the rock, some washed up along the stream.
  const heap: readonly (readonly [number, number, number, number])[] = [
    [0.6, 238, 0, 0.1],
    [0.56, 255, 0, 0.085],
    [0.69, 249, 0, 0.08],
    [0.62, 247, 0.07, 0.07],
    [0.6, 153, 0.24, 0.06],
    [0.52, 120, 0.02, 0.05],
    [0.61, 194, 0.16, 0.055],
    [0.72, 15, 0, 0.045],
    [0.7, 325, 0, 0.055],
    [0.53, 290, 0, 0.04],
  ];
  heap.forEach(([r, deg, up, size], i) => {
    nugget(g, polar(r, deg, GROUND + up), size, i + 1);
  });
  tile = new THREE.Group();
  tile.add(
    part('lode', s, { roughness: 0.85 }),
    part('gold', g, { roughness: 0.35, emissive: 0xc98a10, emissiveIntensity: 0.28 }),
  );
  tile.updateMatrixWorld(true);
  return tile;
}
