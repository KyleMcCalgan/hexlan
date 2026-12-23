import type { ScreenPoint, ScreenRect } from '@/board3d';

// Where the little card with the tick and the cross goes. Pure maths in CSS pixels.

interface Size {
  width: number;
  height: number;
}

/** Room between the middle of the spot and the card, so a finger does not hide the piece. A tile needs more. */
const GAP = 34;
const MARGIN = 8;
const SLIDES = [0, -40, 40, -80, 80, -120, 120, -160, 160];

const rectAt = (at: ScreenPoint, size: Size): ScreenRect => ({
  left: at.x,
  top: at.y,
  right: at.x + size.width,
  bottom: at.y + size.height,
});
const overlap = (a: ScreenRect, b: ScreenRect): number =>
  Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) *
  Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
const around = (p: ScreenPoint, by: number): ScreenRect => ({
  left: p.x - by,
  top: p.y - by,
  right: p.x + by,
  bottom: p.y + by,
});

/** True when the card lies on the screen, off the controls and off its own spot. */
export function isClear(
  at: ScreenPoint,
  size: Size,
  spot: ScreenPoint,
  screen: Size,
  obstacles: readonly ScreenRect[],
  gap = GAP,
): boolean {
  const card = rectAt(at, size);
  return (
    card.left >= MARGIN &&
    card.top >= MARGIN &&
    card.right <= screen.width - MARGIN &&
    card.bottom <= screen.height - MARGIN &&
    [...obstacles, around(spot, gap * 0.6)].every((o) => overlap(card, o) === 0)
  );
}

/** Top left corner for the card: beside the spot, on the screen, and off the controls if there is any room. */
export function placeCallout(
  spot: ScreenPoint,
  size: Size,
  screen: Size,
  obstacles: readonly ScreenRect[],
  gap = GAP,
): ScreenPoint {
  const middle = { x: spot.x - size.width / 2, y: spot.y - size.height / 2 };
  const wanted = SLIDES.flatMap((slide) => [
    { x: spot.x + gap, y: middle.y + slide },
    { x: spot.x - gap - size.width, y: middle.y + slide },
    { x: middle.x + slide, y: spot.y - gap - size.height },
    { x: middle.x + slide, y: spot.y + gap },
  ]);
  const clamp = (v: number, room: number) => Math.max(MARGIN, Math.min(v, room - MARGIN));
  let best = middle;
  let least = Infinity;
  for (const w of wanted) {
    const at = {
      x: clamp(w.x, screen.width - size.width),
      y: clamp(w.y, screen.height - size.height),
    };
    const card = rectAt(at, size);
    // Hiding the spot is worst, then covering a control, then being far away.
    const cost =
      overlap(card, around(spot, gap * 0.6)) * 1000 +
      obstacles.reduce((sum, o) => sum + overlap(card, o), 0) * 10 +
      Math.hypot(at.x - middle.x, at.y - middle.y);
    if (cost < least) {
      least = cost;
      best = at;
    }
  }
  return best;
}

/**
 * Where a card about a tile goes on an upright phone: just above what stands at the bottom or just under the strip,
 * whichever is further from the tile, and at the side away from it, so that little of the board is hidden. The tile
 * itself is never covered: in a low window the card may then go over the strip or the bottom part.
 */
export function dockCallout(
  spot: ScreenRect,
  size: Size,
  screen: Size,
  band: { top: number; bottom: number },
): ScreenPoint {
  const x =
    (spot.left + spot.right) / 2 < screen.width / 2 ? screen.width - size.width - MARGIN : MARGIN;
  const clamp = (y: number) => Math.max(MARGIN, Math.min(y, screen.height - size.height - MARGIN));
  const middle = (spot.top + spot.bottom) / 2;
  const far = (y: number) => Math.abs(y + size.height / 2 - middle);
  const docks = [clamp(band.top), clamp(band.bottom - size.height)].sort((a, b) => far(b) - far(a));
  // In a low window: just above the tile, over the strip, rather than over the hand and the buttons.
  const beside = [clamp(spot.top - size.height - 2), clamp(spot.bottom + 2)];
  let best: ScreenPoint = { x, y: MARGIN };
  let least = Infinity;
  for (const y of [...docks, ...beside]) {
    const covered = overlap(rectAt({ x, y }, size), spot);
    if (covered < least) {
      least = covered;
      best = { x, y };
    }
  }
  return best;
}
