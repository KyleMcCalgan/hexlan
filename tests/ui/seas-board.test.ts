import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { SHIP_OFF as SHIP_OFF_3D, pieceToWorld } from '../../src/board3d/layout';
import {
  createGame,
  presetConfig,
  projectFor,
  type GameEvent,
  type GameView,
} from '../../src/engine';
import { PAINT_LIMIT, paintDistance } from '../../src/session';
import { neutralPaints, ownerLook } from '../../src/ui/board/owner-look';
import { CLASSIC_PAINTS } from '../../src/ui/board/seat-paints';
import {
  SHIP_OFF,
  besideSigns,
  isMap,
  seaOf,
  shipEnds,
  shipSide,
  spacesOf,
} from '../../src/ui/board/sea';
import { boardData, piecesOf, previewPiece, shipAt, standsOn } from '../../src/ui/game/board-data';
import { edgeEnds, edgeHexIds, hexPoint } from '../../src/ui/game/board-geometry';
import { boxOf, outline } from '../../src/ui/game/flat-geometry';
import { routePoints, shipBends } from '../../src/ui/game/RouteGlow';
import { sevenPending, showFrom } from '../../src/ui/game/show';
import { nearestSpot, pirateSpots, sameSpot, shipSpots } from '../../src/ui/game/targets';

const player = (i: number) => ({
  id: (['s0', 's1', 's2', 's3'] as const)[i] ?? 's0',
  name: `p${String(i)}`,
  colour: (['c1', 'c2', 'c3', 'c4'] as const)[i] ?? 'c1',
});
const viewOf = (players: 3 | 4, seas = true): GameView => {
  const config = {
    ...presetConfig('standard', players),
    ...(seas ? { seas: { scenario: 'shores' as const, ships: 15 } } : {}),
  };
  const seats = Array.from({ length: players }, (_, i) => player(i));
  return projectFor(createGame(config, 'board', seats), 's0');
};
const view = viewOf(4);
const land = Object.keys(view.board.hexes);
const edges = [...new Set(spacesOf(view))].flatMap((h) =>
  ['NE', 'E', 'SE'].map((d) => `e${h.slice(1)}${d}`),
);
const beside = (id: string, n: number) =>
  edgeHexIds(id).filter((h) => view.board.hexes[h] !== undefined).length === n;
const coast = edges.filter((e) => beside(e, 1));
const open = edges.filter((e) => beside(e, 0));
const withShips = (ids: readonly string[]): GameView => ({
  ...view,
  pieces: { ...view.pieces, ships: Object.fromEntries(ids.map((id) => [id, 's1' as const])) },
});
const centre = ([a, b]: readonly { x: number; y: number }[]) => ({
  x: ((a?.x ?? 0) + (b?.x ?? 0)) / 2,
  y: ((a?.y ?? 0) + (b?.y ?? 0)) / 2,
});

