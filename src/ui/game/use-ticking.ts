import { useEffect } from 'react';
import type { GameHints, GameView } from '@/engine';
import type { TurnClock } from '@/session';
import { useSoundStore } from '@/stores';
import { isWaitedFor, tickMoments } from './ticking';

/** A timer that fires this late, as in an app left in the background, says nothing. */
const LATE_MS = 400;

/** Ticks on the phone the game is waiting for when its time is short (PF-03). */
export function useTicking(
  clock: TurnClock | null,
  view: GameView | null,
  hints: GameHints | null,
): void {
  const play = useSoundStore((s) => s.play);
  const phase = view?.turn.phase;
  const waited = phase !== undefined && hints !== null && isWaitedFor(phase, hints);
  // Only these three: every other change must leave the timers alone, or a tick could sound twice.
  useEffect(() => {
    if (phase === undefined) return;
    const now = performance.now();
    const timers = tickMoments(clock, now, phase, waited).map((at) =>
      window.setTimeout(
        () => {
          if (performance.now() - at < LATE_MS) play('tick');
        },
        Math.max(0, at - now),
      ),
    );
    return () => {
      for (const timer of timers) window.clearTimeout(timer);
    };
  }, [clock, phase, waited, play]);
}
