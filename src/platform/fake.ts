import type { OfflineReadiness, PlatformServices, StorageEstimate } from './types';

export interface FakePlatform extends PlatformServices {
  setOffline(state: OfflineReadiness): void;
  triggerUpdate(): void;
  readonly appliedUpdates: number;
}

/** In-memory platform for tests. Real adapters have a manual device checklist instead. */
export function createFakePlatform(
  options: {
    persisted?: boolean;
    estimate?: StorageEstimate;
    hint?: 'ios-share-sheet' | 'already-installed' | 'not-applicable';
  } = {},
): FakePlatform {
  let offline: OfflineReadiness = 'preparing';
  let applied = 0;
  const offlineListeners = new Set<(s: OfflineReadiness) => void>();
  const updateListeners = new Set<() => void>();
  const persisted = options.persisted ?? false;
  return {
    kind: 'web-browser',
    offline: {
      onChange(cb) {
        offlineListeners.add(cb);
        cb(offline);
        return () => offlineListeners.delete(cb);
      },
    },
    storage: {
      requestPersistence: () => Promise.resolve(persisted),
      isPersisted: () => Promise.resolve(persisted),
      estimate: () => Promise.resolve(options.estimate ?? { usage: 0, quota: 1_000_000 }),
    },
    updates: {
      onUpdateAvailable(cb) {
        updateListeners.add(cb);
        return () => updateListeners.delete(cb);
      },
      applyUpdate() {
        applied += 1;
        return Promise.resolve();
      },
    },
    install: { hint: () => options.hint ?? 'not-applicable' },
    scanner: {
      available: false,
      camera: () => 'off',
      start: () => Promise.resolve({ ok: false, error: 'unsupported' }),
      hold: () => Promise.resolve(() => undefined),
    },
    keepAwake: {
      supported: false,
      broken: false,
      acquire: () => Promise.resolve(false),
      release: () => undefined,
    },
    sound: { volume: () => 0, setVolume: () => undefined, play: () => undefined },
    boardView: { choice: () => 'flat', setChoice: () => undefined },
    emotes: { on: () => true, setOn: () => undefined },
    rooms: { get: () => ({ own: null, hosted: null, joined: null }), set: () => undefined },
    setOffline(state) {
      offline = state;
      offlineListeners.forEach((cb) => {
        cb(state);
      });
    },
    triggerUpdate() {
      updateListeners.forEach((cb) => {
        cb();
      });
    },
    get appliedUpdates() {
      return applied;
    },
  };
}
