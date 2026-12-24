import { botEventsOf, botViewOf, type BotEvent, type BotView } from '../../src/bot';
import { createSimpleBot } from '../../src/bot/simple';
import {
  applyAction,
  createGame,
  projectEventFor,
  projectFor,
  type GameEvent,
  type GameState,
  type SeatId,
} from '../../src/engine';
import { computerGameConfig } from '../../src/session/computer';
import { seededRandom } from '../../tools/sim/random';

/** One step a seat was told of: the full events and the state after them. */
export interface Step {
  events: GameEvent[];
  state: GameState;
}

/** A moment of a played game at which the game waits for `seat`. */
export interface Moment {
  seed: string;
  seat: SeatId;
  state: GameState;
  past: Step[];
}

/** What the seat was shown of one step. */
export function shown(step: Step, seat: SeatId): { events: BotEvent[]; view: BotView } {
  return {
    events: botEventsOf(step.events.flatMap((e) => projectEventFor(e, seat) ?? [])),
    view: botViewOf(projectFor(step.state, seat)),
  };
}

export function newGame(seed: string): GameState {
  return createGame(computerGameConfig(), seed, [
    { id: 's0', name: 'A', colour: 'c1' },
    { id: 's1', name: 'B', colour: 'c2' },
  ]);
}

/** Every moment of some games the simple player plays against itself. */
export function playedMoments(seeds: readonly string[]): Moment[] {
  return seeds.flatMap((seed) => {
    let state = newGame(seed);
    const bots = new Map(
      state.seatOrder.map((id) => [id, createSimpleBot(id, seededRandom(`${seed}|${id}`))]),
    );
    const past: Step[] = [
      {
        events: [{ type: 'GAME_STARTED', version: 0, seed, order: [...state.seatOrder] }],
        state,
      },
    ];
    const moments: Moment[] = [];
    for (let n = 0; n < 1_500 && state.winner === null; n += 1) {
      const owing = state.seatOrder.find((id) => (state.turn.discardsOwed[id] ?? 0) > 0);
      const seat = state.turn.phase === 'DISCARD' && owing ? owing : state.turn.activeSeat;
      moments.push({ seed, seat, state, past: [...past] });
      const action = bots.get(seat)?.decide(botViewOf(projectFor(state, seat))) ?? null;
      const applied = applyAction(state, action, seat);
      if (!applied.ok) throw new Error(`positions: ${applied.error}`);
      state = applied.state;
      past.push({ events: applied.events, state });
    }
    return moments;
  });
}
