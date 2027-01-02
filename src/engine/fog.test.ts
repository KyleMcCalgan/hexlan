import { describe, expect, it } from 'vitest';
import { applyAction } from './apply';
import { centredShape, gameMapSchema, type GameMap } from './board/map';
import { topologyOf } from './board/topology';
import { applyConfigPatch, defaultGameConfig, matchingPreset, withPreset } from './config';
import { foggedHexes, seenBoard, startHex } from './fog';
import { TERRAIN_RESOURCE, type SeatId } from './ids';
import { hashView, projectFor } from './project';
import { Rng, seedToState } from './rng';
import { mergeView, splitView, type GameEvent } from './schemas';
import { gameStateSchema } from './state-schema';
import { boost, randomMove } from './testing/bot';
import { edit, giveHand, mainPhase, must, newGame, playing, rejected } from './testing/kit';
import type { GameState } from './types';
import { drawnMap, SHAPES } from '../../tests/kit/map-kit';

const TILES = { board: { fog: { tiles: true } } };
const NUMBERS = { board: { fog: { numbers: true } } };
const BOTH = { board: { fog: { tiles: true, numbers: true } } };

const around = (state: GameState, vertex: string) =>
  topologyOf(state.board).vertexHexes[vertex] ?? [];
const found = (events: readonly GameEvent[]) =>
  events.flatMap((e) => (e.type === 'TILES_FOUND' ? e.tiles : []));
/** A corner of three tiles, none of them where the robber begins. */
function inland(state: GameState): string {
  const start = startHex(state.board);
  const v = topologyOf(state.board).vertices.find(
    (x) => around(state, x).length === 3 && !around(state, x).includes(start),
  );
  if (v === undefined) throw new Error('no corner');
  return v;
}

describe('fog in the rules', () => {
  it('is no field at all when it is off, as in every game before it', () => {
    const base = defaultGameConfig();
    const on = applyConfigPatch(base, TILES);
    if (!on.ok) throw new Error('refused');
    expect(on.config.board).toEqual({ ...base.board, fog: { tiles: true } });
    expect(matchingPreset(on.config)).toBeNull();
    const more = applyConfigPatch(on.config, NUMBERS);
    expect(more.ok && more.config.board.fog).toEqual({ tiles: true, numbers: true });
    const off = applyConfigPatch(on.config, { board: { fog: { tiles: false } } });
    expect(off.ok && off.config).toEqual(base);
    expect(off.ok && 'fog' in off.config.board).toBe(false);
  });

  it('comes with a map that has it and goes with that map, but the host may switch it', () => {
    const plain = drawnMap('p', 'Plain', SHAPES.islands, 5);
    const misty = { ...drawnMap('m', 'Misty', SHAPES.islands, 5), fog: { numbers: true as const } };
    const on = applyConfigPatch(defaultGameConfig(), { board: { map: misty } });
    if (!on.ok) throw new Error('refused');
    expect(on.config.board.fog).toEqual({ numbers: true });
    expect(matchingPreset(on.config)).toBe('standard');
    expect(withPreset(on.config, 'quick').board.fog).toEqual({ numbers: true });
    const other = applyConfigPatch(on.config, { board: { map: plain } });
    expect(other.ok && other.config.board.fog).toBeUndefined();
    const none = applyConfigPatch(on.config, { board: { map: null } });
    expect(none.ok && none.config).toEqual(defaultGameConfig());
    const off = applyConfigPatch(on.config, { board: { fog: { numbers: false } } });
    expect(off.ok && off.config.board.fog).toBeUndefined();
    // What the host has chosen for themselves stays when another map comes.
    const own = applyConfigPatch(defaultGameConfig(), BOTH);
    const kept = own.ok ? applyConfigPatch(own.config, { board: { map: plain } }) : own;
    expect(kept.ok && kept.config.board.fog).toEqual({ tiles: true, numbers: true });
  });
});

/** The standard shape as a drawn map, with fog on these of its tiles. */
const partly = (fog: GameMap['fog'], count: number, rules = {}) => {
  const map = drawnMap('t', 'Partly', SHAPES.standard, 5);
  const fogged = map.tiles.slice(-count);
  return { fogged, patch: { board: { map: { ...map, fog, fogged }, ...rules } } };
};

