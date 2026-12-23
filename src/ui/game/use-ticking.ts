import { useEffect } from 'react';
import type { GameHints, GameView } from '@/engine';
import type { TurnClock } from '@/session';

/** Ticks on the phone the game is waiting for when its time is short (PF-03). */
export function useTicking(
  clock: TurnClock | null,
  view: GameView | null,
  hints: GameHints | null,
): void {
  // Placeholder until PF-03 is built.
  useEffect(() => undefined, [clock, view, hints]);
}
