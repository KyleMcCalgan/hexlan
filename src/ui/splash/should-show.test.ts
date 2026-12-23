import { describe, expect, it } from 'vitest';
import { RECENT_GAME_MS, shouldShowSplash, type Opening } from './should-show';

const NOW = 1_800_000_000_000;
const fresh: Opening = {
  screen: 'home',
  shownBefore: false,
  discarded: false,
  leftAt: [],
  now: NOW,
};

describe('shouldShowSplash', () => {
  it('shows when the app is opened', () => {
    expect(shouldShowSplash(fresh)).toBe(true);
  });

  it('does not show after a reload, a discarded page or on another screen', () => {
    expect(shouldShowSplash({ ...fresh, shownBefore: true })).toBe(false);
    expect(shouldShowSplash({ ...fresh, discarded: true })).toBe(false);
    expect(shouldShowSplash({ ...fresh, screen: 'game' })).toBe(false);
  });

  it('does not show when any game was left less than an hour ago', () => {
    const old = NOW - RECENT_GAME_MS;
    expect(shouldShowSplash({ ...fresh, leftAt: [old] })).toBe(true);
    expect(shouldShowSplash({ ...fresh, leftAt: [old, old + 1] })).toBe(false);
  });
});
