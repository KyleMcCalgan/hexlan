import type { BotModule } from '../bot';
import type { ComputerSeat } from './computer-seat';
import type { SessionDeps } from './deps';

/** What a game against the computer needs beyond the rest of the app: the opponent and the seat it plays from. */
export interface Opponent {
  module: BotModule;
  Seat: typeof ComputerSeat;
}

/** Both are fetched when such a game is opened, to keep the first download small. Rejects when that fails. */
export async function loadOpponent(deps: SessionDeps): Promise<Opponent> {
  if (deps.loadBot === undefined) throw new Error('no opponent');
  const [module, seat] = await Promise.all([deps.loadBot(), import('./computer-seat')]);
  return { module, Seat: seat.ComputerSeat };
}
