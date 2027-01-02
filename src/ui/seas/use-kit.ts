import { useEffect, useState } from 'react';
import type * as Kit from './kit';

export type SeasKit = typeof Kit;

let kit: SeasKit | null = null;

/** Fetches what a game of Seas needs, also before it starts. */
export const loadSeas = (): Promise<SeasKit> =>
  import('./kit').then((m) => {
    kit = m;
    return m;
  });

/** The parts for Seas once they are here; null before that, and for other games. `failed` when they will not come. */
export function useSeasKit(on: boolean): {
  kit: SeasKit | null;
  failed: boolean;
  retry: () => void;
} {
  const [have, setHave] = useState(kit);
  const [failed, setFailed] = useState(false);
  const wanted = on && have === null && !failed;
  useEffect(() => {
    if (!wanted) return;
    let gone = false;
    loadSeas().then(
      (m) => {
        if (!gone) setHave(m);
      },
      () => {
        if (!gone) setFailed(true);
      },
    );
    return () => {
      gone = true;
    };
  }, [wanted]);
  return {
    kit: on ? have : null,
    failed: on && failed,
    retry: () => {
      setFailed(false);
    },
  };
}
