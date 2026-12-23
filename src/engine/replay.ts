import { z } from 'zod';
import { applyAction } from './apply';
import { boardSchema } from './board/generate';
import { gameConfigSchema, presetConfig, type GameConfig } from './config';
import { createGame } from './create';
import { seatIdSchema, secretIdSchema, seedSchema, colourIdSchema, type SeatId } from './ids';
import { projectFor } from './project';
import type { RejectReason } from './reject';
import {
  actionSchema,
  eventSchema,
  gameDynSchema,
  gameViewSchema,
  mergeView,
  splitView,
  type Action,
  type GameEvent,
  type GameView,
} from './schemas';
import { totalVp } from './scoring';
import { seatOf } from './seats';
import type { GameState, SeatSetup } from './types';

export interface LoggedAction {
  actor: SeatId;
  action: unknown;
}

export type ReplayResult =
  { ok: true; state: GameState } | { ok: false; index: number; error: RejectReason };

/** Rebuilds a game from its seed and action log (invariant I-10). */
export function replay(
  config: GameConfig,
  seed: string,
  players: SeatSetup[],
  log: readonly LoggedAction[],
): ReplayResult {
  let state = createGame(config, seed, players);
  for (const [index, entry] of log.entries()) {
    const r = applyAction(state, entry.action, entry.actor);
    if (!r.ok) return { ok: false, index, error: r.error };
    state = r.state;
  }
  return { ok: true, state };
}

// --- the moves of a game (D-096) ----------------------------------------------------------------

/** More moves than any game has; only a guard against a list that never ends. */
export const MAX_MOVES = 20_000;

/** One accepted action, and who did it. */
export const moveSchema = z.tuple([seatIdSchema, actionSchema]);
export type Move = [SeatId, Action];

const setupSchema = z.array(
  z.strictObject({ id: seatIdSchema, name: z.string().max(80), colour: colourIdSchema }),
);

/** What a game starts from. With the moves it gives the whole game again, by the same rules only. */
export const replaySetupSchema = z.strictObject({
  config: gameConfigSchema,
  seed: seedSchema,
  /** In the order they were handed to `createGame`: the seat order is shuffled from it. */
  players: setupSchema.min(2).max(4),
});
export type ReplaySetup = z.infer<typeof replaySetupSchema>;

export const movesSchema = z.array(moveSchema).max(MAX_MOVES);

/** The short form of a finished game: how it is noted while playing and sent to the other phones. */
export const replayLogSchema = z.strictObject({
  rulesVersion: z.number().int().positive(),
  setup: replaySetupSchema,
  moves: movesSchema,
});
export type ReplayLog = z.infer<typeof replayLogSchema>;

// --- a finished game that can be watched ----------------------------------------------------------

/** Goes up when `GameReplay` changes. It is stored, so a new version has to read the older ones too. */
export const REPLAY_SCHEMA_VERSION = 1;

const hand = gameDynSchema.shape.bankCounts;
const count = z.number().int().min(0).max(100_000);

/** What one player holds, open. */
const openSeatSchema = z.strictObject({
  hand,
  /** In the order they were bought. */
  cards: z.array(
    z.strictObject({
      type: z.enum(['knight', 'victory_point', 'road_building', 'year_of_plenty', 'monopoly']),
      played: z.boolean(),
    }),
  ),
  /** Hidden ones too. */
  points: count,
});
export type OpenSeat = z.infer<typeof openSeatSchema>;

/** The whole table after a move, with everybody's cards face up. */
const tableSchema = z.strictObject({
  dyn: gameDynSchema,
  open: z.partialRecord(seatIdSchema, openSeatSchema),
});
export type ReplayTable = z.infer<typeof tableSchema>;

/** One place on the table that changed: where, and what is there now. Without a value it is gone. */
const changeSchema = z.union([
  z.tuple([z.array(z.string().max(40)).min(1).max(8), z.json()]),
  z.tuple([z.array(z.string().max(40)).min(1).max(8)]),
]);
export type Change = z.infer<typeof changeSchema>;

/**
 * A finished game as it is kept (D-096): the moves, and what every one of them changed on the table. The moves alone
 * would need the rules they were played with; the changes can be shown by any later version of the app, which never
 * asks the rules when it shows a replay. `config` is loose for the same reason: later rules have other options.
 */
export const gameReplaySchema = z
  .strictObject({
    schema: z.literal(REPLAY_SCHEMA_VERSION),
    rulesVersion: z.number().int().positive(),
    gameId: secretIdSchema,
    config: z.record(z.string().max(40), z.unknown()),
    seed: z.string().max(64),
    players: setupSchema.min(2).max(4),
    seatOrder: gameViewSchema.shape.seatOrder,
    board: boardSchema,
    start: tableSchema,
    moves: movesSchema.min(1),
    steps: z
      .array(
        z.strictObject({ events: z.array(eventSchema).max(40), changes: z.array(changeSchema) }),
      )
      .max(MAX_MOVES),
  })
  .refine((r) => r.moves.length === r.steps.length, { error: 'one step per move' });
