import { describe, expect, it } from 'vitest';
import { DOCK_TOP, SIGN_OUT as SIGN_OUT_3D, SIGN_RADIUS, portPlace } from '../../src/board3d/Ports';
import { projectFor } from '../../src/engine';
import {
  HARBOUR_BOX,
  DOCK_ANGLES,
  ROBBER_BOX,
  TERRAIN_BOX,
} from '../../src/ui/board/picture-boxes';
import { harbourPicture, robberPicture, terrainPicture } from '../../src/ui/board/pictures';
import { HEX_SIZE, hexPoint } from '../../src/ui/game/board-geometry';
import {
  boardAt,
  frameFor,
  placeMeant,
  tilePixels,
  viewWith,
  wantsTurn,
} from '../../src/ui/game/flat-frame';
import {
  SIGN_DRAWN,
  SIGN_OUT,
  boxOf,
  harbourSpots,
  outline,
  place,
  turn,
  unturn,
} from '../../src/ui/game/flat-geometry';
import { REST } from '../../src/ui/game/flat-view';
import { SHAPES, builtGame } from '../kit/board-map-kit';

const viewOf = (shape: keyof typeof SHAPES | null) =>
  projectFor(builtGame(shape === null ? null : SHAPES[shape], { houses: 4, roads: 4 }), 's0');
const phone = { width: 390, height: 844 };

describe('turning', () => {
  it('turns a quarter clockwise, so that north lies on the right, and back', () => {
    expect(turn({ x: 0, y: -1 }, true)).toEqual({ x: 1, y: 0 });
    for (const turned of [false, true])
      expect(unturn(turn({ x: 3, y: 7 }, turned), turned)).toEqual({ x: 3, y: 7 });
  });

  it('turns a long map on an upright screen and never the standard island', () => {
    expect(wantsTurn(viewOf(null), phone, [])).toBe(false);
    expect(wantsTurn(viewOf('strip'), phone, [])).toBe(true);
    expect(wantsTurn(viewOf('tower'), phone, [])).toBe(false);
  });

  it('makes the tiles of a turned long map at least 15% larger', () => {
    const view = viewOf('strip');
    const [plain, turned] = [false, true].map((t) => frameFor(view, t, phone, []));
    expect(turned?.unit ?? 0).toBeGreaterThan((plain?.unit ?? 0) * 1.15);
  });
});

describe('pictures', () => {
  it('has one for every terrain both ways round, every dock direction and the robber', () => {
    for (const terrain of ['forest', 'pasture', 'fields', 'hills', 'mountains', 'desert'] as const)
      for (const turned of [false, true])
        expect(terrainPicture(terrain, turned)).not.toContain('missing');
    for (const angle of DOCK_ANGLES) expect(harbourPicture(angle)).not.toContain('missing');
    expect(robberPicture()).not.toContain('missing');
  });

  it('has boxes that hold what they show', () => {
    // A tile of radius 1, either way round, and what leans up from it.
    expect(TERRAIN_BOX.left).toBeLessThanOrEqual(-1);
    expect(TERRAIN_BOX.right).toBeGreaterThanOrEqual(1);
    expect(TERRAIN_BOX.top).toBeLessThan(-1);
    expect(TERRAIN_BOX.bottom).toBeGreaterThan(1);
    expect(HARBOUR_BOX.right).toBeGreaterThan(SIGN_OUT_3D + SIGN_RADIUS);
    expect(ROBBER_BOX.top).toBeLessThan(-DOCK_TOP);
  });

  it('puts the sign where the 3D board has it', () => {
    expect(SIGN_OUT).toBe(SIGN_OUT_3D);
  });
});

