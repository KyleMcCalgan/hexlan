import type { InstallHint } from './types';

export interface InstallEnvironment {
  userAgent: string;
  maxTouchPoints: number;
  /** `navigator.standalone` (iOS only) */
  navigatorStandalone: boolean | undefined;
  /** `matchMedia('(display-mode: standalone)').matches` */
  displayModeStandalone: boolean;
}

/**
 * iOS has no install prompt, so we detect "iPhone/iPad, in Safari, not yet installed" and show
 * a visual guide (REQ-DIST-08). iPadOS 13+ reports itself as a Mac, hence the touch check.
 */
export function computeInstallHint(env: InstallEnvironment): InstallHint {
  if (env.navigatorStandalone === true || env.displayModeStandalone) return 'already-installed';
  const iPhoneOrIPod = /iPhone|iPod/.test(env.userAgent);
  const iPad =
    env.userAgent.includes('iPad') ||
    (env.userAgent.includes('Macintosh') && env.maxTouchPoints > 1);
  return iPhoneOrIPod || iPad ? 'ios-share-sheet' : 'not-applicable';
}
