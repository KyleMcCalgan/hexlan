import { produce } from 'immer';
import { applyAction } from '../apply';
import { topology } from '../board/topology';
import { DEFAULT_SUPPLIES, applyConfigPatch, presetConfig, type GameConfigPatch } from '../config';
import { createGame } from '../create';
import { RESOURCES, SEAT_IDS, type EdgeId, type Hand, type SeatId, type VertexId } from '../ids';
import { getLegalActions } from '../legal';
import type { Action, GameEvent } from '../schemas';
import { seatOf } from '../seats';
import type { GameState, SeatSetup } from '../types';

/** Helpers for engine tests. States are plain JSON, so scenarios are built by editing them. */
export function players(n: number): SeatSetup[] {
  return SEAT_IDS.slice(0, n).map((id, i) => ({
    id,
    name: `P${i}`,
    colour: (['c1', 'c2', 'c3', 'c4'] as const)[i] ?? 'c1',
  }));
}

export function newGame(n = 3, patch: GameConfigPatch = {}, seed = 'test-seed-0001'): GameState {
  const base = presetConfig('standard', n as 2 | 3 | 4);
  const merged = applyConfigPatch({ ...base, seatOrderMode: 'lobby' }, patch);
  if (!merged.ok) throw new Error(`bad test config: ${JSON.stringify(merged.issues)}`);
  return createGame({ ...merged.config, seatOrderMode: 'lobby' }, seed, players(n));
}

export function must(
  state: GameState,
  action: Action,
  actor?: SeatId,
): { state: GameState; events: GameEvent[] } {
  const who = actor ?? state.turn.activeSeat;
  const r = applyAction(state, action, who);
  if (!r.ok) throw new Error(`${action.type} by ${who} rejected: ${r.error}`);
  return { state: r.state, events: r.events };
}

export function rejected(state: GameState, action: Action, actor?: SeatId): string {
  const r = applyAction(state, action, actor ?? state.turn.activeSeat);
  if (r.ok) throw new Error(`${action.type} was accepted`);
  return r.error;
}

/** Plays the opening with the first legal vertex and road each time (spread by `skip`). */
export function runSetup(initial: GameState): GameState {
  let state = initial;
  let guard = 0;
  while (state.turn.phase === 'SETUP' && guard < 40) {
    guard += 1;
    const seat = state.turn.activeSeat;
    const legal = getLegalActions(state, seat);
    const pick = guard * 7;
    if (legal.settlementVertices.length > 0) {
      const v = legal.settlementVertices[pick % legal.settlementVertices.length] as VertexId;
      state = must(state, { type: 'SETUP_PLACE_SETTLEMENT', vertex: v }).state;
    } else {
      const e = legal.roadEdges[0] as EdgeId;
      state = must(state, { type: 'SETUP_PLACE_ROAD', edge: e }).state;
    }
  }
  return state;
}

/** A game past setup with empty hands, so tests control exactly what each seat holds. */
export function playing(n = 3, patch: GameConfigPatch = {}, seed?: string): GameState {
  const s = runSetup(newGame(n, patch, seed));
  return produce(s, (d) => {
    for (const id of d.seatOrder) {
      for (const r of RESOURCES) {
        d.bank[r] += seatOf(d, id).hand[r];
        seatOf(d, id).hand[r] = 0;
      }
    }
  });
}

/** Sets a seat's hand, adjusting the bank so the total stays 19 of each. */
export function giveHand(state: GameState, seat: SeatId, hand: Partial<Hand>): GameState {
  return produce(state, (d) => {
    const s = seatOf(d, seat);
    for (const r of RESOURCES) {
      const want = hand[r] ?? 0;
      d.bank[r] += s.hand[r] - want;
      s.hand[r] = want;
    }
  });
}

export function edit(state: GameState, fn: (d: GameState) => void): GameState {
  return produce(state, (d) => {
    fn(d);
  });
}

