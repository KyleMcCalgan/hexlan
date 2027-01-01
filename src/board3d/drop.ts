// How a new road, house or city lands on the board. Pure maths: no three.js.

/** Time in the air, and all of it, in ms. */
export const FALL_MS = 260;
export const DROP_MS = 560;
/** How high it starts, in tile sizes. */
export const DROP_HEIGHT = 1.5;

export interface Drop {
  /** Height above its place. */
  lift: number;
  /** Stretch upwards; below 1 it is squashed. */
  tall: number;
  /** Stretch sideways, so that a squashed piece gets wider. */
  wide: number;
}

/** Falls, squashes on landing and springs back. At or after DROP_MS it stands as built. */
export function dropAt(ms: number): Drop {
  if (ms >= DROP_MS) return { lift: 0, tall: 1, wide: 1 };
  if (ms < FALL_MS) {
    const k = Math.max(0, ms) / FALL_MS;
    return { lift: DROP_HEIGHT * (1 - k * k), tall: 1.08, wide: 0.96 };
  }
  const k = (ms - FALL_MS) / (DROP_MS - FALL_MS);
  const spring = Math.cos(k * Math.PI * 2.5) * (1 - k) ** 2;
  return { lift: 0, tall: 1 - 0.32 * spring, wide: 1 + 0.18 * spring };
}

/** How long the little cloud of dust lasts once the piece has landed, in ms. */
export const DUST_MS = 480;
export const PUFFS = 11;

export interface Puff {
  /** Distance from the middle of the piece, in tile sizes, and height above the ground. */
  out: number;
  lift: number;
  /** Radius of the puff, and how solid it is. */
  size: number;
  opacity: number;
}

/** One puff of the ring of dust, this long after landing: it shoots out, swells and thins away. */
export function puffAt(ms: number, index: number): Puff {
  const k = Math.min(1, Math.max(0, ms) / DUST_MS);
  const eased = 1 - (1 - k) ** 3;
  // Not all alike, or the ring would look like a machine part.
  const own = 0.8 + 0.4 * ((index * 0.618) % 1);
  return {
    out: 0.15 + 0.2 * eased * own,
    lift: 0.03 + 0.09 * eased * own,
    size: (0.055 + 0.055 * eased) * own,
    opacity: 0.85 * (1 - k) ** 1.4,
  };
}