export type GameReplay = z.infer<typeof gameReplaySchema>;

function tableOf(state: GameState): ReplayTable {
  const open: ReplayTable['open'] = {};
  for (const id of state.seatOrder) {
    const seat = seatOf(state, id);
    open[id] = {
      hand: { ...seat.hand },
      cards: seat.devCards.map(({ type, played }) => ({ type, played })),
      points: totalVp(state, seat),
    };
  }
  return { dyn: splitView(projectFor(state, 'public')).dyn, open };
}

type Node = Record<string, unknown>;
const isNode = (v: unknown): v is Node => typeof v === 'object' && v !== null && !Array.isArray(v);
const same = (a: unknown, b: unknown): boolean =>
  a === b || (typeof a === 'object' && JSON.stringify(a) === JSON.stringify(b));

function compare(before: Node, after: Node, path: string[], out: Change[]): void {
  for (const [key, now] of Object.entries(after)) {
    const old = before[key];
    if (isNode(now) && isNode(old)) compare(old, now, [...path, key], out);
    else if (now !== undefined && !same(old, now))
      out.push([[...path, key], now as z.infer<ReturnType<typeof z.json>>]);
  }
  for (const key of Object.keys(before))
    if (before[key] !== undefined && after[key] === undefined) out.push([[...path, key]]);
}

/** A copy with one change made; everything beside it is shared with the table before. */
function changed(node: Node, path: readonly string[], change: Change): Node {
  const [key, ...rest] = path;
  if (key === undefined) return node;
  if (rest.length > 0) {
    const inner = node[key];
    return { ...node, [key]: changed(isNode(inner) ? inner : {}, rest, change) };
  }
  if (change.length === 2) return { ...node, [key]: change[1] };
  return Object.fromEntries(Object.entries(node).filter(([k]) => k !== key));
}

/** Plays the moves again and notes what each one changed. Null when they are not a whole game, won by somebody. */
export function buildReplay(gameId: string, log: ReplayLog): GameReplay | null {
  const { config, seed, players } = log.setup;
  let state = createGame(config, seed, players);
  const first = tableOf(state);
  const steps: GameReplay['steps'] = [];
  let before = first;
  for (const [actor, action] of log.moves) {
    const r = applyAction(state, action, actor);
    if (!r.ok) return null;
    state = r.state;
    const after = tableOf(state);
    const changes: Change[] = [];
    compare(before, after, [], changes);
    steps.push({ events: r.events, changes });
    before = after;
  }
  if (state.winner === null) return null;
  return {
    schema: REPLAY_SCHEMA_VERSION,
    rulesVersion: log.rulesVersion,
    gameId,
    config: { ...config },
    seed,
    players,
    seatOrder: [...state.seatOrder],
    board: state.board,
    start: first,
    moves: log.moves,
    steps,
  };
}

/** The table before the first move and after every move: one more than there are moves. */
export function replayTables(game: GameReplay): ReplayTable[] {
  const tables = [game.start];
  let table: Node = game.start;
  for (const { changes } of game.steps) {
    for (const change of changes) table = changed(table, change[0], change);
    tables.push(table as unknown as ReplayTable);
  }
  return tables;
}

/** A table as the view the board and the log are drawn from. With a seat it is that player's own view. */
export function replayView(game: GameReplay, table: ReplayTable, seat?: SeatId): GameView {
  const players = game.seatOrder.length as GameConfig['playerCount'];
  const view = mergeView(
    {
      schema: 1,
      rulesVersion: game.rulesVersion,
      forSeat: seat ?? 'public',
      // Options that came after this game get the value they have in ordinary rules.
      config: { ...presetConfig('standard', players), ...game.config },
      seed: game.seed,
      board: game.board,
      seatOrder: game.seatOrder,
    },
    table.dyn,
  );
  const mine: OpenSeat | undefined = seat === undefined ? undefined : table.open[seat];
  if (mine === undefined) return view;
  return {
    ...view,
    me: {
      hand: mine.hand,
      devCards: mine.cards.map((c) => ({ ...c, playable: false, boughtThisTurn: false })),
      totalVp: mine.points,
    },
  };
}

/** The positions in `replayTables` where a turn begins; each placing of the opening counts as one. */
export function turnStarts(tables: readonly ReplayTable[]): number[] {
  const name = ({ dyn: { turn } }: ReplayTable) =>
    `${turn.turnNumber} ${turn.activeSeat} ${turn.setupStep?.round ?? ''}`;
  return tables.flatMap((table, i) => {
    const before = tables[i - 1];
    return before === undefined || name(before) !== name(table) ? [i] : [];
  });
}

export function eventsOf(game: GameReplay, position: number): readonly GameEvent[] {
  return game.steps[position - 1]?.events ?? [];
}
