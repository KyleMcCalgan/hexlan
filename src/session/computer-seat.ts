import {
  applyAction,
  createGame,
  openQuestions,
  projectEventFor,
  projectFor,
  type Action,
  type GameEvent,
  type GameState,
  type Move,
  type SeatId,
  type SeatSetup,
} from '../engine';
import type { BotLevel, BotModule, BotPlayer } from '../bot';
import type { Pace } from './computer';
import type { SessionDeps } from './deps';
import { forcedAction } from './turn-clock';

/** Whether the game waits for this seat now. */
function isAwaited(state: GameState, seat: SeatId): boolean {
  const { phase, activeSeat, discardsOwed } = state.turn;
  if (phase === 'DISCARD') return (discardsOwed[seat] ?? 0) > 0;
  if (phase === 'DECIDE') return openQuestions(state).some((q) => q.seat === seat);
  return activeSeat === seat;
}

/** How long to wait after what has happened, before the computer's next move. They follow `ui/game/show.ts`. */
const WAITS = {
  turnEnded: { normal: 700, fast: 300 },
  roll: { normal: 2600, fast: 1600 },
  seven: { normal: 3200, fast: 2400 },
  show: { normal: 2800, fast: 1600 },
  found: { normal: 1700, fast: 900 },
  build: { normal: 1000, fast: 400 },
  opening: { normal: 1000, fast: 500 },
} as const;

function waitFor(event: GameEvent, person: SeatId): keyof typeof WAITS | null {
  switch (event.type) {
    case 'TURN_ENDED':
      return event.seat === person ? 'turnEnded' : null;
    case 'DICE_ROLLED':
      return event.total === 7 ? 'seven' : 'roll';
    case 'ROBBER_MOVED':
    case 'PIRATE_MOVED':
    case 'ROBBER_SENT_HOME':
    case 'GOLD_CHOSEN':
    case 'STOLEN':
    case 'DEV_CARD_PLAYED':
    case 'AWARD_CHANGED':
      return 'show';
    case 'TILES_FOUND':
      return 'found';
    case 'BUILT':
    case 'SHIP_MOVED':
    case 'NEUTRAL_PLACED':
    case 'DEV_CARD_BOUGHT':
    case 'BANK_TRADED':
      return 'build';
    case 'SETUP_PLACED':
      return 'opening';
    default:
      return null;
  }
}

/** The longest wait of all that happened; that of a building when nothing of the table did. */
export function waitAfter(events: readonly GameEvent[], person: SeatId, pace: Pace): number {
  const waits = events.flatMap((e) => {
    const kind = waitFor(e, person);
    return kind === null ? [] : [WAITS[kind][pace]];
  });
  return waits.length === 0 ? WAITS.build[pace] : Math.max(...waits);
}

export interface ComputerSeatOptions {
  module: BotModule;
  level: BotLevel;
  seat: SeatId;
  /** The person's seat. */
  person: SeatId;
  deps: SessionDeps;
  /** The game as it stands, while the computer may move; null when it may not. */
  state: () => GameState | null;
  pace: () => Pace;
  /** Plays for the computer's seat. False when the engine refuses. */
  play: (action: Action) => boolean;
}

/**
 * The computer player of a running game: it is shown what its seat may see, and after a wait it is asked for one
 * action (ADR-012). It can never hold the game up: when it fails, the simplest move for its own seat is played.
 */
export class ComputerSeat {
  private readonly bot: BotPlayer;
  private timer: unknown = null;
  /** When the running wait is over. */
  private due = 0;
  /** What the running wait is for, and since when: a change of pace works on it. */
  private cause: readonly GameEvent[] = [];
  private since = 0;

  constructor(private readonly o: ComputerSeatOptions) {
    const random = o.deps.fixedOpponent?.random ?? (() => o.deps.random32() / 0x1_0000_0000);
    this.bot = o.module.createBot(o.level, o.seat, random);
  }

  /** A game begins: the opponent hears of it as it would from the engine. */
  begin(state: GameState): void {
    this.notice(state, [
      { type: 'GAME_STARTED', version: 0, seed: state.seed, order: [...state.seatOrder] },
    ]);
  }

  /**
   * After a resume the opponent is shown the game again from the start, as its seat saw it, so that it remembers what
   * it did before. Moves that do not lead to the saved game are not shown.
   */
  remind(log: { players: SeatSetup[]; moves: Move[] }, saved: GameState): void {
    const start = createGame(saved.config, saved.seed, log.players);
    const steps: { state: GameState; events: readonly GameEvent[] }[] = [];
    let state = start;
    for (const [seat, action] of log.moves) {
      const r = applyAction(state, action, seat);
      if (!r.ok) return;
      state = r.state;
      steps.push({ state, events: r.events });
    }
    if (state.stateVersion !== saved.stateVersion) return;
    this.begin(start);
    for (const step of steps) this.notice(step.state, step.events);
  }

  notice(state: GameState, events: readonly GameEvent[]): void {
    const { seat, module } = this.o;
    try {
      const seen = events.flatMap((e) => projectEventFor(e, seat) ?? []);
      this.bot.notice(module.botEventsOf(seen), module.botViewOf(projectFor(state, seat)));
    } catch {
      // It remembers less; the game goes on.
    }
  }

  /** Waits for what has just happened to be seen, then moves if the game is waiting for it. */
  wait(events: readonly GameEvent[]): void {
    const now = this.o.deps.now();
    const due = now + this.length(events);
    // A wait that is still running is never cut short.
    if (this.timer !== null && this.due > due) return;
    this.cause = events;
    this.since = now;
    this.run(due);
  }

  /** The pace has changed: the running wait gets its new length. */
  repace(): void {
    if (this.timer !== null) this.run(this.since + this.length(this.cause));
  }

  /** Moves at once, if a wait is running and the game is waiting for the computer. Says whether it did. */
  skip(): boolean {
    const state = this.o.state();
    if (this.timer === null || state?.winner !== null) return false;
    const { seat } = this.o;
    // Never in the person's own turn.
    if (state.turn.activeSeat !== seat || !isAwaited(state, seat)) return false;
    this.stop();
    this.move();
    return true;
  }

  private length(events: readonly GameEvent[]): number {
    const { deps, person, pace } = this.o;
    if (deps.fixedOpponent !== undefined) return 0;
    // With reduced motion there is less to watch, so the shorter waits do.
    return waitAfter(events, person, deps.calm?.() === true ? 'fast' : pace());
  }

  private run(due: number): void {
    const { deps } = this.o;
    this.stop();
    this.due = due;
    this.timer = deps.timers.setTimeout(
      () => {
        this.timer = null;
        this.move();
      },
      Math.max(0, due - deps.now()),
    );
  }

  stop(): void {
    if (this.timer !== null) this.o.deps.timers.clearTimeout(this.timer);
    this.timer = null;
  }

  private move(): void {
    const state = this.o.state();
    // Null while it may not move; won, and there is nothing left to do.
    if (state?.winner !== null) return;
    const { seat, module, deps } = this.o;
    if (!isAwaited(state, seat)) return;
    let action: Action | null;
    try {
      action = this.bot.decide(module.botViewOf(projectFor(state, seat)));
    } catch {
      action = null;
    }
    if (action !== null && this.o.play(action)) return;
    // Both may owe cards or an answer: only the computer's own is ever chosen for it.
    const forced = forcedAction(state, () => deps.random32(), seat);
    if (forced?.seat === seat) this.o.play(forced.action);
  }
}
