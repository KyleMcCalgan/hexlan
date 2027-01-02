import { describe, expect, it } from 'vitest';
import { applyAction } from '../apply';
import { createGame } from '../create';
import type { HexId, Terrain } from '../ids';
import { CONFIG_RANGES } from '../config/game-config';
import { legalSettlementVertices } from '../placement';
import { publicVp } from '../scoring';
import { seatOf } from '../seats';
import type { GameState } from '../types';
import { defined } from '../util';
import { edit, giveHand, must, players, rejected } from '../testing/kit';
import {
  edgeBetween,
  islands,
  placeShips,
  sailing,
  seaLine,
  seasConfig,
  seasGame,
  settle,
  topo,
  touchesLand,
} from '../testing/seas-kit';
import { regionOf } from './board';
import { SCENARIOS } from './scenarios';

/** Scenario 1 against the published component tables and rules (rulebook 2025, scenario 1). */
type Count = Partial<Record<Terrain, number>>;
const PUBLISHED = {
  3: {
    // The printed table says 13 hexes of sea; its own picture shows two more.
    sea: 15,
    land: { gold: 2, hills: 4, forest: 3, pasture: 5, fields: 4, mountains: 4 } as Count,
    numbers: { 2: 1, 3: 2, 4: 3, 5: 3, 6: 2, 8: 3, 9: 2, 10: 3, 11: 2, 12: 1 },
    main: {
      size: 14,
      land: { hills: 2, forest: 3, pasture: 4, fields: 3, mountains: 2 } as Count,
      numbers: [2, 3, 4, 5, 5, 6, 6, 8, 8, 9, 10, 10, 11, 11],
    },
    small: {
      sizes: [2, 2, 4],
      land: { gold: 2, hills: 2, pasture: 1, fields: 1, mountains: 2 } as Count,
      numbers: [3, 4, 4, 5, 8, 9, 10, 12],
    },
    ports: { specific: 5, generic: 3 },
  },
  4: {
    sea: 16, // printed: 14
    land: {
      gold: 2,
      hills: 5,
      forest: 5,
      pasture: 5,
      fields: 5,
      mountains: 5,
      desert: 1,
    } as Count,
    numbers: { 2: 2, 3: 3, 4: 3, 5: 3, 6: 3, 8: 3, 9: 3, 10: 3, 11: 3, 12: 1 },
    main: {
      size: 19,
      land: { hills: 3, forest: 4, pasture: 4, fields: 4, mountains: 3, desert: 1 } as Count,
      numbers: [2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12],
    },
    small: {
      sizes: [2, 2, 5],
      land: { gold: 2, hills: 2, forest: 1, pasture: 1, fields: 1, mountains: 2 } as Count,
      numbers: [2, 3, 4, 5, 6, 8, 9, 10, 11],
    },
    ports: { specific: 5, generic: 4 },
  },
} as const;

const terrainOf = (s: GameState, hexes: readonly HexId[]): Count => {
  const out: Count = {};
  for (const h of hexes) {
    const t = defined(s.board.hexes[h]).terrain;
    out[t] = (out[t] ?? 0) + 1;
  }
  return out;
};
const numbersOf = (s: GameState, hexes: readonly HexId[]): number[] =>
  hexes.flatMap((h) => s.board.hexes[h]?.token ?? []).sort((a, b) => a - b);

const mainAndSmall = (n: number) => {
  const all = islands(n);
  const main = defined(all.M);
  const small = Object.entries(all).filter(([letter]) => letter !== 'M');
  return { main, small: small.map(([, h]) => h), all };
};

/** Whether the hexes hang together. */
const connected = (s: GameState, hexes: readonly HexId[]): boolean => {
  const seen = new Set([defined(hexes[0])]);
  for (const h of seen)
    for (const n of topo(s).hexNeighbours[h] ?? []) if (hexes.includes(n)) seen.add(n);
  return seen.size === hexes.length;
};

