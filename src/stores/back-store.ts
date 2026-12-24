import { create } from 'zustand';
import { useScreenStore } from './screen-store';

/** What lies on top is left first: a dialog before the page under it. */
export const BACK_LEVEL = { page: 0, dialog: 1 } as const;
export type BackLevel = (typeof BACK_LEVEL)[keyof typeof BACK_LEVEL];

interface BackWay {
  level: BackLevel;
  /** Does what the back arrow, the red cross or the red button on the screen does. */
  leave: () => void;
}

interface BackState {
  ways: readonly BackWay[];
  /** Registers a way to leave and returns the function that takes it away again. */
  add: (way: BackWay) => () => void;
}

/**
 * How to leave whatever is open (D-103). Every page and dialog says it here, so that the phone's back button and the
 * control on the screen can never do different things.
 */
export const useBackStore = create<BackState>((set) => ({
  ways: [],
  add: (way) => {
    set((s) => ({ ways: [...s.ways, way] }));
    return () => {
      set((s) => ({ ways: s.ways.filter((w) => w !== way) }));
    };
  },
}));

/** Nothing is open and nothing lies behind: here the back button may leave the app. */
export function atTheStart(): boolean {
  return useScreenStore.getState().screen === 'home' && useBackStore.getState().ways.length === 0;
}

/** One step back: the newest of the topmost things that are open. */
export function goBack(): void {
  const { ways } = useBackStore.getState();
  let top: BackWay | undefined;
  // A page can register after a dialog that opened together with it, so the level counts before the order.
  for (const way of ways) if (top === undefined || way.level >= top.level) top = way;
  if (top !== undefined) top.leave();
  else if (useScreenStore.getState().screen !== 'home') useScreenStore.getState().navigate('home');
}
