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
  'help',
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
  /** Where the rulebook was opened. From a game, that game stays open under it. */
  helpFrom: Screen;
  /** Moves to a screen. The app layer mirrors this into the browser history for the back button. */
  navigate: (screen: Screen) => void;
  /** The way back out of the rulebook: to wherever it was opened. The only place that decides this. */
  leaveHelp: () => void;
  /** Applies a screen that the browser history asked for, without pushing a new entry. */
  restore: (screen: Screen) => void;
}

const moved = (screen: Screen) => (now: ScreenState) =>
  screen === 'help' && now.screen !== 'help' ? { screen, helpFrom: now.screen } : { screen };

export const useScreenStore = create<ScreenState>((set, get) => ({
  screen: 'home',
  helpFrom: 'home',
  navigate: (screen) => {
    set(moved(screen));
  },
  leaveHelp: () => {
    get().navigate(get().helpFrom);
  },
  restore: (screen) => {
    set(moved(screen));
  },
}));
