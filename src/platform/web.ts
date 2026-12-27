import { registerSW } from 'virtual:pwa-register';
import { createBoardView } from './board-view';
import { createEmoteSetting } from './emote-setting';
import { browserStorage } from './browser-storage';
import { computeInstallHint } from './install-hint';
import { createQrScanner } from './qr-scanner';
import { createRoomMemory } from './room-memory';
import { createSound } from './sound';
import { createKeepAwake } from './wake-lock';
import type { OfflineReadiness, PlatformServices } from './types';

const UPDATE_CHECK_MS = 6 * 60 * 60 * 1000;

function isStandalone(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean };
  return nav.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
}

/** True when the service worker is active and its precache exists. */
async function precacheReady(): Promise<boolean> {
  const registration = await navigator.serviceWorker.ready;
  if (registration.active === null) return false;
  const names = await caches.keys();
  return names.some((name) => name.includes('precache'));
}

/** Web / PWA adapter. Registers the service worker in prompt mode (never auto-reloads). */
export function createWebPlatform(): PlatformServices {
  const offlineListeners = new Set<(s: OfflineReadiness) => void>();
  const updateListeners = new Set<() => void>();
  const supported = 'serviceWorker' in navigator && !import.meta.env.DEV;
  let offline: OfflineReadiness = supported ? 'preparing' : 'unsupported';
  const setOffline = (next: OfflineReadiness) => {
    offline = next;
    offlineListeners.forEach((cb) => {
      cb(next);
    });
  };

  let updateSW: ((reloadPage?: boolean) => Promise<void>) | undefined;
  if (supported) {
    updateSW = registerSW({
      immediate: true,
      onOfflineReady() {
        setOffline('ready');
      },
      onNeedRefresh() {
        updateListeners.forEach((cb) => {
          cb();
        });
      },
      onRegisteredSW(_url, registration) {
        if (registration !== undefined) {
          setInterval(() => {
            void registration.update();
          }, UPDATE_CHECK_MS);
        }
      },
    });
    // Later launches: onOfflineReady only fires on first install, so check the cache directly.
    void precacheReady().then((ready) => {
      if (ready) setOffline('ready');
    });
  }

  return {
    kind: isStandalone() ? 'web-pwa' : 'web-browser',
    offline: {
      onChange(cb) {
        offlineListeners.add(cb);
        cb(offline);
        return () => offlineListeners.delete(cb);
      },
    },
    storage: browserStorage,
    updates: {
      onUpdateAvailable(cb) {
        updateListeners.add(cb);
        return () => updateListeners.delete(cb);
      },
      async applyUpdate() {
        await updateSW?.(true);
      },
    },
    scanner: createQrScanner(),
    keepAwake: createKeepAwake(),
    sound: createSound(),
    boardView: createBoardView(),
    emotes: createEmoteSetting(),
    rooms: createRoomMemory(),
    install: {
      hint: () =>
        computeInstallHint({
          userAgent: navigator.userAgent,
          maxTouchPoints: navigator.maxTouchPoints,
          navigatorStandalone: (navigator as Navigator & { standalone?: boolean }).standalone,
          displayModeStandalone: window.matchMedia('(display-mode: standalone)').matches,
        }),
    },
  };
}
