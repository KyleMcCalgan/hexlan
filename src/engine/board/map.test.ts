import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { applyAction } from '../apply';
import {
  DEFAULT_SUPPLIES,
  applyConfigPatch,
  matchingPreset,
  maxVictoryTarget,
  parseGameConfig,
  presetConfig,
  suggestSupplies,
  withPreset,
  deckCounts,
  type GameConfig,
} from '../config';
import { createGame } from '../create';
import { checkInvariants } from '../invariants';
import { getLegalActions } from '../legal';
import { Rng, seedToState } from '../rng';
import { longestRoadLength } from '../scoring';
import { boost, randomMove } from '../testing/bot';
import { edit, players } from '../testing/kit';
import { generateBoard, terrainsApart, tokensBalanced } from './generate';
import {
  buildingSpots,
  centredShape,
  freePortPlaces,
  gameMapSchema,
  mapIssues,
  terrainCounts,
  terrainRange,
  tokenCounts,
  type GameMap,
  type MapShape,
} from './map';
import { STANDARD_HEXES, hexId, topology, topologyOf } from './topology';

/** Random land: grown tile by tile, sometimes jumping over water to start another island. */
function randomShape(seed: string, size: number, ports: number): MapShape {
  const rng = new Rng(seedToState(seed));
  const at: [number, number][] = [[0, 0]];
  const has = (q: number, r: number) => at.some(([a, b]) => a === q && b === r);
  while (at.length < size) {
    const [q, r] = at[rng.int(at.length)] ?? [0, 0];
    const [dq, dr] = (
      [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
        [1, -1],
        [-1, 1],
      ] as const
    )[rng.int(6)] ?? [1, 0];
    const step = rng.int(12) === 0 ? 2 : 1;
    const [x, y] = [q + dq * step, r + dr * step];
    if (Math.max(Math.abs(x), Math.abs(y), Math.abs(x + y)) <= 5 && !has(x, y)) at.push([x, y]);
  }
  const shape: MapShape = { tiles: at.map(([q, r]) => hexId(q, r)), ports: [] };
  for (let i = 0; i < ports; i += 1) {
    const places = freePortPlaces(shape);
    const place = places[rng.int(Math.max(1, places.length))];
    if (place !== undefined) shape.ports.push(place);
  }
  return centredShape(shape);
}
const mapOf = (shape: MapShape, over: Partial<GameMap> = {}): GameMap => ({
  id: 'm'.repeat(22),
  name: 'Test island',
  author: 'Ann',
  tags: [],
  ...shape,
  ...over,
});
const shapes = fc.record({
  seed: fc.string({ minLength: 8, maxLength: 12 }),
  size: fc.integer({ min: 10, max: 60 }),
  ports: fc.integer({ min: 0, max: 20 }),
});

describe('sharing out tiles and numbers', () => {
  it('gives the standard amounts for 19 tiles', () => {
    expect(terrainCounts(19)).toEqual({
      forest: 4,
      pasture: 4,
      fields: 4,
      hills: 3,
      mountains: 3,
      desert: 1,
    });
    expect(tokenCounts(18)).toEqual([1, 2, 2, 2, 2, 2, 2, 2, 2, 1]);
    expect(deckCounts(25)).toEqual({
      knight: 14,
      victory_point: 5,
      road_building: 2,
      year_of_plenty: 2,
      monopoly: 2,
    });
  });

  it('keeps the shares on other sizes, and says what the draw decides', () => {
    expect(terrainCounts(30)).toEqual({
      forest: 6,
      pasture: 6,
      fields: 6,
      hills: 5,
      mountains: 5,
      desert: 2,
    });
    expect(terrainRange(12)).toEqual({
      forest: { min: 2, max: 3 },
      pasture: { min: 2, max: 3 },
      fields: { min: 2, max: 3 },
      hills: { min: 2, max: 2 },
      mountains: { min: 2, max: 2 },
      desert: { min: 1, max: 1 },
    });
    for (let n = 10; n <= 60; n += 1) {
      const counts = Object.values(terrainCounts(n));
      expect(counts.reduce((a, b) => a + b, 0)).toBe(n);
      expect(tokenCounts(n).reduce((a, b) => a + b, 0)).toBe(n);
    }
  });
});

