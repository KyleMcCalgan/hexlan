// Whole games of the Seas rules between players of the app's kind: each sees its own view and its own events only.
import { botEventsOf, botViewOf, createBot, type BotPlayer } from '../../src/bot';
import {
  applyAction,
  createGame,
  openQuestions,
  projectEventFor,
  projectFor,
  seasConfig,
  totalVp,
  type Action,
  type GameConfig,
  type GameEvent,
  type GameState,
  type SeatId,
} from '../../src/engine';
import { Rng, seedToState } from '../../src/engine/rng';
import { randomMove } from '../../src/engine/testing/bot';
import { players } from '../../src/engine/testing/kit';
import { seededRandom } from '../../tools/sim/random';

export interface Played {
  state: GameState;
  turns: number;
  actions: number;
  /** Every type of action and event that happened, counted. */
  counts: Map<string, number>;
  /** Milliseconds of each decision of the players under test. */
  times: number[];
}

export function seasStart(n: 2 | 3 | 4, seed: string, patch: Partial<GameConfig> = {}): GameState {
  return createGame({ ...seasConfig('shores', n), turnTimer: false, ...patch }, seed, players(n));
}

/** Whose move it is. */
function awaited(state: GameState): SeatId {
  const { phase, discardsOwed, activeSeat } = state.turn;
  if (phase === 'DECIDE') return openQuestions(state)[0]?.seat ?? activeSeat;
  if (phase === 'DISCARD')
    return state.seatOrder.find((id) => (discardsOwed[id] ?? 0) > 0) ?? activeSeat;
  return activeSeat;
}

/**
 * Plays one game to the end. Seats in `randoms` are the random player of the engine's tests, which may be refused;
 * anything else that is refused, or no move at all, is an error.
 */
export function playSeas(
  n: 2 | 3 | 4,
  seed: string,
  randoms: readonly SeatId[] = [],
  turnLimit = 400,
  patch: Partial<GameConfig> = {},
): Played {
  let state = seasStart(n, seed, patch);
  const rng = new Rng(seedToState(`random-${seed}`));
  const bots = new Map<SeatId, BotPlayer>(
    state.seatOrder
      .filter((id) => !randoms.includes(id))
      .map((id) => [id, createBot('relaxed', id, seededRandom(`${seed}|${id}`))]),
  );
  const counts = new Map<string, number>();
  const count = (type: string) => counts.set(type, (counts.get(type) ?? 0) + 1);
  const times: number[] = [];
  const show = (events: readonly GameEvent[]) => {
    for (const [id, bot] of bots) {
      const seen = botEventsOf(events.flatMap((e) => projectEventFor(e, id) ?? []));
      bot.notice(seen, botViewOf(projectFor(state, id)));
    }
  };
  show([{ type: 'GAME_STARTED', version: 0, seed, order: [...state.seatOrder] }]);
  let actions = 0;
  for (
    let i = 0;
    i < 40_000 && state.winner === null && state.turn.turnNumber < turnLimit;
    i += 1
  ) {
    const seat = awaited(state);
    const bot = bots.get(seat);
    let action: Action | null;
    let actor = seat;
    if (bot === undefined) {
      const move = randomMove(state, rng);
      [action, actor] = [move.action, move.seat];
      // The random player may only move its own seats.
      if (bots.has(actor)) continue;
    } else {
      const view = botViewOf(projectFor(state, seat));
      const from = performance.now();
      action = bot.decide(view);
      times.push(performance.now() - from);
    }
    const applied = applyAction(state, action, actor);
    if (!applied.ok) {
      if (bot === undefined) continue;
      throw new Error(
        `${seed}: ${seat} ${state.turn.phase} ${JSON.stringify(action)}: ${applied.error}`,
      );
    }
    actions += 1;
    state = applied.state;
    if (action !== null && bot !== undefined) count(action.type);
    for (const e of applied.events) count(e.type);
    show(applied.events);
  }
  return { state, turns: state.turn.turnNumber, actions, counts, times };
}

export const pointsOf = (state: GameState): number[] =>
  state.seatOrder.map((id) => {
    const seat = state.seats[id];
    return seat === undefined ? 0 : totalVp(state, seat);
  });
