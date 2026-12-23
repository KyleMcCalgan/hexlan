import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { dockCallout } from '../../src/ui/game/callout';

const SCREEN = { width: 360, height: 640 };
const BAND = { top: 116, bottom: 470 };
const CARD = { width: 224, height: 150 };
const tile = (x: number, y: number) => ({
  left: x - 25,
  top: y - 22,
  right: x + 25,
  bottom: y + 22,
});

describe('the card about a tile on an upright phone', () => {
  it('goes to the edge and the side away from the tile', () => {
    expect(dockCallout(tile(100, 180), CARD, SCREEN, BAND)).toEqual({ x: 128, y: 320 });
    expect(dockCallout(tile(260, 420), CARD, SCREEN, BAND)).toEqual({ x: 8, y: 116 });
  });

  it('leaves the strip and the bottom part alone when there is room', () => {
    const at = dockCallout(tile(180, 390), CARD, SCREEN, BAND);
    expect(at.y).toBe(BAND.top);
  });

  it('never covers the tile and stays on the screen, also in a low window', async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: 30, max: 330 }),
        fc.integer({ min: 120, max: 380 }),
        fc.integer({ min: 100, max: 180 }),
        (x, y, height) => {
          const screen = { width: 360, height: 560 };
          const spot = tile(x, y);
          const at = dockCallout(spot, { width: 224, height }, screen, { top: 116, bottom: 390 });
          const covered =
            at.x < spot.right &&
            at.x + 224 > spot.left &&
            at.y < spot.bottom &&
            at.y + height > spot.top;
          expect(covered).toBe(false);
          expect(at.x).toBeGreaterThanOrEqual(0);
          expect(at.x + 224).toBeLessThanOrEqual(screen.width);
          expect(at.y).toBeGreaterThanOrEqual(0);
          expect(at.y + height).toBeLessThanOrEqual(screen.height);
        },
      ),
    );
  });
});
