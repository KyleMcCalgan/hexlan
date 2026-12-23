import { useScreenStore } from '@/stores';

const KEY = 'hexlan.left-game';

/**
 * When the app was last put aside in the middle of a game, or null. The stores know it too, but only once the
 * device's storage has opened, and by then the splash would have flashed over the way back to the game.
 */
export function leftGameAt(): number | null {
  try {
    const stored = Number(window.localStorage.getItem(KEY) ?? NaN);
    return Number.isFinite(stored) ? stored : null;
  } catch {
    return null;
  }
}

/** Notes it from now on. A phone hides a page before it throws it away. Returns how to stop. */
export function watchLeavingGame(now: () => number): () => void {
  const write = (at: number | null) => {
    try {
      if (at === null) window.localStorage.removeItem(KEY);
      else window.localStorage.setItem(KEY, String(at));
    } catch {
      // Then the splash may flash for a moment.
    }
  };
  const playing = () => useScreenStore.getState().screen === 'game';
  const onHide = () => {
    if (document.visibilityState === 'hidden' && playing()) write(now());
  };
  const onPageHide = () => {
    if (playing()) write(now());
  };
  document.addEventListener('visibilitychange', onHide);
  window.addEventListener('pagehide', onPageHide);
  // Going back to the menu ends it: the next opening is an ordinary one.
  const unwatch = useScreenStore.subscribe((state, before) => {
    if (before.screen === 'game' && state.screen !== 'game') write(null);
  });
  return () => {
    document.removeEventListener('visibilitychange', onHide);
    window.removeEventListener('pagehide', onPageHide);
    unwatch();
  };
}
