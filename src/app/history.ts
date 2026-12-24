import { atTheStart, goBack, useBackStore, useScreenStore } from '@/stores';

/** The little of the browser's history that is needed, so that the rules below can be tested without a browser. */
export interface HistoryPort {
  /** How many spare entries lie under the current one. */
  depth: () => number;
  push: (depth: number) => void;
  /** Goes back over so many entries; the browser answers later through `onPop`. */
  rewind: (steps: number) => void;
  /** False when the player has not touched the page lately: browsers skip entries made then. */
  touched: () => boolean;
  onPop: (listener: (depth: number) => void) => () => void;
  onTouch: (listener: () => void) => () => void;
}

/** Enough back presses in a row without touching the screen in between. */
const SPARE = 4;
/** A browser that does not answer a rewind must not switch the back button off for good. */
const REWIND_MS = 1000;

/**
 * The phone's back button does what the control on the screen does (D-103, REQ-DIST-06). The history holds no screens,
 * only spare entries: each press uses one up and `goBack` decides what that means. At the start they are taken away,
 * so that the next press leaves the app. The URL never changes, so Pages needs no SPA fallback.
 */
export function linkBackButton(port: HistoryPort): () => void {
  let depth = port.depth();
  let rewinding: ReturnType<typeof setTimeout> | null = null;
  let queued = false;

  const fill = () => {
    if (rewinding !== null || atTheStart()) return;
    // Entries made without a touch are skipped later on, so then only the one that cannot be missed is made.
    const wanted = port.touched() ? SPARE : 1;
    while (depth < wanted) port.push(++depth);
  };
  const settle = () => {
    queued = false;
    if (rewinding !== null) return;
    if (!atTheStart()) {
      fill();
      return;
    }
    if (depth === 0) return;
    rewinding = setTimeout(() => {
      rewinding = null;
      depth = port.depth();
    }, REWIND_MS);
    port.rewind(depth);
  };
  /** Waits until everything that belongs to one step has happened, such as one page going and the next coming. */
  const later = () => {
    if (queued) return;
    queued = true;
    setTimeout(settle, 0);
  };

  const stops = [
    port.onPop((next) => {
      const pressed = rewinding === null && next < depth;
      depth = next;
      if (rewinding !== null) {
        clearTimeout(rewinding);
        rewinding = null;
      }
      if (pressed) goBack();
      later();
    }),
    port.onTouch(fill),
    useScreenStore.subscribe(later),
    useBackStore.subscribe(later),
  ];
  // After a reload the entries of before are still there.
  later();
  return () => {
    for (const stop of stops) stop();
    if (rewinding !== null) clearTimeout(rewinding);
  };
}

function depthOf(state: unknown): number {
  if (typeof state !== 'object' || state === null || !('depth' in state)) return 0;
  const { depth } = state;
  return typeof depth === 'number' && Number.isInteger(depth) && depth > 0 ? depth : 0;
}

export function browserHistory(): HistoryPort {
  const listen = <K extends keyof WindowEventMap>(
    type: K,
    listener: (event: WindowEventMap[K]) => void,
  ) => {
    window.addEventListener(type, listener);
    return () => {
      window.removeEventListener(type, listener);
    };
  };
  return {
    depth: () => depthOf(window.history.state),
    push: (depth) => {
      window.history.pushState({ depth }, '');
    },
    rewind: (steps) => {
      window.history.go(-steps);
    },
    touched: () => !('userActivation' in navigator) || navigator.userActivation.isActive,
    onPop: (listener) =>
      listen('popstate', (event) => {
        listener(depthOf(event.state));
      }),
    onTouch: (listener) => listen('click', listener),
  };
}