describe('maps', () => {
  it('finds what is wrong with a shape', () => {
    const line = (n: number) => Array.from({ length: n }, (_, q) => hexId(q, 0));
    expect(mapIssues({ tiles: line(9), ports: [] })).toEqual(['TOO_FEW_TILES']);
    expect(mapIssues({ tiles: line(15), ports: [] })).toEqual([]);
    expect(mapIssues({ tiles: line(16), ports: [] })).toEqual(['TOO_WIDE']);
    expect(mapIssues({ tiles: [...line(10), 'h0,0'], ports: [] })).toEqual(['SAME_TILE_TWICE']);
    expect(mapIssues({ tiles: line(10), ports: ['e0,0E'] })).toEqual(['PORT_NOT_ON_COAST']);
    expect(mapIssues({ tiles: line(10), ports: ['e9,9E'] })).toEqual(['PORT_NOT_ON_COAST']);
    // The two upper sides of one tile share a corner.
    expect(mapIssues({ tiles: line(10), ports: ['e0,0NE', 'e0,-1SE'] })).toEqual([
      'PORTS_TOO_CLOSE',
    ]);
    expect(gameMapSchema.safeParse(mapOf({ tiles: line(9), ports: [] })).success).toBe(false);
    expect(
      gameMapSchema.safeParse(mapOf({ tiles: line(12), ports: [] }, { name: '  ' })).success,
    ).toBe(false);
  });

  it('accepts the standard island with its nine harbours', () => {
    const board = generateBoard(new Rng(seedToState('standard-1')), {
      layout: 'random',
      balance: 'standard',
    });
    const shape = { tiles: [...STANDARD_HEXES], ports: board.harbours.map((h) => h.edge) };
    expect(mapIssues(shape)).toEqual([]);
    expect(centredShape(shape)).toEqual({ tiles: shape.tiles, ports: [...shape.ports].sort() });
    expect(buildingSpots(shape.tiles)).toBeGreaterThan(18);
  });

  it('makes one shape of the same map drawn in two places', () => {
    const a = randomShape('two-places', 25, 6);
    const move = (id: string) =>
      id.replace(
        /(-?\d+),(-?\d+)/,
        (_, q: string, r: string) => `${Number(q) + 7},${Number(r) - 4}`,
      );
    expect(centredShape({ tiles: a.tiles.map(move), ports: a.ports.map(move) })).toEqual(a);
  });

  it('knows the shore of a lake', () => {
    const ring = STANDARD_HEXES.filter((h) => h !== 'h0,0');
    expect(topology(ring).coast).toHaveLength(36);
    // One water hex has room for one harbour.
    const places = freePortPlaces({ tiles: ring, ports: ['e0,0E'] });
    expect(places).not.toContain('e-1,0E');
    expect(places).toHaveLength(30);
  });

  it('fills any shape the same way for the same seed, with balanced numbers and every kind of harbour', async () => {
    await fc.assert(
      fc.property(
        shapes,
        fc.constantFrom('standard', 'strict'),
        fc.constantFrom(true, undefined),
        ({ seed, size, ports }, balance, terrainApart) => {
          const map = randomShape(seed, size, ports);
          expect(mapIssues(map)).toEqual([]);
          const make = () =>
            generateBoard(new Rng(seedToState(seed)), {
              layout: 'custom',
              balance,
              map,
              terrainApart,
            });
          const board = make();
          expect(make()).toEqual(board);
          expect(Object.keys(board.hexes).sort()).toEqual([...map.tiles].sort());
          const count: Record<string, number> = {};
          const tokens: Record<string, number | null> = {};
          for (const [h, c] of Object.entries(board.hexes)) {
            count[c.terrain] = (count[c.terrain] ?? 0) + 1;
            tokens[h] = c.token;
            expect(c.token === null).toBe(c.terrain === 'desert');
          }
          for (const [t, { min, max }] of Object.entries(terrainRange(size))) {
            expect(count[t] ?? 0).toBeGreaterThanOrEqual(min);
            expect(count[t] ?? 0).toBeLessThanOrEqual(max);
          }
          expect(tokensBalanced(tokens, balance)).toBe(true);
          if (terrainApart) expect(terrainsApart(board.hexes)).toBe(true);
          expect(board.harbours.map((h) => h.edge)).toEqual(map.ports);
          const kinds = board.harbours.map((h) => h.kind).filter((k) => k !== 'generic');
          expect(kinds).toHaveLength(Math.ceil(map.ports.length / 2));
          expect(new Set(kinds).size).toBe(Math.min(5, kinds.length));
        },
      ),
      { numRuns: 150 },
    );
  });
});

