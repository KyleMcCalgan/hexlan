import { useCallback, useEffect, useRef } from 'react';
import { useProfileStore } from '@/stores';

/**
 * Remembers the player's own colour for the next game (D-081), once the lobby shows it: a joining phone hears only
 * later whether the host took the choice. A colour the host picks for somebody is not theirs to remember.
 * `current` is the colour of the own seat.
 */
export function useRememberPaint(current: string | undefined): (chosen: string) => void {
  const wanted = useRef<string | null>(null);
  useEffect(() => {
    if (current === undefined || current !== wanted.current) return;
    wanted.current = null;
    useProfileStore.getState().setPaint(current);
  }, [current]);
  return useCallback(
    (chosen: string) => {
      if (chosen === current) useProfileStore.getState().setPaint(chosen);
      wanted.current = chosen === current ? null : chosen;
    },
    [current],
  );
}
