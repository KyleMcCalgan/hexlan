/** A game left this recently counts as running: the phone may have thrown the page away under its player. */
export const RECENT_GAME_MS = 60 * 60 * 1000;

export interface Opening {
  /** The first screen of the app. */
  screen: string;
  /** This tab has shown the splash before: a reload, an update or a restored tab. */
  shownBefore: boolean;
  /** The browser threw the page away and has loaded it again. */
  discarded: boolean;
  /** When each game this device can go back to was last written; empty until the stores know. */
  leftAt: readonly number[];
  now: number;
}

/** The splash is for opening the app, never for coming back to a game (D-088). */
export function shouldShowSplash(opening: Opening): boolean {
  const { screen, shownBefore, discarded, leftAt, now } = opening;
  if (screen !== 'home' || shownBefore || discarded) return false;
  return !leftAt.some((savedAt) => now - savedAt < RECENT_GAME_MS);
}
