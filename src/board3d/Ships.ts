// The players' ships and the pirate, made in code. The water is at height 0, the bow points along +x. Lengths are in
// tile sizes. A player's colour goes over everything called `Seat_Colour`, as on houses and roads.
import * as THREE from 'three';
import { HULL, PIRATE } from './palette';
import { part, Shaper, type P } from './Shaper';

/** A cut through a hull: how far along, half as wide as the deck, and how high the side is there. */
type Station = readonly [along: number, half: number, high: number];

const SHIP: readonly Station[] = [
  [-0.34, 0.085, 0.2],
  [-0.24, 0.125, 0.165],
  [-0.04, 0.145, 0.14],
  [0.14, 0.125, 0.145],
  [0.27, 0.07, 0.18],
  [0.36, 0.012, 0.225],
];

/** The outline of the hull at a level: along the left side to the bow and back along the right one. */
function around(stations: readonly Station[], wide: number, level: (high: number) => number): P[] {
  const side = (s: 1 | -1) =>
    stations.map(([x, half, high]): P => [
      x * (1 - (1 - wide) * 0.12),
      level(high),
      half * wide * s,
    ]);
  return [...side(-1), ...side(1).reverse()];
}

/** The side of a hull with its rail, from under the water up. */
function hull(into: Shaper, stations: readonly Station[], colour: number, rail: number): void {
  const rings = [
    around(stations, 0.55, () => -0.06),
    around(stations, 0.86, (h) => h * 0.4),
    around(stations, 1, (h) => h * 0.78),
  ];
  into.loft(rings, colour, [0.62, 0.74, 0.86]);
  into.loft(
    [
      around(stations, 1, (h) => h * 0.78),
      around(stations, 1.1, (h) => h * 0.8),
      around(stations, 1.1, (h) => h),
      around(stations, 0.64, (h) => h),
      around(stations, 0.62, (h) => h - 0.05),
    ],
    rail,
    [0.9, 0.95, 1, 1, 0.7],
  );
}

function deck(into: Shaper, stations: readonly Station[], colour: number): void {
  for (let i = 0; i < stations.length - 1; i += 1) {
    const [a, b] = [stations[i], stations[i + 1]];
    if (a === undefined || b === undefined) continue;
    const at = ([x, half, high]: Station, s: number): P => [
      x * 0.97,
      high - 0.045,
      half * 0.66 * s,
    ];
    into.face([at(a, 1), at(b, 1), at(b, -1), at(a, -1)], colour, i % 2 === 0 ? 1 : 0.9);
  }
}

interface SailPlan {
  /** Where the mast stands, how high the sail begins and ends, half as wide as it is there. */
  x: number;
  low: number;
  high: number;
  foot: number;
  head: number;
  /** How far the wind blows it out, and how far its foot stands out before its head. */
  belly: number;
  rake: number;
  /** The direction it faces, in radians from the bow towards the near side. */
  brace: number;
}

/** A point of a sail: `v` from its head (0) to its foot (1), `u` across from -1 to 1, `off` in front of the cloth. */
function onSail(plan: SailPlan, v: number, u: number, off = 0): P {
  const half = plan.head + (plan.foot - plan.head) * v;
  const full = Math.sin(Math.PI * (0.12 + 0.76 * v)) * (1 - 0.55 * u * u);
  const out = plan.belly * full + 0.02 + plan.rake * v + off;
  const across = u * half;
  const [cos, sin] = [Math.cos(plan.brace), Math.sin(plan.brace)];
  return [
    plan.x + out * cos - across * sin,
    plan.high + (plan.low - plan.high) * v,
    out * sin + across * cos,
  ];
}

/** A square sail full of wind. `paint` gives the colour of a patch, by its row from the top and its column. */
function sail(
  into: Shaper,
  plan: SailPlan,
  rows: number,
  columns: number,
  paint: (row: number, column: number) => number | null,
): void {
  const at = (row: number, column: number) => onSail(plan, row / rows, (column / columns) * 2 - 1);
  for (let r = 0; r < rows; r += 1)
    for (let c = 0; c < columns; c += 1) {
      const colour = paint(r, c);
      if (colour === null) continue;
      const shade = 0.9 + 0.1 * Math.sin((Math.PI * (c + 0.5)) / columns);
      into.sheet(
        [at(r, c), at(r, c + 1), at(r + 1, c + 1), at(r + 1, c)],
        colour,
        shade,
        shade * 0.86,
      );
    }
}

const yard = (into: Shaper, { x, high, head, brace }: SailPlan, wide: number, colour: number) => {
  const [dx, dz] = [-Math.sin(brace) * (head + 0.03), Math.cos(brace) * (head + 0.03)];
  const [ox, oz] = [Math.cos(brace) * 0.03, Math.sin(brace) * 0.03];
  into.beam([x + ox - dx, high, oz - dz], [x + ox + dx, high, oz + dz], wide, colour);
};

/** Light water round a hull, which sets it off from the sea whatever its colour. */
function wake(stations: readonly Station[]): THREE.Mesh {
  const at = new Shaper();
  const ring = around(stations, 1.75, () => 0.014).map(([x, y, z]): P => [x * 1.06, y, z]);
  at.face(ring.reverse(), 0xffffff);
  const water = new THREE.MeshBasicMaterial({
    color: 0xe9fbff,
    transparent: true,
    opacity: 0.6,
    depthWrite: false,
  });
  water.toneMapped = false;
  const mesh = new THREE.Mesh(at.done(), water);
  mesh.name = 'Wake';
  mesh.renderOrder = 5;
  return mesh;
}

let ship: THREE.Group | null = null;

