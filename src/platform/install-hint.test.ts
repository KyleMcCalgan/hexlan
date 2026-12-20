import { describe, expect, it } from 'vitest';
import { computeInstallHint, type InstallEnvironment } from './install-hint';

const base: InstallEnvironment = {
  userAgent: 'Mozilla/5.0',
  maxTouchPoints: 0,
  navigatorStandalone: undefined,
  displayModeStandalone: false,
};

describe('computeInstallHint', () => {
  it('shows the Share-sheet guide on iPhone Safari that is not installed', () => {
    expect(
      computeInstallHint({ ...base, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)' }),
    ).toBe('ios-share-sheet');
  });
  it('recognises iPadOS, which reports as a Mac with touch', () => {
    expect(
      computeInstallHint({
        ...base,
        userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X)',
        maxTouchPoints: 5,
      }),
    ).toBe('ios-share-sheet');
  });
  it('does not treat a desktop Mac as iOS', () => {
    expect(
      computeInstallHint({ ...base, userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X)' }),
    ).toBe('not-applicable');
  });
  it('reports installed when standalone', () => {
    expect(computeInstallHint({ ...base, userAgent: 'iPhone', navigatorStandalone: true })).toBe(
      'already-installed',
    );
    expect(computeInstallHint({ ...base, displayModeStandalone: true })).toBe('already-installed');
  });
});
