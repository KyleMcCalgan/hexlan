import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { HIDDEN_NUMBER, cornerToWorld, hexToWorld, pieceToWorld } from '../../src/board3d/layout';
import { portPlace } from '../../src/board3d/Ports';
import { SEAT_COLOUR } from '../../src/board3d/palette';
import {
  applyAction,
  applyConfigPatch,
  createGame,
  hintsFromView,
  presetConfig,
  projectFor,
  topology,
  type GameView,
} from '../../src/engine';
import { players } from '../../src/engine/testing/kit';
import { readFileSync } from 'node:fs';
import { boardData, piecesOf, previewPiece, spotOf, standsOn } from '../../src/ui/game/board-data';
import { CLASSIC_PAINTS, type Paints } from '../../src/ui/board/seat-paints';
import { edgeEnds, vertexPoint } from '../../src/ui/game/board-geometry';
import { harbourName } from '../../src/ui/game/format';
import { nearestSpot, targetsFor } from '../../src/ui/game/targets';
import { newlyFound } from '../../src/ui/game/use-placed';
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

  // From the owner's picture (D-080): row from the top, tile in the row from the left, side of that tile.
  const PORTS = [
    [0, 0, 'NW'],
    [0, 1, 'NE'],
    [1, 3, 'NE'],
    [2, 4, 'E'],
    [3, 3, 'SE'],
    [4, 1, 'SE'],
    [4, 0, 'SW'],
    [3, 0, 'W'],
    [1, 0, 'W'],
  ] as const;
  const DEGREES = { E: 0, SE: 60, SW: 120, W: 180, NW: 240, NE: 300 };
  /** Middle of each of those sides, worked out from the picture alone; tiles have size 1, y points down. */
  const expected = PORTS.map(([row, column, side]) => {
    const width = Math.sqrt(3);
    const tilesInRow = [3, 4, 5, 4, 3][row] ?? 0;
    const angle = (DEGREES[side] * Math.PI) / 180;
    return {
      x: (column - (tilesInRow - 1) / 2) * width + (Math.cos(angle) * width) / 2,
      z: (row - 2) * 1.5 + (Math.sin(angle) * width) / 2,
    };
  });

  it.each(['random', 'beginner'] as const)(
    'draws the harbours of a %s board where they belong, on both boards',
    (layout) => {
      const standard = presetConfig('standard', 2);
      const config = { ...standard, board: { ...standard.board, layout } };
      for (let i = 0; i < 10; i += 1) {
        const view = projectFor(createGame(config, `ports-${layout}-${i}`, players(2)), 's0');
        const solid = boardData(view).harbours.map((h) => portPlace(h, hexToWorld(h.hex, 1), 1));
        const flat = view.board.harbours.map((h) => {
          const [a, b] = edgeEnds(h.edge, 1);
          return { x: (a.x + b.x) / 2, z: (a.y + b.y) / 2 };
        });
        for (const drawn of [solid, flat]) {
          expect(drawn).toHaveLength(9);
          for (const place of expected) expect(drawn.some((p) => near(p, place))).toBe(true);
        }
      }
    },
  );

  it('writes the rates of this game on the harbours', () => {
    for (const [preset, generic, specific] of [
      ['standard', 3, 2],
      ['busyPorts', 2, 1],
    ] as const) {
      const view = projectFor(createGame(presetConfig(preset, 2), 'rates-1', players(2)), 's0');
      for (const h of boardData(view).harbours)
        expect(h.ratio).toBe(h.resource === undefined ? generic : specific);
      const names = view.board.harbours.map((h) => harbourName(view, h.kind));
      expect(names).toContain(`${generic}:1 harbour`);
      expect(names).toContain(`${specific}:1 wool harbour`);
    }
  });

  it('uses the same player colours on the board and in the controls', () => {
    const css = readFileSync('src/ui/theme/tokens.css', 'utf8');
    SEAT_COLOUR.forEach((colour, i) => {
      expect(CLASSIC_PAINTS[i]).toBe(`#${colour.toString(16).padStart(6, '0')}`);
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
    const paints: Paints = ['#123456', '#123456', '#123456', '#123456'];
    const ghost = previewPiece(view, paints, city);
    expect(ghost).toMatchObject({ kind: 'town', colour: '#123456', ...spotOf(city.id) });
    expect(piecesOf(view, paints)).toHaveLength(2);
    expect(piecesOf(view, paints, city.id).map((p) => p.kind)).toEqual(['road']);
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

describe('a board in fog (D-129)', () => {
  it('is handed to the renderer as clouds and question marks, and knows what was just found', () => {
    const made = applyConfigPatch(presetConfig('standard', 3), {
      board: { fog: { tiles: true, numbers: true } },
    });
    if (!made.ok) throw new Error('refused');
    const state = createGame(made.config, 'foggy-board-1', players(3));
    const view = projectFor(state, 's0');
    const { tiles } = boardData(view);
    expect(tiles.filter((x) => x.terrain === 'fog' && x.token === HIDDEN_NUMBER)).toHaveLength(18);
    expect(tiles.filter((x) => x.terrain === 'barren' && x.token === null)).toHaveLength(1);
    const around = (v: string) => t.vertexHexes[v] ?? [];
    const vertex =
      t.vertices.find(
        (v) => around(v).length === 3 && !around(v).includes(state.robberHex ?? ''),
      ) ?? '';
    const r = applyAction(state, { type: 'SETUP_PLACE_SETTLEMENT', vertex }, state.turn.activeSeat);
    if (!r.ok) throw new Error(r.error);
    const after = projectFor(r.state, 's0');
    expect(newlyFound(view.board, after.board).sort()).toEqual([...around(vertex)].sort());
    expect(newlyFound(after.board, after.board)).toEqual([]);
  });
});
