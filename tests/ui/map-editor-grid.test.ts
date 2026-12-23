import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { STANDARD_HEXES, topology } from '../../src/session';
import { hexPoint } from '../../src/ui/game/board-geometry';
import {
  FREE_PLACE,
  fitView,
  hexAt,
  hexesBetween,
  moveGrid,
  nearest,
  portPoint,
  reveal,
  stepHex,
  stepPoint,
  toGrid,
  zoomGrid,
} from '../../src/ui/maps/editor/grid-maths';
import { roomFor } from '../../src/ui/maps/editor/shape';

const box = { left: 80, top: 60, width: 480, height: 240 };
const size = { width: 640, height: 360 };
const room = roomFor(STANDARD_HEXES);

describe('the grid of the editor', () => {
  it('finds the hex around every point', async () => {
    const n = fc.integer({ min: -20, max: 20 });
    const off = fc.double({ min: -24, max: 24, noNaN: true });
    await fc.assert(
      fc.property(n, n, off, off, (q, r, dx, dy) => {
        const p = hexPoint(`h${q},${r}`);
        expect(hexAt({ x: p.x + dx, y: p.y + dy })).toBe(`h${q},${r}`);
      }),
    );
  });
  it('leaves no gap in a quick stroke', () => {
    const line = hexesBetween(hexPoint('h0,0'), hexPoint('h6,0'));
    expect(line).toEqual(['h0,0', 'h1,0', 'h2,0', 'h3,0', 'h4,0', 'h5,0', 'h6,0']);
    expect(hexesBetween({ x: 0, y: 0 }, { x: 1, y: 1 })).toEqual(['h0,0']);
  });
  it('shows the whole map inside the free part of the screen', () => {
    const view = fitView(STANDARD_HEXES, box);
    for (const h of STANDARD_HEXES) {
      const p = hexPoint(h);
      expect(p.x * view.scale + view.x).toBeGreaterThan(box.left);
      expect(p.x * view.scale + view.x).toBeLessThan(box.left + box.width);
      expect(p.y * view.scale + view.y).toBeGreaterThan(box.top);
      expect(p.y * view.scale + view.y).toBeLessThan(box.top + box.height);
    }
  });
  it('keeps the grid under the fingers, and never loses the map', () => {
    const view = fitView(STANDARD_HEXES, box);
    const before = [
      { x: 200, y: 150 },
      { x: 300, y: 150 },
    ];
    const after = [
      { x: 180, y: 160 },
      { x: 330, y: 160 },
    ];
    const moved = moveGrid(view, before, after, size, room);
    before.forEach((p, i) => {
      const [was, is] = [toGrid(view, p), toGrid(moved, after[i] ?? p)];
      expect(is.x).toBeCloseTo(was.x);
      expect(is.y).toBeCloseTo(was.y);
    });
    const far = moveGrid(view, [{ x: 0, y: 0 }], [{ x: 99999, y: -99999 }], size, room);
    expect(Math.abs(toGrid(far, { x: 320, y: 180 }).x)).toBeLessThan(2000);
    expect(zoomGrid(view, { x: 0, y: 0 }, 1000, size, room).scale).toBeLessThan(3);
  });
  it('puts the sign of a harbour on the water and finds it from nearby', () => {
    const tiles = new Set(STANDARD_HEXES);
    const { coast } = topology(STANDARD_HEXES);
    for (const edge of coast) {
      const p = portPoint(edge, tiles);
      expect(tiles.has(hexAt(p)), edge).toBe(false);
      const place = portPoint(edge, tiles, FREE_PLACE);
      const near = { x: place.x + 5, y: place.y - 5 };
      expect(nearest(coast, (e) => portPoint(e, tiles, FREE_PLACE), near, 30)).toBe(edge);
    }
    expect(nearest(coast, (e) => portPoint(e, tiles, FREE_PLACE), { x: 0, y: 0 }, 30)).toBeNull();
  });
  it('goes by keyboard: back the same way, and around the coast', () => {
    for (const h of ['h0,0', 'h3,-3', 'h-2,1']) {
      expect(stepHex(stepHex(h, 'ArrowUp'), 'ArrowDown')).toBe(h);
      expect(stepHex(stepHex(h, 'ArrowLeft'), 'ArrowRight')).toBe(h);
    }
    const items = ['h0,0', 'h2,0', 'h0,2'];
    expect(stepPoint(items, (h) => hexPoint(h), hexPoint('h0,0'), 'ArrowRight')).toBe('h2,0');
    expect(stepPoint(items, (h) => hexPoint(h), hexPoint('h0,0'), 'ArrowLeft')).toBeNull();
    const view = { x: 0, y: 0, scale: 1 };
    const p = { x: 5000, y: 100 };
    const at = reveal(view, p, box);
    expect(p.x * at.scale + at.x).toBeLessThan(box.left + box.width);
    expect(reveal(view, { x: 300, y: 150 }, box)).toEqual(view);
  });
});
