import { browserStorage } from './browser-storage';
import type { PlatformServices } from './types';

/**
 * Android (Capacitor) adapter. PLACEHOLDER until P1-M4: assets are bundled in the APK, so the app
 * is always "ready" offline, no service worker is registered, and updates are manual APK installs.
 */
export function createAndroidPlatform(): PlatformServices {
  return {
    kind: 'android-capacitor',
    offline: {
      onChange(cb) {
        cb('ready');
        return () => undefined;
      },
    },
    storage: browserStorage,
    updates: {
      onUpdateAvailable: () => () => undefined,
      applyUpdate: () => Promise.resolve(),
    },
    install: { hint: () => 'not-applicable' },
  };
}
