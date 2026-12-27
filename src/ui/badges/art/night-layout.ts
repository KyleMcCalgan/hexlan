import { round, upTo } from './geometry';

// Where everything of the celebration goes on a screen of any size, in px.

export type Point = readonly [number, number];

export interface Night {
  /** The height of the horizon. */
  sea: number;
  /** The best badge: its width, and its top. */
  badge: number;
  top: number;
  /** The badges beside it. */
  small: number;
  wide: boolean;
  /** Thickness of the road and everything on it, 1 on a phone. */
  scale: number;
  /** The way, in steps of the same length. */
  way: readonly Point[];
}

/** The road's corners on a wide and on a tall screen, in parts of its width and height. It ends behind the badge. */
const WIDE: readonly Point[] = [
  [-0.05, 0.86],
  [0.11, 0.86],
  [0.215, 0.76],
  [0.2, 0.6],
  [0.13, 0.56],
  [0.065, 0.66],
  [0.13, 0.79],
  [0.3, 0.85],
  [0.52, 0.83],
  [0.72, 0.87],
  [0.89, 0.83],
  [0.94, 0.7],
  [0.87, 0.6],
  [0.77, 0.64],
  [0.66, 0.75],
  [0.5, 0.56],
];
const TALL: readonly Point[] = [
  [-0.1, 0.915],
  [0.25, 0.9],
  [0.62, 0.915],
  [0.9, 0.875],
  [0.88, 0.82],
  [0.6, 0.805],
  [0.25, 0.815],
  [0.08, 0.755],
  [0.13, 0.69],
  [0.4, 0.665],
  [0.75, 0.67],
  [0.92, 0.6],
  [0.8, 0.55],
  [0.5, 0.4],
];

/** Points of one length apart on a smooth line through all corners. */
function smooth(corners: readonly Point[], steps: number): Point[] {
  const fine: Point[] = [];
  const near = (i: number): Point =>
    corners[Math.min(corners.length - 1, Math.max(0, i))] ?? [0, 0];
  for (let i = 0; i < corners.length - 1; i++) {
    const [a, b, c, d] = [near(i - 1), near(i), near(i + 1), near(i + 2)];
    for (let k = 0; k < 16; k++) {
      const t = k / 16;
      const at = (n: 0 | 1) =>
        0.5 *
        (2 * b[n] +
          (c[n] - a[n]) * t +
          (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t +
          (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t * t * t);
      fine.push([at(0), at(1)]);
    }
  }
  fine.push(near(corners.length));
  const far = [0];
  fine.forEach(([x, y], i) => {
    const before = fine[i - 1];
    if (before !== undefined)
      far.push((far[i - 1] ?? 0) + Math.hypot(x - before[0], y - before[1]));
  });
  const all = far.at(-1) ?? 0;
  let i = 0;
  return upTo(steps + 1).map((n) => {
    const want = (all * n) / steps;
    while (i < fine.length - 2 && (far[i + 1] ?? 0) < want) i++;
    const [from, to] = [fine[i] ?? [0, 0], fine[i + 1] ?? [0, 0]];
    const [start, end] = [far[i] ?? 0, far[i + 1] ?? 0];
    const t = end === start ? 0 : (want - start) / (end - start);
    return [round(from[0] + (to[0] - from[0]) * t), round(from[1] + (to[1] - from[1]) * t)];
  });
}

/** Fifteen roads are all that a player has. */
export const ROADS = 15;
export const STEPS = ROADS * 6;

export function nightFor(w: number, h: number, beside: number): Night {
  const wide = w > h;
  const badge = Math.round(
    wide ? Math.min(h * 0.58, w * 0.32, 460) : Math.min(w * 0.68, h * 0.38, 460),
  );
  const room = wide ? w * 0.24 : (w - 24) / Math.max(beside, 3);
  return {
    sea: h * (wide ? 0.52 : 0.46),
    badge,
    top: h * (wide ? 0.05 : 0.07),
    small: Math.round(
      Math.max(57, Math.min(badge * (beside > 2 ? 0.4 : 0.48), room, h * (wide ? 0.27 : 0.2))),
    ),
    wide,
    scale: Math.min(1.9, Math.max(0.78, Math.min(w, h) / 420)),
    way: smooth(
      (wide ? WIDE : TALL).map(([x, y]) => [x * w, y * h]),
      STEPS,
    ),
  };
}