export function placeBuilding(
  state: GameState,
  seat: SeatId,
  vertex: VertexId,
  kind: 'settlement' | 'city' = 'settlement',
): GameState {
  return edit(state, (d) => {
    d.pieces.buildings[vertex] = { seat, kind };
    const s = seatOf(d, seat);
    if (kind === 'settlement') s.remaining.settlements -= 1;
    else s.remaining.cities -= 1;
  });
}

export function placeRoads(state: GameState, seat: SeatId, edges: EdgeId[]): GameState {
  return edit(state, (d) => {
    for (const e of edges) {
      d.pieces.roads[e] = seat;
      seatOf(d, seat).remaining.roads -= 1;
    }
  });
}

/** `n` connected distinct edges forming a simple path from `start` (greedy, deterministic). */
export function pathEdges(
  start: VertexId,
  n: number,
  avoid: ReadonlySet<EdgeId> = new Set(),
): EdgeId[] {
  const t = topology();
  const walk = (at: VertexId, used: EdgeId[], seen: Set<VertexId>): EdgeId[] | null => {
    if (used.length === n) return used;
    for (const e of t.vertexEdges[at] ?? []) {
      if (used.includes(e) || avoid.has(e)) continue;
      const [a, b] = t.edgeVertices[e] ?? ['', ''];
      const next = a === at ? b : a;
      if (seen.has(next)) continue;
      const r = walk(next, [...used, e], new Set([...seen, next]));
      if (r !== null) return r;
    }
    return null;
  };
  const found = walk(start, [], new Set([start]));
  if (found === null) throw new Error('no path');
  return found;
}

/** A state whose next ROLL_DICE totals `total` (the generator is nudged until it does). */
export function rollingTo(state: GameState, total: number): GameState {
  for (let i = 0; i < 20_000; i += 1) {
    const candidate = edit(state, (d) => {
      d.rng.s = [
        (d.rng.s[0] + Math.imul(i + 1, 0x9e3779b9)) >>> 0,
        (d.rng.s[1] + Math.imul(i + 1, 0x85ebca6b)) >>> 0,
        d.rng.s[2],
        d.rng.s[3],
      ];
    });
    const r = applyAction(candidate, { type: 'ROLL_DICE' }, candidate.turn.activeSeat);
    if (r.ok && r.events.some((e) => e.type === 'DICE_ROLLED' && e.total === total))
      return candidate;
  }
  throw new Error(`no rng state rolls ${total}`);
}

export function mainPhase(state: GameState): GameState {
  return edit(state, (d) => {
    d.turn.phase = 'MAIN';
    d.turn.diceRolled = true;
  });
}

export const PIECE_LIMITS = DEFAULT_SUPPLIES;

/** A game with no pieces placed, ready for the first roll (for hand-built scenarios). */
export function bare(n = 3, patch: GameConfigPatch = {}, seed?: string): GameState {
  return edit(newGame(n, patch, seed), (d) => {
    d.turn.phase = 'PRE_ROLL';
    d.turn.turnNumber = 1;
    d.turn.setupStep = null;
  });
}

/** The first hex (in id order) carrying this number token. */
export function hexWithToken(state: GameState, token: number): string {
  const h = topology().hexes.find((x) => state.board.hexes[x]?.token === token);
  if (h === undefined) throw new Error(`no hex with token ${token}`);
  return h;
}

/** `k` vertices that are pairwise not adjacent (the distance rule), deterministic. */
export function spread(k: number, skip: ReadonlySet<VertexId> = new Set()): VertexId[] {
  const t = topology();
  const out: VertexId[] = [];
  for (const v of t.vertices) {
    if (skip.has(v)) continue;
    if (out.some((o) => o === v || (t.vertexNeighbours[o] ?? []).includes(v))) continue;
    out.push(v);
    if (out.length === k) return out;
  }
  throw new Error('not enough spread vertices');
}

/** A vertex in the middle of the island (three edges, three hexes). */
export const CENTRE: VertexId = 'v0,0N';
