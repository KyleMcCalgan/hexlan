import { z } from 'zod';
import { openQuestions, type GameState } from '../engine';
import { turnTimesSchema, type SeatTimes } from '../protocol';

/**
 * How long each player takes (D-116). It lives in the host's session: the engine knows no time. `at` is always the time
 * played so far, which stands still during a pause, so nobody pays for somebody else's lost connection.
 */
export const timesLogSchema = z.strictObject({
  seats: turnTimesSchema,
  /** Time played when it was last counted. */
  at: z.number().int().min(0),
  /** What the running turn has taken so far. */
  turnMs: z.number().int().min(0),
});
export type TimesLog = z.infer<typeof timesLogSchema>;

const NONE: SeatTimes = { openingMs: 0, rollMs: 0, playMs: 0, turns: 0, longest: null };

export const startTimes = (state: GameState): TimesLog => ({
  seats: Object.fromEntries(state.seatOrder.map((id) => [id, NONE])),
  at: 0,
  turnMs: 0,
});

/** What the player whose turn it is was doing; null while they only wait for others to discard. */
function doing({ turn }: GameState): 'openingMs' | 'rollMs' | 'playMs' | null {
  switch (turn.phase) {
    case 'SETUP':
      return 'openingMs';
    case 'PRE_ROLL':
      return 'rollMs';
    case 'DISCARD':
      return (turn.discardsOwed[turn.activeSeat] ?? 0) > 0 ? 'playMs' : null;
    case 'ROBBER_MOVE':
    case 'ROBBER_STEAL':
    case 'MAIN':
      // After a Knight before the roll, the roll still follows.
      return turn.resumePhase === 'PRE_ROLL' ? 'rollMs' : 'playMs';
    case 'DECIDE':
      return openQuestions({ turn }).some((q) => q.seat === turn.activeSeat) ? 'playMs' : null;
    case 'GAME_OVER':
      return null;
  }
}

/** Counts the time up to an accepted action. It belongs to the player whose turn it was, whoever acted. */
export function timesAfter(
  log: TimesLog,
  before: GameState,
  after: GameState,
  played: number,
): TimesLog {
  const at = Math.max(log.at, Math.round(played));
  const { activeSeat, phase, turnNumber } = before.turn;
  const what = doing(before);
  const spent = what === null ? 0 : at - log.at;
  const old = log.seats[activeSeat] ?? NONE;
  const seat: SeatTimes = what === null ? { ...old } : { ...old, [what]: old[what] + spent };
  let turnMs = phase === 'SETUP' ? 0 : log.turnMs + spent;
  if (phase !== 'SETUP' && (after.turn.turnNumber !== turnNumber || after.winner !== null)) {
    seat.turns += 1;
    if (turnMs > (seat.longest?.ms ?? -1)) seat.longest = { ms: turnMs, turn: turnNumber };
    turnMs = 0;
  }
  return { seats: { ...log.seats, [activeSeat]: seat }, at, turnMs };
}