describe('fog on some tiles of a map (D-131)', () => {
  it('stays in the map: the switches in the rules are off, and are for the whole board', () => {
    const { patch, fogged } = partly({ tiles: true }, 4);
    const r = applyConfigPatch(defaultGameConfig(), patch);
    if (!r.ok) throw new Error('refused');
    expect(r.config.board.fog).toBeUndefined();
    expect(r.config.board.map?.fogged).toEqual(fogged);
    expect(matchingPreset(r.config)).toBe('standard');
    expect(withPreset(r.config, 'quick').board.fog).toBeUndefined();
    // What the host has switched on stays when such a map comes and goes.
    const own = applyConfigPatch(r.config, NUMBERS);
    const gone = own.ok ? applyConfigPatch(own.config, { board: { map: null } }) : own;
    expect(gone.ok && gone.config.board.fog).toEqual({ numbers: true });
  });

  it('hides those tiles and no others, and everything once the rules say so', () => {
    const { patch, fogged } = partly({ tiles: true, numbers: true }, 6);
    const s = newGame(2, patch);
    const hidden = fogged.filter((h) => h !== startHex(s.board));
    expect([...foggedHexes(s)].sort()).toEqual([...hidden].sort());
    for (const [h, cell] of Object.entries(projectFor(s, 's0').board.hexes))
      expect(cell).toEqual(
        hidden.includes(h)
          ? { terrain: 'unknown', token: null, tokenHidden: true }
          : s.board.hexes[h],
      );
    const all = newGame(2, partly({ tiles: true }, 6, { fog: { tiles: true } }).patch);
    expect(foggedHexes(all)).toHaveLength(Object.keys(all.board.hexes).length - 1);
  });

  it('adds what the map hides to what the rules hide', () => {
    const { patch, fogged } = partly({ tiles: true }, 6, { fog: { numbers: true } });
    const s = newGame(2, patch);
    const seen = seenBoard(s).hexes;
    for (const h of foggedHexes(s)) {
      const own = s.board.hexes[h];
      if (fogged.includes(h))
        expect(seen[h]).toEqual({ terrain: 'unknown', token: null, tokenHidden: true });
      else if (own?.terrain === 'desert') expect(seen[h]).toEqual(own);
      else expect(seen[h]).toEqual({ terrain: own?.terrain, token: null, tokenHidden: true });
    }
  });

  it('refuses fog that is not on land, is there twice or hides nothing', () => {
    const { patch, fogged } = partly({ tiles: true }, 3);
    const { map } = patch.board;
    const ok = (over: object) => gameMapSchema.safeParse({ ...map, ...over }).success;
    expect(ok({})).toBe(true);
    expect(ok({ fogged: ['h90,90'] })).toBe(false);
    expect(ok({ fogged: [fogged[0], fogged[0]] })).toBe(false);
    expect(ok({ fogged: [] })).toBe(false);
    expect(ok({ fog: undefined })).toBe(false);
  });

  it('moves with the land when the map is put in the middle', () => {
    const shape = { tiles: ['h5,5', 'h6,5', 'h7,5'], ports: [], fogged: ['h7,5'] };
    expect(centredShape(shape)).toEqual({
      tiles: ['h-1,0', 'h0,0', 'h1,0'],
      ports: [],
      fogged: ['h1,0'],
    });
  });
});

