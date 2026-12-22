import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { ScreenPoint } from './framing';
import { twoFingerMove } from './gesture';

const pair = (cx: number, cy: number, reach: number, angle: number): [ScreenPoint, ScreenPoint] => [
  { x: cx - reach * Math.cos(angle), y: cy - reach * Math.sin(angle) },
  { x: cx + reach * Math.cos(angle), y: cy + reach * Math.sin(angle) },
];

describe('two fingers on the board', () => {
  it('reads a pinch and a twist about a fixed middle, without any drag', async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: 20, max: 200 }),
        fc.integer({ min: 20, max: 200 }),
        fc.double({ min: -3, max: 3, noNaN: true }),
        fc.double({ min: -1.5, max: 1.5, noNaN: true }),
        (r0, r1, angle, twist) => {
          const m = twoFingerMove(pair(300, 180, r0, angle), pair(300, 180, r1, angle + twist));
          expect(m.zoom).toBeCloseTo(r1 / r0, 6);
          expect(m.twist).toBeCloseTo(twist, 6);
          expect(m.dx).toBeCloseTo(0, 6);
          expect(m.dy).toBeCloseTo(0, 6);
        },
      ),
    );
  });

  it('reads a drag of both fingers without zoom or twist', () => {
    const m = twoFingerMove(pair(300, 180, 60, 0.4), pair(310, 150, 60, 0.4));
    expect(m.zoom).toBeCloseTo(1, 6);
    expect(m.twist).toBeCloseTo(0, 6);
    expect(m.dx).toBeCloseTo(10, 6);
    expect(m.dy).toBeCloseTo(-30, 6);
  });

  it('does not take one resting finger for a drag', () => {
    const [a, b] = pair(300, 180, 60, 0);
    const m = twoFingerMove([a, b], [a, { x: b.x, y: b.y + 25 }]);
    expect([m.dx, m.dy]).toEqual([0, 0]);
    expect(m.twist).toBeGreaterThan(0);
  });
});
