import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { fitPoints, type ScreenPoint, type ScreenRect } from './framing';

/** A filled disc of points, dense enough that no control fits between them. */
function disc(radius: number, cx: number, cy: number): ScreenPoint[] {
  const out: ScreenPoint[] = [];
  for (let i = -6; i <= 6; i += 1) {
    for (let j = -6; j <= 6; j += 1) {
      if (Math.hypot(i, j) <= 6) out.push({ x: cx + (i * radius) / 6, y: cy + (j * radius) / 6 });
    }
  }
  return out;
}
const placed = (points: ScreenPoint[], w: number, h: number, obstacles: ScreenRect[]) => {
  const { scale, dx, dy } = fitPoints(points, w, h, obstacles);
  return points.map((p) => ({
    x: w / 2 + (p.x - w / 2) * scale + dx,
    y: h / 2 + (p.y - h / 2) * scale + dy,
  }));
};

describe('framing the board between the controls', () => {
  it('fills the short side of an empty screen and stays in the middle', () => {
    const points = placed(disc(100, 320, 180), 640, 360, []);
    const ys = points.map((p) => p.y);
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(330);
    expect(points.reduce((a, p) => a + p.x, 0) / points.length).toBeCloseTo(320, 0);
  });

  it('never leaves the screen or goes under a control', async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: 560, max: 1400 }),
        fc.integer({ min: 300, max: 900 }),
        fc.integer({ min: 40, max: 120 }),
        fc.integer({ min: 40, max: 240 }),
        (w, h, rail, corner) => {
          const obstacles = [
            { left: 0, top: 0, right: rail, bottom: h },
            { left: w - corner, top: h - 70, right: w, bottom: h },
            { left: w / 3, top: 0, right: (w * 2) / 3, bottom: 54 },
          ];
          for (const p of placed(disc(80, w / 2, h / 2), w, h, obstacles)) {
            expect(p.x >= 0 && p.x <= w && p.y >= 0 && p.y <= h).toBe(true);
            for (const o of obstacles) {
              expect(p.x > o.left && p.x < o.right && p.y > o.top && p.y < o.bottom).toBe(false);
            }
          }
        },
      ),
      { numRuns: 30 },
    );
  });
});