describe.each([3, 4] as const)('the map for %i players has what the rulebook lists', (n) => {
  const pub = PUBLISHED[n];
  const state = seasGame(n);
  const { main, small, all } = mainAndSmall(n);
  const everywhere = [...main, ...small.flat()];

  it('has the published number of land hexes of each kind, and of sea hexes', () => {
    expect(terrainOf(state, Object.keys(state.board.hexes))).toEqual(pub.land);
    expect(state.board.sea).toHaveLength(pub.sea);
    expect(everywhere.sort()).toEqual(Object.keys(state.board.hexes).sort());
    expect(state.board.sea?.some((h) => h in state.board.hexes)).toBe(false);
  });

  it('has the published number discs, on every land hex but the desert', () => {
    const counts: Record<number, number> = {};
    for (const t of numbersOf(state, everywhere)) counts[t] = (counts[t] ?? 0) + 1;
    expect(counts).toEqual(pub.numbers);
    for (const h of everywhere) {
      const cell = defined(state.board.hexes[h]);
      expect(cell.token === null).toBe(cell.terrain === 'desert');
    }
  });

  it('keeps the terrain and numbers of the main island and of the small islands apart', () => {
    for (let i = 0; i < 20; i += 1) {
      const s = seasGame(n, `pools-${i}`);
      expect(terrainOf(s, main)).toEqual(pub.main.land);
      expect(numbersOf(s, main)).toEqual(pub.main.numbers);
      expect(terrainOf(s, small.flat())).toEqual(pub.small.land);
      expect(numbersOf(s, small.flat())).toEqual(pub.small.numbers);
    }
  });

  it('has one main island and three small islands of the sizes in the picture, none touching', () => {
    expect(main).toHaveLength(pub.main.size);
    expect(small.map((h) => h.length).sort()).toEqual(pub.small.sizes);
    for (const hexes of Object.values(all)) expect(connected(state, hexes)).toBe(true);
    for (const v of topo(state).vertices) {
      const letters = new Set(
        (topo(state).vertexHexes[v] ?? []).flatMap((h) =>
          Object.keys(all).filter((k) => all[k]?.includes(h)),
        ),
      );
      expect(letters.size).toBeLessThanOrEqual(1);
    }
  });

  it('has five 2:1 harbours and the published number of 3:1 harbours, on the main island, never sharing a corner', () => {
    const { harbours } = state.board;
    expect(
      harbours
        .filter((h) => h.kind !== 'generic')
        .map((h) => h.kind)
        .sort(),
    ).toEqual(['brick', 'grain', 'lumber', 'ore', 'wool']);
    expect(harbours.filter((h) => h.kind === 'generic')).toHaveLength(pub.ports.generic);
    const corners = harbours.flatMap((h) => defined(topo(state).edgeVertices[h.edge]));
    expect(new Set(corners).size).toBe(corners.length);
    for (const h of harbours) {
      const beside = (topo(state).edgeHexes[h.edge] ?? []).filter((x) => topo(state).isLand[x]);
      expect(beside).toHaveLength(1);
      expect(main).toContain(beside[0]);
    }
  });

  it('never puts two red numbers (6 or 8) on adjacent hexes, over 200 boards', () => {
    for (let i = 0; i < 200; i += 1) {
      const s = createGame(seasConfig(n), `reds-${n}-${i}`, players(n));
      const red = (h: HexId) => [6, 8].includes(s.board.hexes[h]?.token ?? 0);
      for (const h of topo(s).landHexes.filter(red))
        expect((topo(s).hexNeighbours[h] ?? []).filter(red)).toEqual([]);
    }
  });

  it(
    n === 3
      ? 'starts the robber on the 12'
      : 'starts the robber on the desert, which is on the main island',
    () => {
      for (let i = 0; i < 30; i += 1) {
        const s = seasGame(n, `robber-${i}`);
        const cell = defined(s.board.hexes[s.robberHex ?? '']);
        if (n === 3) expect(cell.token).toBe(12);
        else {
          expect(cell.terrain).toBe('desert');
          expect(main).toContain(s.robberHex);
        }
      }
    },
  );

  it('starts the pirate on the marked sea hex: at the end of the middle row, beside the largest small island', () => {
    const pirate = defined(state.pirateHex ?? undefined);
    expect(state.board.sea).toContain(pirate);
    const { q, r } = defined(topo(state).hexCoord[pirate]);
    const row = topo(state).hexes.filter((h) => topo(state).hexCoord[h]?.r === r);
    const qs = row.map((h) => defined(topo(state).hexCoord[h]).q);
    expect(r).toBe(0);
    expect([Math.min(...qs), Math.max(...qs)]).toContain(q);
    const beside = (topo(state).hexNeighbours[pirate] ?? []).filter((h) => topo(state).isLand[h]);
    const largest = defined(small.find((h) => h.length === Math.max(...pub.small.sizes)));
    expect(beside.length).toBeGreaterThan(0);
    for (const h of beside) expect(largest).toContain(h);
  });

  it('allows opening settlements everywhere on the main island and nowhere else', () => {
    const allowed = new Set(legalSettlementVertices(state, 's0', true));
    for (const v of topo(state).vertices) {
      const onMain = (topo(state).vertexHexes[v] ?? []).some((h) => main.includes(h));
      expect(allowed.has(v)).toBe(onMain);
    }
    const outside = defined(
      topo(state).vertices.find((v) => touchesLand(state, v) && !allowed.has(v)),
    );
    expect(rejected(state, { type: 'SETUP_PLACE_SETTLEMENT', vertex: outside })).toBe(
      'INVALID_LOCATION',
    );
  });
});