describe('maps and supplies in the rules', () => {
  const map = mapOf(randomShape('rules-map-1', 40, 10));
  const patched = (config: GameConfig, patch: unknown) => {
    const r = applyConfigPatch(config, patch);
    if (!r.ok) throw new Error(JSON.stringify(r.issues));
    return r.config;
  };

  it('puts a map in and takes it out again', () => {
    const base = presetConfig('twoPlayer');
    const on = patched(base, { board: { map } });
    expect(on.board).toMatchObject({ layout: 'custom', map: { name: 'Test island' } });
    expect(parseGameConfig(on).ok).toBe(true);
    expect(patched(on, { victoryTarget: 12 }).board.map).toEqual(map);
    expect(patched(on, { board: { balance: 'strict' } }).board.map).toEqual(map);
    expect(patched(on, { board: { map: null } })).toEqual(base);
    expect(patched(on, { board: { layout: 'random' } })).toEqual(base);
    expect(patched(on, { board: { layout: 'beginner' } }).board.map).toBeUndefined();
  });

  it('refuses a map without the layout for it, and the other way round', () => {
    const base = presetConfig('standard');
    expect(parseGameConfig({ ...base, board: { ...base.board, map } }).ok).toBe(false);
    expect(parseGameConfig({ ...base, board: { ...base.board, layout: 'custom' } }).ok).toBe(false);
  });

  it('keeps map and supplies when the preset or the number of players changes', () => {
    const on = patched(presetConfig('twoPlayer'), { board: { map }, supplies: { roads: 30 } });
    expect(matchingPreset(on)).toBe('twoPlayer');
    const quick = withPreset(on, 'quick');
    expect(quick).toMatchObject({ victoryTarget: 8, supplies: { roads: 30 }, board: { map } });
    expect(withPreset(on, 'beginner').board).toMatchObject({ layout: 'beginner' });
    expect(withPreset(on, 'beginner').supplies).toEqual(DEFAULT_SUPPLIES);
  });

  it('brings the supplies of a map along, and the standard ones back', () => {
    const supplies = suggestSupplies(40);
    const base = presetConfig('twoPlayer');
    const on = patched(base, { board: { map: { ...map, supplies } } });
    expect(on.supplies).toEqual(supplies);
    expect(patched(on, { board: { map } }).supplies).toEqual(DEFAULT_SUPPLIES);
  });

  it('never leaves a target that nobody can reach', () => {
    expect(maxVictoryTarget(DEFAULT_SUPPLIES)).toBe(20);
    const few = patched(presetConfig('twoPlayer'), {
      supplies: { settlements: 3, cities: 2, deck: 15 },
    });
    expect(few.victoryTarget).toBe(maxVictoryTarget(few.supplies));
    expect(applyConfigPatch(few, { victoryTarget: 15 }).ok).toBe(false);
    const hand = patched(presetConfig('quick', 4), { fixedHand: { ore: 4, wool: 4 } });
    expect(patched(hand, { supplies: { bank: 10 } }).fixedHand).toMatchObject({ ore: 2, wool: 2 });
  });

  it('suggests the standard amounts up to 19 tiles and more after that', () => {
    expect(suggestSupplies(12)).toEqual(DEFAULT_SUPPLIES);
    expect(suggestSupplies(60)).toEqual({
      bank: 60,
      roads: 47,
      settlements: 9,
      cities: 7,
      deck: 75,
    });
  });
});

