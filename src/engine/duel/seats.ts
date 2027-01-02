import { SEAT_IDS, type SeatId } from '../ids';
import type { GameState, Remaining } from '../types';

/**
 * The published rules for two players (docs/03-game-engine/two-players-official.md): two neutral colours that nobody
 * plays. They take the seats that are left over. They are no players: `seatOrder` and `seats` do not hold them.
 */
type Rules =
  | Pick<GameState, 'config' | 'seatOrder'>
  | { config: GameState['config']; seatOrder: readonly SeatId[] };

export const isDuel = ({ config }: Pick<GameState, 'config'>): boolean =>
  config.twoPlayer?.neutralSeats === true;

export function neutralsOf(rules: Rules): SeatId[] {
  return isDuel(rules) ? SEAT_IDS.filter((id) => !rules.seatOrder.includes(id)).slice(0, 2) : [];
}

/** The pieces a neutral colour has left. They follow from the board. */
export function neutralRemaining(
  { config, pieces }: Pick<GameState, 'config' | 'pieces'>,
  seat: SeatId,
): Remaining {
  const count = (all: SeatId[]) => all.filter((id) => id === seat).length;
  return {
    roads: config.supplies.roads - count(Object.values(pieces.roads)),
    settlements:
      config.supplies.settlements - count(Object.values(pieces.buildings).map((b) => b.seat)),
    cities: 0,
  };
}
