import { useSyncExternalStore } from 'react';

/** A phone held upright. The same question is asked in upright.css. */
const UPRIGHT = '(orientation: portrait) and (max-width: 599px)';

function subscribe(onChange: () => void): () => void {
  const query = window.matchMedia(UPRIGHT);
  query.addEventListener('change', onChange);
  return () => {
    query.removeEventListener('change', onChange);
  };
}

/** Whether the game is laid out for a phone held upright (D-087). Everything else keeps the sideways layout. */
export function useUpright(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia(UPRIGHT).matches);
}