describe('harbours', () => {
  it('points every dock out to sea, in one of the directions that has a picture', () => {
    const view = viewOf('full');
    const land = new Set(Object.keys(view.board.hexes));
    const edges = view.board.harbours.map((h) => h.edge);
    for (const turned of [false, true])
      harbourSpots(edges, land, turned).forEach((spot) => {
        expect(DOCK_ANGLES).toContain(spot.angle);
        // Out to sea is where the 3D board points it, a quarter further on a turned board.
        const way = (spot.angle * Math.PI) / 180;
        expect(spot.sign.x - spot.dock.x).toBeCloseTo(Math.cos(way) * SIGN_OUT * HEX_SIZE);
        expect(spot.sign.y - spot.dock.y).toBeCloseTo(Math.sin(way) * SIGN_OUT * HEX_SIZE);
      });
  });

  it('agrees with the 3D board about the direction of each edge', () => {
    ['e0,0NE', 'e0,0E', 'e0,0SE'].forEach((id, edge) => {
      const { angle } = portPlace({ hex: { q: 0, r: 0 }, edge, ratio: 3 }, { x: 0, z: 0 }, 1);
      const [spot] = harbourSpots([id], new Set(['h0,0']), false);
      expect(((spot?.angle ?? 0) - (angle * 180) / Math.PI + 360) % 360).toBeCloseTo(0);
    });
  });

  it('keeps every two signs apart, also in bays and lakes', () => {
    for (const shape of Object.keys(SHAPES) as (keyof typeof SHAPES)[]) {
      const view = viewOf(shape);
      const spots = harbourSpots(
        view.board.harbours.map((h) => h.edge),
        new Set(Object.keys(view.board.hexes)),
        false,
      );
      for (const [i, a] of spots.entries())
        for (const b of spots.slice(i + 1))
          expect(
            Math.hypot(a.sign.x - b.sign.x, a.sign.y - b.sign.y),
            shape,
          ).toBeGreaterThanOrEqual(2 * SIGN_DRAWN * HEX_SIZE);
    }
  });
});

describe('framing', () => {
  const view = viewOf(null);
  const points = outline(
    Object.keys(view.board.hexes),
    view.board.harbours.map((h) => h.edge),
    false,
  );
  const box = boxOf(points);
  const onScreen = (p: ReturnType<typeof place>) =>
    points.map((at) => ({
      x: p.left + (at.x - box.minX) * p.unit,
      y: p.top + (at.y - box.minY) * p.unit,
    }));

  it('fills a screen without controls, inside its edges', () => {
    const placed = place(points, box, 844, 390, []);
    const all = onScreen(placed);
    const [ys, xs] = [all.map((p) => p.y), all.map((p) => p.x)];
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(360);
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...xs)).toBeLessThanOrEqual(844);
  });

  it('stays clear of the controls', () => {
    const controls = [
      { left: 0, top: 0, right: 200, bottom: 390 },
      { left: 600, top: 200, right: 844, bottom: 390 },
    ];
    for (const p of onScreen(place(points, box, 844, 390, controls)))
      for (const c of controls)
        expect(p.x > c.left && p.x < c.right && p.y > c.top && p.y < c.bottom).toBe(false);
  });

  it('turns a point of the screen into the board and back', () => {
    const frame = frameFor(view, true, phone, []);
    const spot = hexPoint('h1,0');
    const moved = viewWith(frame, spot, { x: 100, y: 200 }, 42);
    expect(tilePixels(frame, moved)).toBeCloseTo(42);
    const back = boardAt(frame, moved, { x: 100, y: 200 });
    expect(back.x).toBeCloseTo(spot.x);
    expect(back.y).toBeCloseTo(spot.y);
    expect(tilePixels(frame, REST)).toBeCloseTo(HEX_SIZE * frame.unit);
  });

  it('flies to the tile that was tapped, and nowhere for the open sea', () => {
    const centre = hexPoint('h1,0');
    expect(placeMeant(view, [], { x: centre.x + 5, y: centre.y }, 20)).toEqual(centre);
    expect(placeMeant(view, [], { x: 2000, y: 2000 }, 20)).toBeNull();
  });
});
