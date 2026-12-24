import { useEffect, useEffectEvent } from 'react';
import { BACK_LEVEL, useBackStore, type BackLevel } from '@/stores';

/** What the phone's back button does while this is on the screen; null leaves it to whatever is underneath. */
export function useBack(leave: (() => void) | null, level: BackLevel = BACK_LEVEL.page): void {
  const run = useEffectEvent(() => {
    leave?.();
  });
  const active = leave !== null;
  useEffect(() => {
    if (!active) return;
    return useBackStore.getState().add({
      level,
      leave: () => {
        run();
      },
    });
  }, [active, level]);
}