describe('the goal and the pieces of scenario 1', () => {
  it('is won with 14 points', () => {
    expect(SCENARIOS.shores.victoryTarget).toBe(14);
  });

  it('gives every player 15 ships', () => {
    expect(CONFIG_RANGES.ships.default).toBe(15);
    for (const n of [2, 3, 4] as const) {
      const s = seasGame(n);
      for (const id of s.seatOrder) expect(seatOf(s, id).remaining.ships).toBe(15);
    }
  });

  it('plays two players on the map for three', () => {
    const two = seasGame(2, 'same');
    const three = seasGame(3, 'same');
    expect(Object.keys(two.board.hexes).sort()).toEqual(Object.keys(three.board.hexes).sort());
    expect(two.board.sea).toEqual(three.board.sea);
    expect(two.pirateHex).toBe(three.pirateHex);
    expect(two.board.harbours.map((h) => h.edge)).toEqual(three.board.harbours.map((h) => h.edge));
  });
});

describe('the bonus for a small island', () => {
  /** A settlement spot on the island, with a ship already leading to it. */
  function landing(s: GameState, letter: string, seat: 's0' | 's1', skip = 0) {
    const spots = topo(s).vertices.filter((v) => regionOf(s.config, s.board, v) === letter);
    const taken = Object.keys(s.pieces.buildings);
    const free = spots.filter(
      (v) =>
        !taken.some((b) => b === v || topo(s).vertexNeighbours[v]?.includes(b) === true) &&
        seaLine(s, v, 1) !== null,
    );
    const vertex = defined(free[skip]);
    const edge = defined(
      (topo(s).vertexEdges[vertex] ?? []).find(
        (e) => topo(s).seaEdges.has(e) && s.pieces.ships?.[e] === undefined,
      ),
    );
    let next = placeShips(s, seat, [edge]);
    next = giveHand(next, seat, { brick: 1, lumber: 1, wool: 1, grain: 1 });
    next = edit(next, (d) => {
      d.turn.activeSeat = seat;
    });
    return { state: next, vertex };
  }
  const build = (s: GameState, vertex: string) => must(s, { type: 'BUILD_SETTLEMENT', vertex });
  const points = (s: GameState, seat: 's0' | 's1') => publicVp(s, seatOf(s, seat));
  const smallLetters = Object.keys(islands(3))
    .filter((l) => l !== 'M')
    .sort();

  it('gives 1 point for the settlement and 2 for being the first on that island', () => {
    const a = landing(sailing(), defined(smallLetters[0]), 's0');
    const r = build(a.state, a.vertex);
    expect(points(r.state, 's0')).toBe(3);
    expect(r.events).toContainEqual(expect.objectContaining({ type: 'BONUS_POINTS', points: 2 }));
  });

  it('gives the bonus only once per player for the same island', () => {
    const letter = defined(smallLetters.find((l) => (islands(3)[l]?.length ?? 0) === 4));
    const a = landing(sailing(), letter, 's0');
    const b = landing(build(a.state, a.vertex).state, letter, 's0');
    const r = build(b.state, b.vertex);
    expect(points(r.state, 's0')).toBe(4);
    expect(r.events.map((e) => e.type)).not.toContain('BONUS_POINTS');
  });

  it('gives it again on another small island, for each of the three', () => {
    let s = sailing();
    for (const letter of smallLetters) {
      const a = landing(s, letter, 's0');
      s = build(a.state, a.vertex).state;
    }
    expect(points(s, 's0')).toBe(9);
  });

  it('gives it to a player although a rival was on that island first', () => {
    const letter = defined(smallLetters.find((l) => (islands(3)[l]?.length ?? 0) === 4));
    const a = landing(sailing(), letter, 's1');
    const b = landing(build(a.state, a.vertex).state, letter, 's0');
    const r = build(b.state, b.vertex);
    expect(points(r.state, 's0')).toBe(3);
    expect(points(r.state, 's1')).toBe(3);
  });

  it('keeps the bonus when the settlement becomes a city', () => {
    const a = landing(sailing(), defined(smallLetters[0]), 's0');
    let s = build(a.state, a.vertex).state;
    s = giveHand(s, 's0', { grain: 2, ore: 3 });
    const r = must(s, { type: 'BUILD_CITY', vertex: a.vertex });
    expect(points(r.state, 's0')).toBe(4);
    expect(r.events.map((e) => e.type)).not.toContain('BONUS_POINTS');
  });

  it('gives no bonus for a further settlement on the main island, nor for a ship arriving at an island', () => {
    const a = landing(sailing(), defined(smallLetters[0]), 's0');
    expect(points(a.state, 's0')).toBe(0);
    const b = landing(sailing(), 'M', 's0');
    expect(points(build(b.state, b.vertex).state, 's0')).toBe(1);
  });

  it('wins the game at once when the bonus brings the player to 14, and not at 13', () => {
    for (const [before, won] of [
      [11, true],
      [10, false],
    ] as const) {
      const a = landing(sailing(), defined(smallLetters[0]), 's0');
      const s = edit(a.state, (d) => {
        seatOf(d, 's0').bonusVp = { islands: before };
      });
      const r = applyAction(s, { type: 'BUILD_SETTLEMENT', vertex: a.vertex }, 's0');
      expect(r.ok && r.state.winner).toBe(won ? 's0' : null);
    }
  });

  it('can be reached by ship alone, and only where a ship or road of the player ends', () => {
    const a = landing(sailing(), defined(smallLetters[0]), 's0');
    expect(legalSettlementVertices(a.state, 's0', false)).toContain(a.vertex);
    const without = giveHand(sailing(), 's0', { brick: 1, lumber: 1, wool: 1, grain: 1 });
    expect(rejected(without, { type: 'BUILD_SETTLEMENT', vertex: a.vertex })).toBe('NOT_CONNECTED');
  });

  it('refuses a settlement one step from another across open water (distance rule)', () => {
    let found = 0;
    for (const n of [3, 4] as const) {
      const s = sailing(n);
      for (const e of topo(s).edges) {
        const [a, b] = defined(topo(s).edgeVertices[e]);
        const strait = !topo(s).landEdges.has(e) && touchesLand(s, a) && touchesLand(s, b);
        if (!strait) continue;
        found += 1;
        let t = placeShips(settle(s, 's1', a), 's0', [edgeBetween(s, a, b)]);
        t = giveHand(t, 's0', { brick: 1, lumber: 1, wool: 1, grain: 1 });
        expect(rejected(t, { type: 'BUILD_SETTLEMENT', vertex: b })).toBe('DISTANCE_RULE');
      }
    }
    expect(found).toBeGreaterThan(0);
  });
});
