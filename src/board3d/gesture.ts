import type { ScreenPoint } from './framing';

// Two-finger gestures on the board. Pure maths in CSS pixels: no three.js and no DOM.

export interface TwoFingerMove {
  /** Above 1 when the fingers moved apart. */
  zoom: number;
  /** How far the fingers turned around each other, in radians; positive is clockwise on the screen. */
  twist: number;
  /** Movement that both fingers made together. */
  dx: number;
  dy: number;
}

/** What two fingers share of a movement: nothing when one stands still or they move apart. */
const shared = (a: number, b: number): number =>
  Math.sign(a) === Math.sign(b) ? Math.sign(a) * Math.min(Math.abs(a), Math.abs(b)) : 0;

/** Splits a movement of two fingers into pinch, twist and a drag of both. */
export function twoFingerMove(
  before: readonly [ScreenPoint, ScreenPoint],
  after: readonly [ScreenPoint, ScreenPoint],
): TwoFingerMove {
  const span = (p: readonly [ScreenPoint, ScreenPoint]) => ({
    x: p[1].x - p[0].x,
    y: p[1].y - p[0].y,
  });
  const [s, e] = [span(before), span(after)];
  const turn = Math.atan2(e.y, e.x) - Math.atan2(s.y, s.x);
  return {
    // Fingers that almost touch have no useful distance or direction.
    zoom: Math.max(Math.hypot(e.x, e.y), 1) / Math.max(Math.hypot(s.x, s.y), 1),
    twist: Math.atan2(Math.sin(turn), Math.cos(turn)),
    dx: shared(after[0].x - before[0].x, after[1].x - before[1].x),
    dy: shared(after[0].y - before[0].y, after[1].y - before[1].y),
  };
}