/**
 * A player's ship: a round hull and one big sail in the player's colour, with a light band across it. The parts called
 * `Sail_...` face +z and are turned on their own: whichever way a ship lies, its sail is seen from the front.
 */
export function shipModel(): THREE.Group {
  if (ship !== null) return ship;
  const plan: SailPlan = {
    x: 0,
    low: 0.2,
    high: 0.66,
    foot: 0.25,
    head: 0.2,
    belly: 0.1,
    rake: 0.12,
    brace: Math.PI / 2,
  };
  const body = new Shaper();
  hull(body, SHIP, 0xffffff, 0xffffff);
  const seat = new Shaper();
  sail(seat, plan, 6, 5, (row) => (row === 2 || row === 3 ? null : 0xffffff));
  seat.sheet(
    [
      [0, 0.8, 0],
      [0, 0.71, 0],
      [0.16, 0.755, 0.03],
    ],
    0xffffff,
  );
  const planks = new Shaper();
  deck(planks, SHIP, HULL.deck);
  const rest = new Shaper();
  sail(rest, plan, 6, 5, (row) => (row === 2 || row === 3 ? HULL.band : null));
  rest.beam([0, 0.05, 0], [0, 0.81, 0], 0.034, HULL.mast);
  yard(rest, plan, 0.034, HULL.mast);
  ship = new THREE.Group();
  const painted = [part('Ship_Seat', body), part('Sail_Seat', seat)];
  for (const { material } of painted) (material as THREE.Material).name = 'Seat_Colour';
  ship.add(...painted, part('Ship_Deck', planks), wake(SHIP), part('Sail_Rest', rest));
  ship.updateMatrixWorld(true);
  return ship;
}

const RAIDER: readonly Station[] = [
  [-0.5, 0.12, 0.36],
  [-0.38, 0.165, 0.33],
  [-0.3, 0.175, 0.22],
  [0.0, 0.185, 0.19],
  [0.22, 0.155, 0.2],
  [0.38, 0.08, 0.25],
  [0.5, 0.012, 0.32],
];

let pirate: THREE.Group | null = null;

/** The pirate: a long black ship with teeth at its bow, an eye on each side and two torn sails. Nobody's colour. */
export function pirateModel(): THREE.Group {
  if (pirate !== null) return pirate;
  const s = new Shaper();
  hull(s, RAIDER, PIRATE.hull, PIRATE.rail);
  deck(s, RAIDER, PIRATE.deck);
  // The jaw: pale teeth along both sides of the bow, and an eye above them.
  for (const side of [1, -1] as const) {
    for (let i = 0; i < 5; i += 1) {
      const along = (k: number): P => {
        const x = 0.12 + k * 0.066;
        const half = THREE.MathUtils.mapLinear(x, 0.1, 0.47, 0.178, 0.03);
        return [x, 0.135 + (x - 0.1) * 0.1, (half + 0.012) * side];
      };
      const [a, b] = [along(i), along(i + 1)];
      const tip: P = [(a[0] + b[0]) / 2, a[1] - 0.085, ((a[2] + b[2]) / 2) * 0.94];
      s.sheet([a, b, tip], PIRATE.bone);
    }
  }
  const wind = { belly: 0.13, rake: 0.14, brace: 1.25 };
  const big = { ...wind, low: 0.3, high: 0.92, foot: 0.34, head: 0.26, x: -0.14 };
  const small = { ...wind, low: 0.3, high: 0.66, foot: 0.17, head: 0.13, x: 0.27 };
  // A grim face on the big sail, and the corners of both torn off.
  sail(s, big, 8, 8, (row, column) => (row === 7 && column % 3 !== 1 ? null : PIRATE.sail));
  const pale = (...corners: readonly (readonly [v: number, u: number])[]) =>
    s.sheet(
      corners.map(([v, u]) => onSail(big, v, u, 0.016)),
      PIRATE.bone,
    );
  for (const side of [1, -1]) {
    pale([0.16, 0.74 * side], [0.38, 0.14 * side], [0.44, 0.4 * side], [0.38, 0.68 * side]);
    pale([0.56, 0.72 * side], [0.6, 0.36 * side], [0.84, 0.5 * side]);
    pale([0.6, 0.36 * side], [0.62, 0], [0.86, 0.17 * side]);
  }
  sail(s, small, 5, 6, (row, column) => (row === 4 && column % 3 !== 1 ? null : PIRATE.sail));
  for (const plan of [big, small]) {
    s.beam([plan.x, 0.1, 0], [plan.x, plan.high + 0.14, 0], 0.036, PIRATE.mast);
    yard(s, plan, 0.034, PIRATE.mast);
  }
  s.sheet(
    [
      [-0.14, 1.07, 0],
      [-0.14, 0.94, 0],
      [-0.4, 1.0, 0.05],
    ],
    PIRATE.flag,
  );
  const glow = new Shaper();
  for (const z of [0.1, -0.1])
    glow.rock(
      [
        [-0.5, 0.42, z],
        [-0.43, 0.42, z],
        [-0.465, 0.42, z + 0.035],
        [-0.465, 0.42, z - 0.035],
        [-0.465, 0.49, z],
        [-0.465, 0.35, z],
      ],
      PIRATE.lamp,
      1,
    );
  pirate = new THREE.Group();
  pirate.add(
    wake(RAIDER),
    part('Pirate', s, { roughness: 0.65 }),
    part('Pirate_Lamps', glow, { emissive: PIRATE.lamp, emissiveIntensity: 0.9 }),
  );
  pirate.updateMatrixWorld(true);
  return pirate;
}