describe('what lies in fog', () => {
  it('is everything but the tile the robber stands on, when nobody has built', () => {
    const s = newGame(3, TILES);
    expect(foggedHexes(s)).toHaveLength(18);
    const seen = seenBoard(s).hexes;
    expect(seen[s.robberHex ?? '']).toEqual({ terrain: 'desert', token: null });
    for (const h of foggedHexes(s))
      expect(seen[h]).toEqual({ terrain: 'unknown', token: s.board.hexes[h]?.token });
  });

  it('can be the numbers alone, or both', () => {
    const numbers = newGame(3, NUMBERS);
    for (const [h, cell] of Object.entries(seenBoard(numbers).hexes))
      expect(cell).toEqual(
        h === numbers.robberHex
          ? { terrain: 'desert', token: null }
          : { terrain: numbers.board.hexes[h]?.terrain, token: null, tokenHidden: true },
      );
    const both = newGame(3, BOTH);
    for (const h of foggedHexes(both))
      expect(seenBoard(both).hexes[h]).toEqual({
        terrain: 'unknown',
        token: null,
        tokenHidden: true,
      });
  });

  it('opens around a first house for everybody, and the second still brings its cards', () => {
    let s = newGame(2, BOTH);
    const v = inland(s);
    const r = must(s, { type: 'SETUP_PLACE_SETTLEMENT', vertex: v });
    const open = around(s, v);
    expect(r.events.map((e) => e.type)).toEqual(['SETUP_PLACED', 'TILES_FOUND']);
    expect(found(r.events)).toEqual(
      topologyOf(s.board)
        .hexes.filter((h) => open.includes(h))
        .map((hex) => ({ hex, ...s.board.hexes[hex] })),
    );
    for (const viewer of ['s0', 's1', 'public'] as const)
      for (const h of open)
        expect(projectFor(r.state, viewer).board.hexes[h]).toEqual(s.board.hexes[h]);
    // On to the second round.
    s = r.state;
    for (let i = 0; i < 2; i += 1) {
      const edge = topologyOf(s.board).vertexEdges[s.turn.setupStep?.lastSettlement ?? '']?.[0];
      s = must(s, { type: 'SETUP_PLACE_ROAD', edge: edge ?? '' }).state;
      const next = topologyOf(s.board).vertices.find(
        (x) => rejectedAt(s, x) === null && around(s, x).some((h) => foggedHexes(s).includes(h)),
      );
      const second = must(s, { type: 'SETUP_PLACE_SETTLEMENT', vertex: next ?? '' });
      if (second.events.some((e) => e.type === 'STARTING_RESOURCES')) {
        expect(second.events.map((e) => e.type)).toEqual([
          'SETUP_PLACED',
          'TILES_FOUND',
          'STARTING_RESOURCES',
        ]);
        const kinds = around(s, next ?? '').filter(
          (h) => TERRAIN_RESOURCE[s.board.hexes[h]?.terrain ?? 'desert'] !== null,
        );
        const hand = second.state.seats[s.turn.activeSeat]?.hand;
        expect(Object.values(hand ?? {}).reduce((a, n) => a + n, 0)).toBe(kinds.length);
      }
      s = second.state;
    }
  });

  it('opens beside a road too, and not where nothing new is touched', () => {
    let s = giveHand(mainPhase(playing(2, TILES)), 's0', { brick: 5, lumber: 5 });
    let steps = 0;
    for (let i = 0; i < 6; i += 1) {
      const before = new Set(foggedHexes(s));
      const edge = topologyOf(s.board).edges.find((e) => tryRoad(s, e));
      if (edge === undefined) break;
      const r = must(s, { type: 'BUILD_ROAD', edge });
      const fresh = (topologyOf(s.board).edgeHexes[edge] ?? []).filter((h) => before.has(h));
      expect(
        found(r.events)
          .map((t) => t.hex)
          .sort(),
      ).toEqual(fresh.sort());
      steps += fresh.length;
      s = giveHand(r.state, 's0', { brick: 5, lumber: 5 });
    }
    expect(steps).toBeGreaterThan(0);
  });

  it('lets the robber stand on hidden land without finding it', () => {
    const s = edit(mainPhase(playing(3, TILES)), (d) => {
      d.turn.phase = 'ROBBER_MOVE';
      d.turn.resumePhase = 'MAIN';
    });
    const [hex = ''] = foggedHexes(s);
    const r = must(s, { type: 'MOVE_ROBBER', hex });
    expect(found(r.events)).toEqual([]);
    expect(projectFor(r.state, 's0').board.hexes[hex]?.terrain).toBe('unknown');
    // And the tile it has left, which was open from the start, stays open.
    expect(foggedHexes(r.state)).not.toContain(startHex(s.board));
  });

  it('is gone once somebody has won', () => {
    const s = edit(playing(2, BOTH), (d) => {
      d.winner = 's0';
      d.turn.phase = 'GAME_OVER';
    });
    expect(projectFor(s, 's1').board).toEqual(s.board);
  });
});

