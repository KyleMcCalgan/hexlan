import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { isClear, placeCallout } from './callout';

const SCREEN = { width: 1920, height: 870 };
const CARD = { width: 260, height: 170 };

describe('the card beside a previewed piece', () => {
  it('goes next to the spot, clear of it, when nothing is in the way', () => {
    const spot = { x: 900, y: 400 };
    const at = placeCallout(spot, CARD, SCREEN, []);
    expect(isClear(at, CARD, spot, SCREEN, [])).toBe(true);
    expect(Math.hypot(at.x + 130 - spot.x, at.y + 85 - spot.y)).toBeLessThan(200);
  });

  it('keeps a whole tile free for the robber', () => {
    const spot = { x: 900, y: 400 };
    const at = placeCallout(spot, CARD, SCREEN, [], 120);
    const apart = Math.max(at.x - spot.x, spot.x - at.x - 260, at.y - spot.y, spot.y - at.y - 170);
    expect(apart).toBeGreaterThanOrEqual(120);
  });

  it('is always on the screen and never hides the spot or a corner control', async () => {
    const obstacles = [
      { left: 0, top: 0, right: 120, bottom: 870 },
      { left: 1560, top: 760, right: 1920, bottom: 870 },
      { left: 1700, top: 0, right: 1920, bottom: 210 },
    ];
    await fc.assert(
      fc.property(
        fc.integer({ min: 130, max: 1690 }),
        fc.integer({ min: 20, max: 750 }),
        (x, y) => {
          const at = placeCallout({ x, y }, CARD, SCREEN, obstacles);
          expect(isClear(at, CARD, { x, y }, SCREEN, obstacles)).toBe(true);
        },
      ),
    );
  });
});
