// A die as a cube seen from the front, worked out in plain numbers and drawn with flat shapes. Browsers differ in how
// they draw 3D CSS; this looks the same everywhere. x goes right, y down and z towards the player.

type Vector = readonly [number, number, number];

/** Where a side points, and which way its picture's right and bottom go. Opposite sides add up to 7. */
const SIDES: Record<number, { out: Vector; right: Vector; down: Vector }> = {
  1: { out: [0, 0, 1], right: [1, 0, 0], down: [0, 1, 0] },
  2: { out: [0, -1, 0], right: [1, 0, 0], down: [0, 0, 1] },
  3: { out: [1, 0, 0], right: [0, 0, -1], down: [0, 1, 0] },
  4: { out: [-1, 0, 0], right: [0, 0, 1], down: [0, 1, 0] },
  5: { out: [0, 1, 0], right: [1, 0, 0], down: [0, 0, -1] },
  6: { out: [0, 0, -1], right: [-1, 0, 0], down: [0, 1, 0] },
};
/** How to turn the cube, in degrees about x and y, so that a value faces the player. */
const TURN: Record<number, readonly [number, number]> = {
  1: [0, 0],
  2: [-90, 0],
  3: [0, -90],
  4: [0, 90],
  5: [90, 0],
  6: [0, 180],
};
/** Turned a little at rest, so that it reads as a cube. */
const TILT = { x: -17, y: 19 };
/** How far it still has to turn when it is thrown. */
const SPIN = { x: -520, y: 430 };
/** Where the light comes from: the player's side, so the number to read is the brightest. */
const LIGHT: Vector = [0, -0.1, 0.995];

const rad = (degrees: number) => (degrees * Math.PI) / 180;
function turnX([x, y, z]: Vector, degrees: number): Vector {
  const [c, s] = [Math.cos(rad(degrees)), Math.sin(rad(degrees))];
  return [x, y * c - z * s, y * s + z * c];
}
function turnY([x, y, z]: Vector, degrees: number): Vector {
  const [c, s] = [Math.cos(rad(degrees)), Math.sin(rad(degrees))];
  return [x * c + z * s, y, z * c - x * s];
}

export interface DieSide {
  value: number;
  /** For an SVG or CSS `matrix()`: puts the picture of the side, centred on 0,0, in its place. */
  matrix: [number, number, number, number, number, number];
  /** How much of the side can be seen: 1 from straight ahead, 0 or less from behind. */
  facing: number;
  /** 0 in full light to 1 in the dark. */
  shade: number;
}

/**
 * The six sides of a die that shows `value`, `left` of its throw before it lies still (1 at the start, 0 at the end).
 * `half` is half the length of an edge; `lean` is 1 or -1, so that two dice are not turned the same way.
 */
export function dieSides(value: number, left: number, half: number, lean: 1 | -1): DieSide[] {
  const [x, y] = TURN[value] ?? [0, 0];
  const turned = (v: Vector): Vector =>
    turnX(
      turnY(turnX(turnY(v, y + SPIN.y * left * lean), x + SPIN.x * left), TILT.y * lean),
      TILT.x,
    );
  return Object.entries(SIDES).map(([n, side]) => {
    const [out, right, down] = [turned(side.out), turned(side.right), turned(side.down)];
    const light = out[0] * LIGHT[0] + out[1] * LIGHT[1] + out[2] * LIGHT[2];
    return {
      value: Number(n),
      matrix: [right[0], right[1], down[0], down[1], out[0] * half, out[1] * half],
      facing: out[2],
      shade: Math.min(1, Math.max(0, 1 - light)),
    };
  });
}
