import {
  RULES_VERSION,
  applyAction,
  buildReplay,
  createGame,
  finishStats,
  makeRecord,
  presetConfig,
  recordStats,
  startStats,
  type GameConfig,
  type GameRecord,
  type GameReplay,
  type GameState,
  type Move,
  type ReplayLog,
  type SeatId,
  type SeatSetup,
} from '../../src/engine';
import { Rng, seedToState } from '../../src/engine/rng';
import { randomMove } from '../../src/engine/testing/bot';
import { hashState } from '../../src/engine';
import type { StoredReplay, StoredReplayData } from '../../src/persistence';
import { describeReplay } from '../../src/session';
import { gameId } from './record-kit';

export const NAMES = ['Ana', 'Ben', 'Cat', 'Dan'];
/** Own colours, far enough apart (D-090). */
export const PAINTS = ['#2f62d8', '#e8a020', '#20a060', '#f1ede0'];

export interface PlayedGame {
  log: ReplayLog;
  replay: GameReplay;
  record: GameRecord;
  /** The authoritative state before the first move and after each. */
  states: GameState[];
}

export interface PlayOptions {
  /** Names the game: another number is another game, a day later. */
  n?: number;
  players?: 2 | 3 | 4;
  /** Few points make a short game: 4 takes about 150 to 600 moves. */
  target?: number;
  config?: GameConfig;
  names?: string[];
  playerIds?: string[];
}

/** Random players play a whole game by the real rules, without any help, until somebody has won. */
export function playedGame(options: PlayOptions = {}): PlayedGame {
  const { n = 1, players = 2, target = 4, names = NAMES, playerIds = [] } = options;
  const base = options.config ?? presetConfig('standard', players);
  const config: GameConfig = { ...base, victoryTarget: target };
  const count = config.playerCount;
  const setups = names.slice(0, count).map((name, i): SeatSetup => ({
    id: `s${i}` as SeatId,
    name,
    colour: (['c1', 'c2', 'c3', 'c4'] as const)[i] ?? 'c1',
  }));
  const seed = `replay-seed-${n}-${count}`;
  const rng = new Rng(seedToState(`${seed}-moves`));
  let state = createGame(config, seed, setups);
  let stats = startStats(state);
  const states = [state];
  const moves: Move[] = [];
  for (let tries = 0; state.winner === null; tries += 1) {
    if (tries > 200_000) throw new Error('nobody wins');
    const move = randomMove(state, rng);
    const r = applyAction(state, move.action, move.seat);
    if (!r.ok) continue;
    state = r.state;
    stats = recordStats(stats, state, r.events);
    states.push(state);
    moves.push([move.seat, move.action]);
  }
  const log: ReplayLog = {
    rulesVersion: RULES_VERSION,
    setup: { config, seed, players: setups },
    moves,
  };
  const id = gameId(n);
  const replay = buildReplay(id, log);
  if (replay === null) throw new Error('no replay');
  const of = <T>(list: readonly T[]) =>
    Object.fromEntries(list.slice(0, count).map((value, i) => [`s${i}`, value]));
  const record = makeRecord({
    gameId: id,
    finishedAt: Date.UTC(2026, 10, 1, 19, 30) + n * 86_400_000,
    durationMs: 47 * 60_000,
    state,
    stats: finishStats(stats, state),
    playerIds: of(playerIds),
    paints: of(PAINTS),
  });
  return { log, replay, record, states };
}

/** What the storage holds for a game, as plain text, for tests that put it there themselves. */
export function storedGame(
  game: PlayedGame,
  over: Partial<StoredReplay> = {},
): { head: StoredReplay; data: StoredReplayData } {
  const text = JSON.stringify(game.replay);
  return {
    head: { ...describeReplay(game.replay, game.record), ...over },
    data: { gameId: game.record.gameId, hash: hashState(text), format: 'text', data: text },
  };
}
