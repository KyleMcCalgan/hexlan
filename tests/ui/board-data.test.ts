import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { cornerToWorld, hexToWorld, pieceToWorld } from '../../src/board3d/layout';
import { SEAT_COLOUR } from '../../src/board3d/palette';
import { hintsFromView, topology, type GameView } from '../../src/engine';
import { readFileSync } from 'node:fs';
import { boardData, piecesOf, previewPiece, spotOf, standsOn } from '../../src/ui/game/board-data';
import { vertexPoint } from '../../src/ui/game/board-geometry';
import { nearestSpot, targetsFor } from '../../src/ui/game/targets';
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

  it('lands a road in the middle of its edge, and never takes it for the house beside it', () => {
    for (const e of t.edges) {
      const road = { kind: 'road' as const, seat: 0, ...spotOf(e) };
      const [a, b] = (t.edgeVertices[e] ?? []).map(world);
      if (a === undefined || b === undefined) throw new Error('no ends');
      expect(near(pieceToWorld(road, 1), { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 })).toBe(true);
      expect(t.edges.filter((id) => standsOn(road, id))).toEqual([e]);
      expect(t.vertices.some((id) => standsOn(road, id))).toBe(false);
    }
    for (const v of t.vertices) {
      const house = { kind: 'camp' as const, seat: 0, ...spotOf(v) };
      expect([...t.vertices, ...t.edges].filter((id) => standsOn(house, id))).toEqual([v]);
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

describe('building straight on the board', () => {
  /** The first player's own turn, with one settlement and road down and the given cards. */
  const myTurn = async (hand: Record<string, number>): Promise<GameView> => {
    const view = structuredClone(await startedView());
    const seat = view.forSeat;
    if (seat === 'public' || view.me === undefined) throw new Error('no seat');
    const vertex = t.vertices[20] ?? '';
    const edge = t.edges.find((e) => t.edgeVertices[e]?.includes(vertex)) ?? '';
    view.pieces.buildings = { [vertex]: { seat, kind: 'settlement' } };
    view.pieces.roads = { [edge]: seat };
    view.turn = { ...view.turn, phase: 'MAIN', activeSeat: seat, setupStep: null };
    view.me.hand = { brick: 0, lumber: 0, wool: 0, grain: 0, ore: 0, ...hand };
    return view;
  };

  it('offers only what the player can pay for', async () => {
    const pieces = async (hand: Record<string, number>) => {
      const view = await myTurn(hand);
      return new Set(targetsFor(view, hintsFromView(view), 'any').map((x) => x.piece));
    };
    expect(await pieces({})).toEqual(new Set());
    expect(await pieces({ brick: 1, lumber: 1 })).toEqual(new Set(['road']));
    expect(await pieces({ grain: 2, ore: 3 })).toEqual(new Set(['city']));
    expect(await pieces({ brick: 1, lumber: 1, grain: 2, ore: 3 })).toEqual(
      new Set(['road', 'city']),
    );
  });

  it('shows a city in place of the settlement it upgrades', async () => {
    const view = await myTurn({ grain: 2, ore: 3 });
    const [city] = targetsFor(view, hintsFromView(view), 'city');
    if (city === undefined) throw new Error('no city spot');
    const ghost = previewPiece(view, city);
    expect(ghost).toMatchObject({ kind: 'town', ...spotOf(city.id) });
    expect(piecesOf(view)).toHaveLength(2);
    expect(piecesOf(view, city.id).map((p) => p.kind)).toEqual(['road']);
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
  it('takes a road anywhere near its middle, but a corner at its end', () => {
    const corner = { id: 'corner', ends: [{ x: 60, y: 100 }] };
    expect(nearestSpot({ x: 42, y: 110 }, [...spots, corner], 44)?.id).toBe('road');
    expect(nearestSpot({ x: 56, y: 102 }, [...spots, corner], 44)?.id).toBe('corner');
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