const rejectedAt = (s: GameState, vertex: string) => {
  const r = applyAction(s, { type: 'SETUP_PLACE_SETTLEMENT', vertex }, s.turn.activeSeat);
  return r.ok ? null : r.error;
};
const tryRoad = (s: GameState, edge: string) =>
  applyAction(s, { type: 'BUILD_ROAD', edge }, 's0').ok;

/** The same game with what lies in fog swapped about: nobody at the table may be able to tell the two apart. */
function otherwise(s: GameState, rng: Rng, tilesOnly: boolean): GameState {
  const hidden = foggedHexes(s);
  const cells = rng.shuffle(hidden.map((h) => s.board.hexes[h]));
  return edit(s, (d) => {
    d.seed = 'another-seed-0001';
    hidden.forEach((h, i) => {
      const own = d.board.hexes[h];
      const cell = cells[i];
      if (own === undefined || cell === undefined) return;
      own.terrain = cell.terrain;
      if (!tilesOnly) own.token = cell.token;
    });
  });
}

describe('nothing about the fog leaves the host', () => {
  it.each([
    ['tiles', TILES, 3],
    ['both', BOTH, 2],
    ['part of a map', partly({ tiles: true, numbers: true }, 14).patch, 2],
  ] as const)('with %s hidden, whatever happens', (name, patch, n) => {
    let s = newGame(n, { ...patch, victoryTarget: 7 }, `fog-leak-${name}`);
    const rng = new Rng(seedToState(`fog-bot-${name}`));
    const opened = new Set<string>();
    const first = foggedHexes(s).length;
    let fogged = first;
    for (let i = 0; i < 1200 && s.winner === null; i += 1) {
      if (s.turn.phase === 'PRE_ROLL' && i % 5 === 0) s = boost(s, rng);
      const swapped = otherwise(s, rng, name === 'tiles');
      for (const viewer of [...s.seatOrder, 'public'] as (SeatId | 'public')[]) {
        const view = projectFor(s, viewer);
        expect(view).toEqual(projectFor(swapped, viewer));
        expect(view.seed).toBe('');
        // As a client puts it together: the old land of the statics never wins.
        const old = splitView(projectFor(newGame(n, patch, `fog-leak-${name}`), viewer)).statics;
        const merged = mergeView({ ...old, config: view.config }, splitView(view).dyn);
        expect(hashView(merged)).toBe(hashView(view));
      }
      const move = randomMove(s, rng);
      const r = applyAction(s, move.action, move.seat);
      if (!r.ok) continue;
      for (const t of found(r.events)) {
        expect(opened.has(t.hex)).toBe(false);
        opened.add(t.hex);
      }
      const left = foggedHexes(r.state).length;
      expect(left).toBeLessThanOrEqual(fogged);
      if (r.state.winner === null) expect(opened.size).toBe(first - left);
      fogged = left;
      s = r.state;
    }
    // Some games end early; what counts is that land was found at all.
    expect(opened.size).toBeGreaterThan(name === 'part of a map' ? 3 : 8);
    expect(gameStateSchema.safeParse(JSON.parse(JSON.stringify(s))).success).toBe(true);
  });

  it('refuses no move for a reason that tells about hidden land', () => {
    const s = newGame(2, BOTH);
    const v = inland(s);
    const first = must(s, { type: 'SETUP_PLACE_SETTLEMENT', vertex: v }).state;
    expect(rejected(first, { type: 'SETUP_PLACE_SETTLEMENT', vertex: v })).toBe('WRONG_PHASE');
  });

  it('leaves a game without fog as it was, with the seed in it and no board in the updates', () => {
    const view = projectFor(newGame(2), 's0');
    expect(view.seed).toBe('test-seed-0001');
    expect('board' in splitView(view).dyn).toBe(false);
  });
});
