import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { cornerToWorld, hexToWorld } from '../../src/board3d/layout';
import { SEAT_COLOUR } from '../../src/board3d/palette';
import { topology, type GameView } from '../../src/engine';
import { readFileSync } from 'node:fs';
import { boardData, spotOf } from '../../src/ui/game/board-data';
import { vertexPoint } from '../../src/ui/game/board-geometry';
import { nearestSpot } from '../../src/ui/game/targets';
import { newTable } from '../kit/session-kit';

const t = topology();
const near = (a: { x: number; z: number }, b: { x: number; z: number }) =>
  Math.hypot(a.x - b.x, a.z - b.z) < 1e-6;
const world = (id: string) => {
  const { hex, corner } = spotOf(id);
  return cornerToWorld(hex, corner, 1);
};

async function startedView(): Promise<GameView> {
  const table = await newTable({ players: ['Ben', 'Caz'] });
  void table.host.setReady(true);
  for (const c of table.clients) void c.setReady(true);
  table.tick(500);
  const started = await table.host.start();
  expect(started).toEqual({ ok: true });
  table.tick(500);
  const view = table.host.game.get();
  if (view === null) throw new Error('no game');
  return view;
}

describe('board positions for the 3D renderer match the engine topology', () => {
  it('puts every vertex on a corner of each hex it touches', () => {
    for (const v of t.vertices) {
      for (const h of t.vertexHexes[v] ?? []) {
        const hex = t.hexCoord[h] as { q: number; r: number };
        const corners = [0, 1, 2, 3, 4, 5].map((k) => cornerToWorld(hex, k, 1));
        expect(corners.some((c) => near(c, world(v)))).toBe(true);
      }
      // The buttons over the board use the flat geometry: it must agree with the renderer's.
      const flat = vertexPoint(v, 1);
      expect(near({ x: flat.x, z: flat.y }, world(v))).toBe(true);
    }
  });

  it('runs every road between the two vertices of its edge', () => {
    for (const e of t.edges) {
      const { hex, corner } = spotOf(e);
      const ends = [cornerToWorld(hex, corner, 1), cornerToWorld(hex, corner + 1, 1)];
      for (const v of t.edgeVertices[e] ?? []) {
        expect(ends.some((p) => near(p, world(v)))).toBe(true);
      }
    }
  });

  it('draws the live board: every tile, and harbours on land tiles facing the sea', async () => {
    const view = await startedView();
    const data = boardData(view);
    expect(data.tiles).toHaveLength(19);
    expect(data.tiles.filter((tile) => tile.token === null)).toHaveLength(1);
    expect(data.harbours).toHaveLength(9);
    data.harbours.forEach((harbour, i) => {
      const { q, r } = harbour.hex;
      expect(view.board.hexes[`h${q},${r}`]).toBeDefined();
      const edge = view.board.harbours[i]?.edge ?? '';
      const ends = [harbour.edge, harbour.edge + 1].map((k) => cornerToWorld(harbour.hex, k, 1));
      for (const v of t.edgeVertices[edge] ?? []) {
        expect(ends.some((p) => near(p, world(v)))).toBe(true);
      }
      // Straight out from the edge there is no land.
      const angle = ((-60 + 60 * harbour.edge) * Math.PI) / 180;
      const c = hexToWorld(harbour.hex, 1);
      const out = {
        x: c.x + Math.sqrt(3) * Math.cos(angle),
        z: c.z + Math.sqrt(3) * Math.sin(angle),
      };
      expect(data.tiles.some((tile) => near(hexToWorld(tile, 1), out))).toBe(false);
    });
  });

  it('uses the same player colours on the board and in the controls', () => {
    const css = readFileSync('src/ui/theme/tokens.css', 'utf8');
    SEAT_COLOUR.forEach((colour, i) => {
      expect(css).toContain(`--color-seat-${i + 1}: #${colour.toString(16).padStart(6, '0')};`);
    });
  });
});

describe('which spot a tap means', () => {
  const spots = [
    { id: 'a', ends: [{ x: 0, y: 0 }] },
    { id: 'b', ends: [{ x: 30, y: 0 }] },
    {
      id: 'road',
      ends: [
        { x: 0, y: 100 },
        { x: 60, y: 100 },
      ],
    },
  ];
  it('is the nearest one, even when touch areas overlap', () => {
    expect(nearestSpot({ x: 14, y: 5 }, spots, 44)?.id).toBe('a');
    expect(nearestSpot({ x: 16, y: 5 }, spots, 44)?.id).toBe('b');
  });
  it('measures to the whole length of a road', () => {
    expect(nearestSpot({ x: 58, y: 110 }, spots, 44)?.id).toBe('road');
  });
  it('is nothing when the tap is far from every spot', () => {
    expect(nearestSpot({ x: 200, y: 200 }, spots, 44)).toBeNull();
  });
  it('is never further away than another spot', async () => {
    await fc.assert(
      fc.property(fc.integer({ min: -40, max: 80 }), fc.integer({ min: -40, max: 40 }), (x, y) => {
        const hit = nearestSpot({ x, y }, spots.slice(0, 2), 1000);
        const d = (s: { ends: { x: number; y: number }[] }) =>
          Math.hypot(x - (s.ends[0]?.x ?? 0), y - (s.ends[0]?.y ?? 0));
        for (const s of spots.slice(0, 2)) expect(d(hit ?? s)).toBeLessThanOrEqual(d(s));
      }),
    );
  });
});
