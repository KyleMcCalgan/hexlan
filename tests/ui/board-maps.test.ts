import { describe, expect, it } from 'vitest';
import { cornerToWorld, hexToWorld, type HexCoord } from '../../src/board3d/layout';
import { portMatrices, portPlace } from '../../src/board3d/Ports';
import { projectFor, topology } from '../../src/engine';
import { boardData, spotOf } from '../../src/ui/game/board-data';
import { parseHex } from '../../src/ui/game/board-geometry';
import { mostZoom, zoomAt, REST } from '../../src/ui/game/flat-view';
import { pointTicks } from '../../src/ui/game/PointsChart';
import { previewView } from '../../src/ui/board/preview-view';
import { SHAPES, builtGame } from '../kit/board-map-kit';

const far = (a: { x: number; z: number }, b: { x: number; z: number }) =>
  Math.hypot(a.x - b.x, a.z - b.z);

describe.each(Object.entries(SHAPES))('the board data of a drawn map: %s', (_, shape) => {
  const t = topology(shape.tiles);
  const view = projectFor(builtGame(shape), 's0');
  const data = boardData(view);
  const middle = (h: HexCoord) => hexToWorld(h, 1);

  it('has every tile, piece and harbour', () => {
    const ids = data.tiles.map(({ q, r }) => `h${q},${r}`);
    expect([...ids].sort()).toEqual([...shape.tiles].sort());
    expect(data.harbours).toHaveLength(shape.ports.length);
    expect(data.pieces).toHaveLength(
      Object.keys(view.pieces.roads).length + Object.keys(view.pieces.buildings).length,
    );
  });

  it('puts corners and edges where the engine has them', () => {
    const at = (id: string, step = 0) => {
      const { hex, corner } = spotOf(id);
      return cornerToWorld(hex, corner + step, 1);
    };
    for (const v of t.vertices)
      for (const h of t.vertexHexes[v] ?? [])
        expect(far(at(v), middle(parseHex(h) ?? { q: 99, r: 99 }))).toBeCloseTo(1, 6);
    for (const e of t.edges)
      for (const v of t.edgeVertices[e] ?? [])
        expect(Math.min(far(at(e), at(v)), far(at(e, 1), at(v)))).toBeLessThan(1e-6);
  });

  it('stands every harbour on land and its sign in the water, also in a lake', () => {
    data.harbours.forEach((harbour, i) => {
      const { q, r } = harbour.hex;
      expect(t.hexCoord[`h${q},${r}`]).toBeDefined();
      const place = portPlace(harbour, middle(harbour.hex), 1);
      const ends = (t.edgeVertices[view.board.harbours[i]?.edge ?? ''] ?? []).map((v) => {
        const { hex, corner } = spotOf(v);
        return cornerToWorld(hex, corner, 1);
      });
      expect(ends).toHaveLength(2);
      for (const end of ends) expect(far(place, end)).toBeCloseTo(0.5, 6);
      const m = portMatrices(place).sign.elements;
      const sign = { x: m[12], z: m[14] };
      for (const tile of data.tiles) expect(far(sign, middle(tile))).toBeGreaterThan(1.2);
    });
  });
});

describe('the preview of a drawn map', () => {
  it('is the board of a game with this seed, and another one with another seed', () => {
    const one = previewView(SHAPES.islands, 'seed-1');
    expect(one).toEqual(previewView(SHAPES.islands, 'seed-1'));
    expect(one?.board).not.toEqual(previewView(SHAPES.islands, 'seed-2')?.board);
    expect(Object.keys(one?.board.hexes ?? {}).sort()).toEqual([...SHAPES.islands.tiles].sort());
    expect(one?.board.harbours.map((h) => h.edge).sort()).toEqual([...SHAPES.islands.ports].sort());
    expect(one?.pieces).toEqual({ roads: {}, buildings: {} });
  });
  it('is nothing for a shape that cannot be played', () => {
    expect(previewView({ tiles: ['h0,0'], ports: [] }, 'seed-1')).toBeNull();
    expect(previewView({ tiles: [], ports: [] }, 'seed-1')).toBeNull();
  });
});

describe('what grows with the game', () => {
  it('zooms the flat drawing of a big board further in, so that its tiles get as large', () => {
    const box = { width: 600, height: 340 };
    expect(mostZoom({ width: 394.4, height: 368 }, box)).toBe(4);
    expect(mostZoom({ width: 200, height: 180 }, box)).toBe(4);
    const most = mostZoom({ width: 800, height: 736 }, box);
    expect(most).toBeCloseTo(8);
    expect(zoomAt(REST, { x: 0, y: 0 }, 100, box, most).scale).toBeCloseTo(8);
    expect(zoomAt(REST, { x: 0, y: 0 }, 100, box).scale).toBe(4);
  });

  it('writes points beside the chart that do not touch each other', () => {
    expect(pointTicks(10)).toEqual([0, 2, 4, 6, 8]);
    expect(pointTicks(15)).toEqual([0, 2, 4, 6, 8, 10, 12]);
    expect(pointTicks(20)).toEqual([0, 2, 4, 6, 8, 10, 12, 14, 16, 18]);
    expect(pointTicks(22)).toEqual([0, 5, 10, 15]);
    expect(pointTicks(30)).toEqual([0, 5, 10, 15, 20, 25]);
  });
});