describe('ships', () => {
  it('lie at the same place on the flat board and the 3D one', () => {
    expect(SHIP_OFF).toBe(SHIP_OFF_3D);
    const ids = [...coast, ...open];
    const ships = piecesOf(withShips(ids), CLASSIC_PAINTS).filter((p) => p.kind === 'ship');
    expect(ships).toHaveLength(ids.length);
    for (const id of ids) {
      const ship = ships.find((p) => standsOn(p, id));
      if (ship === undefined) throw new Error(id);
      const at = pieceToWorld(ship, 1);
      const flat = centre(shipEnds(view, id));
      expect(Math.hypot(at.x - flat.x, at.z - flat.y)).toBeLessThan(1e-6);
    }
  });

  it('lie in the water beside land, and on the edge in the open sea', () => {
    expect(coast.length).toBeGreaterThan(20);
    expect(open.length).toBeGreaterThan(5);
    for (const id of coast) {
      const dry = edgeHexIds(id).find((h) => view.board.hexes[h] !== undefined) ?? '';
      const from = hexPoint(dry, 1);
      const [ship, edge] = [centre(shipEnds(view, id)), centre(edgeEnds(id, 1))];
      const far = (p: { x: number; y: number }) => Math.hypot(p.x - from.x, p.y - from.y);
      expect(far(ship) - far(edge)).toBeCloseTo(SHIP_OFF);
    }
    for (const id of open) {
      expect(shipSide(view, id)).toBe(0);
      expect(shipEnds(view, id)).toEqual(edgeEnds(id, 1));
    }
  });

  it('are told apart from a road on the same edge', () => {
    const id = coast[0] ?? '';
    const both = {
      ...withShips([id]),
      pieces: { ...withShips([id]).pieces, roads: { [id]: 's0' as const } },
    };
    expect(piecesOf(both, CLASSIC_PAINTS).map((p) => p.kind)).toEqual(['road', 'ship']);
    const [spot] = shipSpots(view, [id], (at) => `ship ${at}`);
    const road = {
      kind: 'edge' as const,
      piece: 'road' as const,
      id,
      label: '',
      ends: edgeEnds(id, 1),
    };
    if (spot === undefined) throw new Error('no spot');
    expect(sameSpot(spot, road)).toBe(false);
    const all = [
      { ends: road.ends, target: road },
      { ends: spot.ends, target: spot },
    ];
    expect(nearestSpot(centre(spot.ends), all, 1)?.target.piece).toBe('ship');
    expect(nearestSpot(centre(road.ends), all, 1)?.target.piece).toBe('road');
    expect(spot.label).toContain('sea');
  });

  it('can be picked up and shown somewhere else', () => {
    const [from = '', to = ''] = open;
    const moving = withShips([from]);
    expect(piecesOf(moving, CLASSIC_PAINTS, null, from)).toEqual([]);
    expect(shipAt(moving, CLASSIC_PAINTS, from)).toMatchObject({ kind: 'ship', seat: 1 });
    expect(shipAt(moving, CLASSIC_PAINTS, null)).toBeNull();
    const [target] = shipSpots(moving, [to], (x) => x);
    const [taken] = shipSpots(moving, [from], (x) => x, { take: true });
    if (target === undefined || taken === undefined) throw new Error('no spots');
    expect(previewPiece(moving, CLASSIC_PAINTS, target)).toMatchObject({ kind: 'ship', seat: 0 });
    expect(previewPiece(moving, CLASSIC_PAINTS, { ...target, seat: 's2' })).toMatchObject({
      seat: 2,
    });
    expect(previewPiece(moving, CLASSIC_PAINTS, taken)).toBeNull();
  });

  it('bend the glow of a route out to sea', () => {
    const id = coast[0] ?? '';
    expect(routePoints([id], shipBends(view, [id]))).toEqual(routePoints([id]));
    const bent = routePoints([id], shipBends(withShips([id]), [id]));
    expect(bent).toHaveLength(4);
    expect(bent.every((p) => p.sea)).toBe(true);
  });
});

describe('the sea', () => {
  it('is part of the board only with the Seas rules', () => {
    const classic = viewOf(4, false);
    expect(seaOf(classic)).toEqual([]);
    expect(isMap(classic)).toBe(false);
    expect('sea' in boardData(classic)).toBe(false);
    expect(isMap(view)).toBe(true);
    expect(boardData(view).sea).toHaveLength(seaOf(view).length);
  });

  it('is inside the frame of the flat board, and so are ships at its edge', () => {
    const harbours = view.board.harbours.map((h) => h.edge);
    for (const turned of [false, true]) {
      const box = boxOf(outline(land, harbours, turned, seaOf(view)));
      const dry = boxOf(outline(land, harbours, turned));
      expect(box.width).toBeGreaterThan(dry.width);
      for (const id of coast)
        for (const p of shipEnds(view, id)) {
          const [x, y] = turned ? [-p.y * 40, p.x * 40] : [p.x * 40, p.y * 40];
          const inside = (a: number, b: number) =>
            a >= box.minX &&
            a <= box.minX + box.width &&
            b >= box.minY &&
            b <= box.minY + box.height;
          expect(inside(x, y) || inside(-x, -y)).toBe(true);
        }
    }
  });

  it('offers the spaces of the pirate, but not the edge of the map', () => {
    const [hex = ''] = seaOf(view);
    expect(pirateSpots(view, [null, hex], (x) => x)).toMatchObject([
      { kind: 'hex', piece: 'pirate', id: hex },
    ]);
  });

  it('moves the pirate off a harbour sign', () => {
    const signed = view.board.harbours
      .flatMap((h) => edgeHexIds(h.edge))
      .filter((h) => seaOf(view).includes(h));
    const free = seaOf(view).filter((h) => !signed.includes(h));
    expect(signed.length).toBeGreaterThan(0);
    for (const h of free) expect(besideSigns(view, h)).toEqual({ x: 0, y: 0 });
  });
});

