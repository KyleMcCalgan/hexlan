import type { Action, GameEvent, GameView, SeatId } from '../engine';

/** The interface of a computer opponent (docs/06-application-features/playing-against-the-computer.md, ADR-012). */
export type BotLevel = 'relaxed' | 'sharp';

/** The seat's own view, without the game's seed: dice and deck can be worked out from it (T-18). */
export type BotView = Omit<GameView, 'seed'>;

type Started = Extract<GameEvent, { type: 'GAME_STARTED' }>;
/** An event as the opponent gets it: the start of the game carries no seed. */
export type BotEvent = Exclude<GameEvent, Started> | Omit<Started, 'seed'>;

export interface BotPlayer {
  /** Everything this seat may see of what happened, also in the other player's turn. */
  notice(events: readonly BotEvent[], view: BotView): void;
  /** One action, or null when the game is not waiting for this seat. */
  decide(view: BotView): Action | null;
}

/** `random` returns numbers in [0, 1), from a generator that is not the game's. */
export type Random = () => number;

export interface BotModule {
  createBot(level: BotLevel, seat: SeatId, random: Random): BotPlayer;
  botViewOf(view: GameView): BotView;
  botEventsOf(events: readonly GameEvent[]): BotEvent[];
}
