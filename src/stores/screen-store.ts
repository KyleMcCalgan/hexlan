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
  'badges',
  'maps',
  'map-editor',
  'replays',
  'replay',
  'about',
  'design',
] as const;
export type Screen = (typeof SCREENS)[number];

interface ScreenState {
  screen: Screen;
  /** Where the rulebook was opened. From a game, that game stays open under it. */
  helpFrom: Screen;
  /** Whether the maps were opened from the home screen or for a game that is being set up. */
  mapsFrom: 'home' | 'lobby';
  /** Moves to a screen. */
  navigate: (screen: Screen) => void;
  /** The way back out of the rulebook: to wherever it was opened. The only place that decides this. */
  leaveHelp: () => void;
}

const ofMaps = (screen: Screen) => screen === 'maps' || screen === 'map-editor';

const moved =
  (screen: Screen) =>
  (now: ScreenState): Partial<ScreenState> => ({
    screen,
    ...(screen === 'help' && now.screen !== 'help' ? { helpFrom: now.screen } : {}),
    ...(ofMaps(screen) && !ofMaps(now.screen)
      ? { mapsFrom: now.screen === 'home' ? 'home' : 'lobby' }
      : {}),
  });

export const useScreenStore = create<ScreenState>((set, get) => ({
  screen: 'home',
  helpFrom: 'home',
  mapsFrom: 'home',
  navigate: (screen) => {
    set(moved(screen));
  },
  leaveHelp: () => {
    get().navigate(get().helpFrom);
  },
}));