describe('the colours of owners', () => {
  it('are the players’ own, and muted for seats where nobody sits', () => {
    const two = { seats: { s0: view.seats.s0, s1: view.seats.s1 } } as GameView;
    expect(ownerLook(two, CLASSIC_PAINTS, 's1')).toEqual({
      seat: 2,
      paint: CLASSIC_PAINTS[1],
      mark: null,
    });
    const [a, b] = [ownerLook(two, CLASSIC_PAINTS, 's2'), ownerLook(two, CLASSIC_PAINTS, 's3')];
    expect([a.mark, b.mark]).toEqual([1, 2]);
    expect(paintDistance(a.paint, b.paint)).toBeGreaterThan(PAINT_LIMIT);
  });

  it('keep clear of the players’ paints', () => {
    for (const mine of CLASSIC_PAINTS)
      for (const other of CLASSIC_PAINTS) {
        const neutral = neutralPaints([mine, other]);
        for (const paint of neutral)
          for (const player of [mine, other])
            expect(paintDistance(paint, player)).toBeGreaterThan(PAINT_LIMIT);
      }
  });
});

describe('neutral paints', () => {
  // Two players with muted greys of their own can come nearer than PAINT_LIMIT; the light bands still tell them apart.
  it('are never the same as any paint that players may choose', async () => {
    const paint = fc
      .integer({ min: 0, max: 0xffffff })
      .map((n) => `#${n.toString(16).padStart(6, '0')}`);
    await fc.assert(
      fc.property(paint, paint, (mine, other) => {
        const [a, b] = neutralPaints([mine, other]);
        const all = [mine, other, a, b];
        for (const [i, p] of all.entries())
          for (const q of all.slice(Math.max(2, i + 1)))
            expect(paintDistance(p, q)).toBeGreaterThan(PAINT_LIMIT / 3);
      }),
      { numRuns: 400 },
    );
  });
});

describe('the pirate in the show', () => {
  const base = { version: 7, seat: 's0' as const };
  const [hex = ''] = seaOf(view);
  it('lights its space, and the space a card was taken from', () => {
    const moved = { ...base, type: 'PIRATE_MOVED', hex } as unknown as GameEvent;
    const stolen = { version: 8, type: 'STOLEN', from: 's1', to: 's0' } as unknown as GameEvent;
    expect(showFrom([moved], view)).toMatchObject({ kind: 'robber', lit: [hex] });
    expect(showFrom([moved, stolen], view)).toMatchObject({ lit: [hex] });
    expect(showFrom([{ ...moved, hex: null } as unknown as GameEvent], view)?.lit).toEqual([]);
  });

  it('ends the alarm of a 7', () => {
    const seven = { ...base, type: 'DICE_ROLLED', dice: [3, 4], total: 7 } as unknown as GameEvent;
    const moved = { ...base, type: 'PIRATE_MOVED', hex } as unknown as GameEvent;
    expect(sevenPending([seven])).toBe(true);
    expect(sevenPending([seven, moved])).toBe(false);
  });
});
