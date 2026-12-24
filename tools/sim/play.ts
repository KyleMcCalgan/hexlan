import { performance } from 'node:perf_hooks';
import { botEventsOf, botViewOf, type BotPlayer } from '../../src/bot';
import {
  applyAction,
  checkInvariants,
  createGame,
  projectEventFor,
  projectFor,
  totalVp,
  type Action,
  type GameConfig,
  type GameEvent,
  type GameState,
  type SeatId,
} from '../../src/engine';
import { forcedAction } from '../../src/session/turn-clock';
import type { MakeBot } from './bots';
import { seededRandom } from './random';
import { isStuck } from './stuck';

export const SEATS = ['s0', 's1'] as const;
export type Seat = (typeof SEATS)[number];

/** `id` tells the two sides apart, also when both are the same kind of player. */
export interface Player {
  id: 'a' | 'b';
  make: MakeBot;
}

export interface GameSetup {
  seed: string;
  config: GameConfig;
  bots: Record<Seat, Player>;
  turnLimit: number;
  /** Check the engine's invariants after every action. */
  check: boolean;
  prepare?: ((state: GameState) => GameState) | undefined;
}

export interface Points {
  settlements: number;
  cities: number;
  longestRoad: number;
  largestArmy: number;
  cards: number;
}

export interface Counters {
  /** Moves the fallback had to play. */
  forced: number;
  nothing: number;
  failed: number;
  refused: number;
}

export interface LoggedMove {
  seat: SeatId;
  action: Action;
}

export interface GameResult {
  winner: SeatId | null;
  turns: number;
  actions: number;
  points: Record<Seat, Points>;
  awardChanges: number;
  stuck: boolean;
  turnLimit: boolean;
  firstSeat: SeatId;
  counters: Counters;
  decisionMs: number[];
  moves: LoggedMove[];
  /** Broken invariants and anything else that must never happen. */
  problems: string[];
}

/** More actions than this in one turn can only be a loop. */
const MOST_ACTIONS_A_TURN = 500;

/** Who the game is waiting for: after a 7 each seat that still owes cards, in seating order. */
function waitedFor(state: GameState): SeatId {
  if (state.turn.phase !== 'DISCARD') return state.turn.activeSeat;
  return (
    state.seatOrder.find((id) => (state.turn.discardsOwed[id] ?? 0) > 0) ?? state.turn.activeSeat
  );
}

function pointsOf(state: GameState, id: SeatId): Points {
  const seat = state.seats[id];
  const built = Object.values(state.pieces.buildings).filter((b) => b.seat === id);
  const cities = built.filter((b) => b.kind === 'city').length;
  return {
    settlements: built.length - cities,
    cities: 2 * cities,
    longestRoad: state.awards.longestRoad.holder === id ? 2 : 0,
    largestArmy: state.awards.largestArmy.holder === id ? 2 : 0,
    cards: seat?.devCards.filter((c) => c.type === 'victory_point').length ?? 0,
  };
}

/** The loop the session will run, without its waiting. */
export function playGame(setup: GameSetup): GameResult {
  const created = createGame(setup.config, setup.seed, [
    { id: 's0', name: 'A', colour: 'c1' },
    { id: 's1', name: 'B', colour: 'c2' },
  ]);
  let state = setup.prepare?.(created) ?? created;
  const players = SEATS.map((seat) => {
    const { id, make } = setup.bots[seat];
    return { seat, bot: make(seat, seededRandom(`${setup.seed}|${seat}|${id}`)) };
  });
  const botAt = new Map<SeatId, BotPlayer>(players.map((p) => [p.seat, p.bot]));
  const fallback = seededRandom(`${setup.seed}|fallback`);
  const bits = () => Math.floor(fallback() * 4294967296);
  const counters: Counters = { forced: 0, nothing: 0, failed: 0, refused: 0 };
  const moves: LoggedMove[] = [];
  const problems: string[] = [];
  const decisionMs: number[] = [];
  let awardChanges = 0;
  let stuck = false;
  let turn = -1;
  let inTurn = 0;

  const tell = (events: readonly GameEvent[]) => {
    for (const { seat, bot } of players) {
      const seen = events.flatMap((e) => projectEventFor(e, seat) ?? []);
      try {
        bot.notice(botEventsOf(seen), botViewOf(projectFor(state, seat)));
      } catch (error) {
        problems.push(`notice of ${seat} threw: ${String(error)}`);
      }
    }
  };
  tell([{ type: 'GAME_STARTED', version: 0, seed: setup.seed, order: [...state.seatOrder] }]);

  /** Null when there was nothing to play or the move was refused. */
  const play = (seat: SeatId, action: Action): boolean => {
    const applied = applyAction(state, action, seat);
    if (!applied.ok) return false;
    state = applied.state;
    moves.push({ seat, action });
    awardChanges += applied.events.filter(
      (e) => e.type === 'AWARD_CHANGED' && e.from !== null,
    ).length;
    if (setup.check) problems.push(...checkInvariants(state));
    tell(applied.events);
    return true;
  };

  while (state.winner === null && problems.length === 0) {
    if (state.turn.turnNumber !== turn) {
      turn = state.turn.turnNumber;
      inTurn = 0;
      stuck = isStuck(state);
      if (stuck || turn > setup.turnLimit) break;
    }
    if ((inTurn += 1) > MOST_ACTIONS_A_TURN) {
      problems.push('a turn without end');
      break;
    }
    const seat = waitedFor(state);
    let action: Action | null = null;
    let threw = false;
    const view = botViewOf(projectFor(state, seat));
    const start = performance.now();
    try {
      action = botAt.get(seat)?.decide(view) ?? null;
    } catch {
      threw = true;
    }
    decisionMs.push(performance.now() - start);
    if (action !== null && play(seat, action)) continue;
    if (threw) counters.failed += 1;
    else if (action === null) counters.nothing += 1;
    else counters.refused += 1;
    // Only ever for the seat that was asked: after a 7 the fallback must not throw away another's cards.
    const forced = forcedAction(state, bits);
    if (forced?.seat !== seat || !play(forced.seat, forced.action)) {
      problems.push(`no move for ${seat}`);
      break;
    }
    counters.forced += 1;
  }

  return {
    winner: state.winner,
    turns: state.turn.turnNumber,
    actions: moves.length,
    points: { s0: pointsOf(state, 's0'), s1: pointsOf(state, 's1') },
    awardChanges,
    stuck,
    turnLimit: state.winner === null && !stuck && state.turn.turnNumber > setup.turnLimit,
    firstSeat: state.seatOrder[0] ?? 's0',
    counters,
    decisionMs,
    moves,
    problems,
  };
}

/** Public points and hidden ones together, for tests. */
export function scoreOf(state: GameState, id: SeatId): number {
  const seat = state.seats[id];
  return seat === undefined ? 0 : totalVp(state, seat);
}
