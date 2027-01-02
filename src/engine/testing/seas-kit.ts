import { topologyOf, type Topology } from '../board/topology';
import { presetConfig, type GameConfig } from '../config';
import { createGame } from '../create';
import type { EdgeId, HexId, SeatId, VertexId } from '../ids';
import { mapFor, placeMap } from '../seas/scenarios';
import { seatOf } from '../seats';
import type { GameState } from '../types';
import { defined } from '../util';
import { edit, placeBuilding, players } from './kit';

/** Helpers for tests of the Seas rules. Positions are found on the board, never written down by hand. */
export const seasConfig = (n: 2 | 3 | 4 = 3): GameConfig => ({
  ...presetConfig('standard', n),
  seatOrderMode: 'lobby',
  victoryTarget: 14,
  seas: { scenario: 'shores', ships: 15 },
});

export const seasGame = (n: 2 | 3 | 4 = 3, seed = 'seas-rules-0001'): GameState =>
  createGame(seasConfig(n), seed, players(n));

/** Turn 5, seat s0 after its roll, nothing on the board and the pirate at the edge of the map. */
export const sailing = (n: 2 | 3 | 4 = 3, seed?: string): GameState =>
  edit(seasGame(n, seed), (d) => {
    d.turn.phase = 'MAIN';
    d.turn.diceRolled = true;
    d.turn.turnNumber = 5;
    d.turn.setupStep = null;
    d.pirateHex = null;
  });

export const topo = (s: GameState): Topology => topologyOf(s.board);

export function placeShips(state: GameState, seat: SeatId, edges: readonly EdgeId[]): GameState {
  return edit(state, (d) => {
    for (const e of edges) {
      (d.pieces.ships ??= {})[e] = seat;
      const { remaining } = seatOf(d, seat);
      remaining.ships = (remaining.ships ?? 0) - 1;
    }
  });
}

export const settle = (s: GameState, seat: SeatId, ...at: VertexId[]): GameState =>
  at.reduce((acc, v) => placeBuilding(acc, seat, v), s);

export const landSides = (s: GameState, e: EdgeId): number =>
  (topo(s).edgeHexes[e] ?? []).filter((h) => topo(s).isLand[h] === true).length;

export const touchesLand = (s: GameState, v: VertexId): boolean =>
  (topo(s).vertexHexes[v] ?? []).some((h) => topo(s).isLand[h] === true);

export const endsOf = (s: GameState, e: EdgeId): [VertexId, VertexId] =>
  defined(topo(s).edgeVertices[e]);

export const edgeBetween = (s: GameState, a: VertexId, b: VertexId): EdgeId =>
  defined((topo(s).vertexEdges[a] ?? []).find((e) => endsOf(s, e).includes(b)));

export const otherEnd = (s: GameState, e: EdgeId, v: VertexId): VertexId => {
  const [a, b] = endsOf(s, e);
  return a === v ? b : a;
};

export interface Line {
  /** `corners[i]` and `corners[i + 1]` are the ends of `edges[i]`. */
  corners: VertexId[];
  edges: EdgeId[];
}

/**
 * A simple path of `n` edges over water from a corner, deterministic. No corner but the first touches a corner in
 * `clear` or a neighbour of one, so that lines can be kept apart.
 */
export function seaLine(
  s: GameState,
  start: VertexId,
  n: number,
  clear: Iterable<VertexId> = [],
): Line | null {
  const t = topo(s);
  const banned = new Set<VertexId>();
  for (const v of clear) {
    banned.add(v);
    for (const w of t.vertexNeighbours[v] ?? []) banned.add(w);
  }
  const walk = (corners: VertexId[], edges: EdgeId[]): Line | null => {
    if (edges.length === n) return { corners, edges };
    const at = defined(corners[corners.length - 1]);
    for (const e of t.vertexEdges[at] ?? []) {
      if (!t.seaEdges.has(e)) continue;
      const next = otherEnd(s, e, at);
      if (corners.includes(next) || banned.has(next)) continue;
      const found = walk([...corners, next], [...edges, e]);
      if (found !== null) return found;
    }
    return null;
  };
  return walk([start], []);
}

/** The first coastal corner from which a sea line of `n` edges exists that meets `more`. */
export function harbourLine(
  s: GameState,
  n: number,
  clear: Iterable<VertexId> = [],
  more: (line: Line) => boolean = () => true,
): Line {
  const avoid = [...clear];
  const near = new Set(avoid.flatMap((v) => [v, ...(topo(s).vertexNeighbours[v] ?? [])]));
  for (const v of topo(s).vertices) {
    if (!touchesLand(s, v) || near.has(v)) continue;
    const line = seaLine(s, v, n, avoid);
    if (line !== null && more(line)) return line;
  }
  throw new Error(`no sea line of ${n} edges`);
}

/**
 * The six sides of a hex of sea as a ring: `edges[i]` joins `corners[i]` and `corners[(i + 1) % 6]`. `corners[0]`
 * touches land, so a settlement can stand there.
 */
export function seaRing(s: GameState, pick: (ring: Line & { hex: HexId }) => boolean = () => true) {
  const t = topo(s);
  for (const hex of [...(s.board.sea ?? [])].sort()) {
    const corners = defined(t.hexVertices[hex]);
    const edges = defined(t.hexEdges[hex]);
    for (let turn = 0; turn < 6; turn += 1) {
      const rotate = <T>(list: T[]): T[] => [...list.slice(turn), ...list.slice(0, turn)];
      const ring = { hex, corners: rotate(corners), edges: rotate(edges) };
      if (touchesLand(s, defined(ring.corners[0])) && pick(ring)) return ring;
    }
  }
  throw new Error('no ring of sea');
}

/** The letters of the small and main islands of the map, and their hexes. */
export function islands(n: number): Record<string, HexId[]> {
  const { land } = placeMap(mapFor('shores', n));
  const out: Record<string, HexId[]> = {};
  for (const [h, letter] of Object.entries(land)) (out[letter] ??= []).push(h);
  return out;
}
