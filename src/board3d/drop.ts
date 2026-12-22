// How a new house or city lands on the board. Pure maths: no three.js.

/** Time in the air, and all of it, in ms. */
const FALL_MS = 260;
export const DROP_MS = 560;
/** How high it starts, in tile sizes. */
const HEIGHT = 1.5;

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
    return { lift: HEIGHT * (1 - k * k), tall: 1.08, wide: 0.96 };
  }
  const k = (ms - FALL_MS) / (DROP_MS - FALL_MS);
  const spring = Math.cos(k * Math.PI * 2.5) * (1 - k) ** 2;
  return { lift: 0, tall: 1 - 0.32 * spring, wide: 1 + 0.18 * spring };
}
