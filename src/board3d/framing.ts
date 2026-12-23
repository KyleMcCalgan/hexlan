// Finds the largest size and the best place for the board on a screen that also holds controls.
// Pure maths in CSS pixels: no three.js and no DOM.

export interface ScreenPoint {
  x: number;
  y: number;
}

export interface ScreenRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface Fit {
  /** Size relative to the given points, scaled about the middle of the screen. */
  scale: number;
  /** Shift after scaling. */
  dx: number;
  dy: number;
}

const COLUMNS = 26;
const ROWS = 14;
const STEPS = 11;

const grow = (r: ScreenRect, by: number): ScreenRect => ({
  left: r.left - by,
  top: r.top - by,
  right: r.right + by,
  bottom: r.bottom + by,
});

/** All shifts, on a coarse grid, that keep every point on screen and off every obstacle at this scale. */
function placements(
  points: readonly ScreenPoint[],
  width: number,
  height: number,
  obstacles: readonly ScreenRect[],
  margin: number,
  scale: number,
): ScreenPoint[] {
  const scaled = points.map((p) => ({
    x: width / 2 + (p.x - width / 2) * scale,
    y: height / 2 + (p.y - height / 2) * scale,
  }));
  const xs = scaled.map((p) => p.x);
  const ys = scaled.map((p) => p.y);
  const [left, right] = [Math.min(...xs), Math.max(...xs)];
  const [top, bottom] = [Math.min(...ys), Math.max(...ys)];
  const [x0, x1] = [margin - left, width - margin - right];
  const [y0, y1] = [margin - top, height - margin - bottom];
  if (x1 < x0 || y1 < y0) return [];
  const out: ScreenPoint[] = [];
  for (let c = 0; c <= COLUMNS; c += 1) {
    for (let r = 0; r <= ROWS; r += 1) {
      const dx = x0 + ((x1 - x0) * c) / COLUMNS;
      const dy = y0 + ((y1 - y0) * r) / ROWS;
      // Most places are clear of most obstacles as a whole; only the others need a look at every point.
      const apart = (o: ScreenRect) =>
        right + dx <= o.left ||
        left + dx >= o.right ||
        bottom + dy <= o.top ||
        top + dy >= o.bottom;
      const clear = obstacles.every(
        (o) =>
          apart(o) ||
          scaled.every((p) => {
            const x = p.x + dx;
            const y = p.y + dy;
            return x <= o.left || x >= o.right || y <= o.top || y >= o.bottom;
          }),
      );
      if (clear) out.push({ x: dx, y: dy });
    }
  }
  return out;
}

/**
 * The largest scale at which the points fit between the obstacles, in the middle of the room that is left.
 * The points must be dense enough that an obstacle cannot slip between them.
 */
export function fitPoints(
  points: readonly ScreenPoint[],
  width: number,
  height: number,
  obstacles: readonly ScreenRect[],
  margin = Math.max(6, Math.min(width, height) * 0.015),
  /** Extra room around the obstacles: what stands on the board sticks out above the points. */
  clearance = 0,
): Fit {
  const blocked = obstacles.map((o) => grow(o, margin + clearance));
  let low = 0.05;
  let high = 6;
  let spots: ScreenPoint[] = [];
  for (let i = 0; i < STEPS; i += 1) {
    const scale = Math.sqrt(low * high);
    const found = placements(points, width, height, blocked, margin, scale);
    if (found.length > 0) {
      low = scale;
      spots = found;
    } else high = scale;
  }
  if (spots.length === 0) return { scale: 1, dx: 0, dy: 0 };
  const mean = {
    x: spots.reduce((a, s) => a + s.x, 0) / spots.length,
    y: spots.reduce((a, s) => a + s.y, 0) / spots.length,
  };
  let best = mean;
  let distance = Infinity;
  for (const s of spots) {
    const d = Math.hypot(s.x - mean.x, s.y - mean.y);
    if (d < distance) {
      distance = d;
      best = s;
    }
  }
  return { scale: low, dx: best.x, dy: best.y };
}
