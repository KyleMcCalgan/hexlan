import type { SeatId } from './ids';
import type { GameState, SeatState } from './types';

/** The seat's state; a missing seat is a programming error, not a user error. */
export function seatOf(state: GameState, id: SeatId): SeatState {
  const seat = state.seats[id];
  if (seat === undefined) throw new Error(`engine: unknown seat ${id}`);
  return seat;
}

export function seatsInOrder(state: GameState): SeatState[] {
  return state.seatOrder.map((id) => seatOf(state, id));
}
