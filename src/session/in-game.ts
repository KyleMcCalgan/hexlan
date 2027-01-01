import type { GameView, SeatId } from '../engine';
import type { SessionStatus } from './session';

/** Whether players can show each other emotes (D-117): during the game and after it, not while it is paused. */
export const inGame = (status: SessionStatus): boolean =>
  status === 'playing' || status === 'ended';

/** Whether this seat holds the robber and has still to put it down. */
export const holdsRobber = ({ turn }: Pick<GameView, 'turn'>, seat: SeatId | null): boolean =>
  turn.phase === 'ROBBER_MOVE' && turn.activeSeat === seat;
