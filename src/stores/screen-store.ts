import { create } from 'zustand';

/**
 * In-memory screen state machine (no URL router: GitHub Pages has no SPA fallback and the
 * Capacitor build serves local files). See docs/05-interface-and-design/layout-and-navigation.md.
 */
export const SCREENS = [
  'home',
  'join',
  'lobby',
  'game',
  'rules',
  'leaderboard',
  'maps',
  'map-editor',
  'replays',
  'replay',
  'about',
  'design',
] as const;
export type Screen = (typeof SCREENS)[number];

export function isScreen(value: unknown): value is Screen {
  return SCREENS.some((screen) => screen === value);
}

interface ScreenState {
  screen: Screen;
  /** Moves to a screen. The app layer mirrors this into the browser history for the back button. */
  navigate: (screen: Screen) => void;
  /** Applies a screen that the browser history asked for, without pushing a new entry. */
  restore: (screen: Screen) => void;
}

export const useScreenStore = create<ScreenState>((set) => ({
  screen: 'home',
  navigate: (screen) => {
    set({ screen });
  },
  restore: (screen) => {
    set({ screen });
  },
}));
