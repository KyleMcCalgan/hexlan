import { createBoardView } from './board-view';
import { createEmoteSetting } from './emote-setting';
import { browserStorage } from './browser-storage';
import { createQrScanner } from './qr-scanner';
import { createRoomMemory } from './room-memory';
import { createSound } from './sound';
import { createKeepAwake } from './wake-lock';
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
    // The WebView has getUserMedia and the Wake Lock API; Capacitor plugins replace them in S1-M7 if needed.
    scanner: createQrScanner(),
    keepAwake: createKeepAwake(),
    sound: createSound(),
    boardView: createBoardView(),
    emotes: createEmoteSetting(),
    rooms: createRoomMemory(),
  };
}
