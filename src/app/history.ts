import type { Screen } from '@/stores';
import { useScreenStore } from '@/stores';

interface HistoryEntry {
  screen: Screen;
}

function isHistoryEntry(value: unknown): value is HistoryEntry {
  return (
    typeof value === 'object' &&
    value !== null &&
    'screen' in value &&
    (value.screen === 'home' || value.screen === 'about')
  );
}

/**
 * Mirrors the screen state machine into the browser history so the back button works
 * (REQ-DIST-06). The URL never changes, so Pages needs no SPA fallback.
 */
export function syncScreenWithHistory(): () => void {
  window.history.replaceState({ screen: 'home' } satisfies HistoryEntry, '');
  let previous = useScreenStore.getState().screen;
  const unsubscribe = useScreenStore.subscribe((state) => {
    if (state.screen === previous) return;
    previous = state.screen;
    if (!isHistoryEntry(window.history.state) || window.history.state.screen !== state.screen) {
      window.history.pushState({ screen: state.screen } satisfies HistoryEntry, '');
    }
  });
  const onPopState = (event: PopStateEvent) => {
    const target: Screen = isHistoryEntry(event.state) ? event.state.screen : 'home';
    previous = target;
    useScreenStore.getState().restore(target);
  };
  window.addEventListener('popstate', onPopState);
  return () => {
    unsubscribe();
    window.removeEventListener('popstate', onPopState);
  };
}
