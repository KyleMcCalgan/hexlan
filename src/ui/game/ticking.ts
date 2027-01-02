import type { GameHints, TurnPhase } from '@/engine';
import type { TurnClock } from '@/session';

/** How many of the last seconds tick. */
const LAST_S = 5;
/** Before the roll there are only a few seconds in all, so five would be nearly all of them. */
const LAST_BEFORE_ROLL_S = 3;
/** A moment this little in the past still counts: a clock can arrive exactly on a second. */
const JUST_NOW_MS = 50;

/** Whether the game is waiting for the player of this phone (PF-03). */
export function isWaitedFor(
  phase: TurnPhase,
  hints: Pick<GameHints, 'myTurn' | 'discardOwed'> & Partial<Pick<GameHints, 'questions'>>,
): boolean {
  if (phase === 'GAME_OVER') return false;
  // Gold is chosen by everybody who has some, whosever turn it is.
  if (phase === 'DECIDE') return (hints.questions?.length ?? 0) > 0;
  // After a 7 it is whoever still owes cards, whosever turn it is.
  return phase === 'DISCARD' ? hints.discardOwed > 0 : hints.myTurn;
}

/**
 * When the ticks still to come are due, on the clock of `now`: each at the moment the shown number of seconds,
 * the time left rounded up, changes to 5, 4, 3, 2 and 1.
 */
export function tickMoments(
  clock: TurnClock | null,
  now: number,
  phase: TurnPhase,
  waited: boolean,
): number[] {
  if (clock === null || !waited) return [];
  const last = phase === 'PRE_ROLL' ? LAST_BEFORE_ROLL_S : LAST_S;
  return Array.from({ length: last }, (_, i) => clock.endsAt - (last - i) * 1000).filter(
    (at) => at > now - JUST_NOW_MS,
  );
}