describe('games on drawn maps', () => {
  it('always has room for the opening, keeps every invariant and can be won', async () => {
    let won = 0;
    await fc.assert(
      fc.property(shapes, fc.constantFrom<(2 | 3 | 4)[]>(2, 3, 4), ({ seed, size, ports }, n) => {
        const map = mapOf(randomShape(seed, size, ports));
        const r = applyConfigPatch(presetConfig('standard', n), {
          board: { map },
          supplies: suggestSupplies(size),
          victoryTarget: 6,
        });
        if (!r.ok) throw new Error('config');
        let state = createGame(r.config, `game-${seed}`.replace(/[^\w-]/g, '_'), players(n));
        const rng = new Rng(seedToState(seed));
        for (let i = 0; i < 260 && state.winner === null; i += 1) {
          if (state.turn.phase === 'SETUP') {
            const legal = getLegalActions(state, state.turn.activeSeat);
            expect(legal.settlementVertices.length + legal.roadEdges.length).toBeGreaterThan(0);
          } else if (i % 6 === 0) state = boost(state, rng);
          const move = randomMove(state, rng);
          const done = applyAction(state, move.action, move.seat);
          if (done.ok) state = done.state;
          if (i % 20 === 0) expect(checkInvariants(state)).toEqual([]);
        }
        expect(state.turn.phase).not.toBe('SETUP');
        expect(checkInvariants(state)).toEqual([]);
        if (state.winner !== null) won += 1;
      }),
      { numRuns: 40 },
    );
    expect(won).toBeGreaterThan(0);
  });

  it('has room for the opening of four on the smallest land, packed as tightly as can be', () => {
    const blob = [
      'h0,0',
      'h1,0',
      'h0,1',
      'h-1,1',
      'h-1,0',
      'h0,-1',
      'h1,-1',
      'h2,-1',
      'h2,-2',
      'h1,-2',
    ];
    for (let i = 0; i < 200; i += 1) {
      const r = applyConfigPatch(presetConfig('standard', 4), {
        board: { map: mapOf({ tiles: blob, ports: [] }) },
      });
      if (!r.ok) throw new Error('config');
      let state = createGame(r.config, `tight-seed-${i}`, players(4));
      const rng = new Rng(seedToState(`tight-${i}`));
      for (let k = 0; k < 200 && state.turn.phase === 'SETUP'; k += 1) {
        const move = randomMove(state, rng);
        const done = applyAction(state, move.action, move.seat);
        if (done.ok) state = done.state;
      }
      expect(state.turn.phase).toBe('PRE_ROLL');
    }
  });
});

describe('the longest road with many roads', () => {
  /** Tries every path, one step at a time, without any shortcut. */
  function slow(state: Parameters<typeof longestRoadLength>[0], seat: 's0'): number {
    const t = topologyOf(state.board);
    const walk = (v: string, used: ReadonlySet<string>): number => {
      const b = state.pieces.buildings[v];
      if (used.size > 0 && b !== undefined && b.seat !== seat) return used.size;
      return Math.max(
        used.size,
        ...(t.vertexEdges[v] ?? [])
          .filter((e) => state.pieces.roads[e] === seat && !used.has(e))
          .map((e) =>
            walk((t.edgeVertices[e] ?? []).find((x) => x !== v) ?? '', new Set([...used, e])),
          ),
      );
    };
    return Math.max(...t.vertices.map((v) => walk(v, new Set())));
  }
  const start = createGame(presetConfig('standard', 2), 'long-road-1', players(2));

  it('finds the same length as trying every path', async () => {
    const t = topology();
    await fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 1_000_000 }),
        fc.integer({ min: 1, max: 14 }),
        (n, k) => {
          const rng = new Rng(seedToState(`roads-${n}-xx`));
          const state = edit(start, (d) => {
            let at = t.vertices[rng.int(t.vertices.length)] ?? '';
            for (let i = 0; i < k * 2 && Object.keys(d.pieces.roads).length < k; i += 1) {
              const e = (t.vertexEdges[at] ?? [])[rng.int(t.vertexEdges[at]?.length ?? 1)] ?? '';
              d.pieces.roads[e] = 's0';
              at = (t.edgeVertices[e] ?? []).find((v) => v !== at) ?? at;
            }
            for (let i = 0; i < 3; i += 1)
              d.pieces.buildings[t.vertices[rng.int(t.vertices.length)] ?? ''] = {
                seat: 's1',
                kind: 'settlement',
              };
          });
          expect(longestRoadLength(state, 's0')).toBe(slow(state, 's0'));
        },
      ),
      { numRuns: 300 },
    );
  });
});
