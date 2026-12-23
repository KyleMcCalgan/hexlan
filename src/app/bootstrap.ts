import { gameRecordSchema } from '@/engine';
import { openStorage } from '@/persistence';
import { createPlatform } from '@/platform';
import {
  useAppInfoStore,
  useCapabilitiesStore,
  useSessionStore,
  useSoundStore,
  useStatusStore,
} from '@/stores';
import { createSessionDeps } from './session-deps';
import { syncScreenWithHistory } from './history';
import { collectVersionInfo } from './versions';

/** A phone closes an app in the background without a word, so the host writes its game whenever it is hidden. */
function saveOnHide(): void {
  const save = () => {
    const { session } = useSessionStore.getState();
    if (session?.role === 'host') void session.saveNow();
  };
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') save();
  });
  window.addEventListener('pagehide', save);
}

/** Creates the platform and wires its events into the stores. Returns the update action. */
export function bootstrap(): { applyUpdate: () => void } {
  const platform = createPlatform();
  const status = useStatusStore.getState();

  useAppInfoStore.getState().setInfo(collectVersionInfo(platform.kind));
  status.setInstallHint(platform.install.hint());
  platform.offline.onChange((state) => {
    useStatusStore.getState().setOffline(state);
  });
  platform.updates.onUpdateAvailable(() => {
    useStatusStore.getState().setUpdateAvailable(true);
  });

  // Ask for persistent storage, then show the answer (P1-M3-T4).
  void (async () => {
    const persisted = await platform.storage.requestPersistence();
    const estimate = await platform.storage.estimate();
    useStatusStore
      .getState()
      .setStorage(persisted || (await platform.storage.isPersisted()), estimate);
  })();

  useSessionStore.getState().setDeps(createSessionDeps(__APP_VERSION__));
  // The app starts at once; what the device remembers follows a moment later.
  void openStorage({ record: (value) => gameRecordSchema.safeParse(value).data ?? null }).then(
    (storage) => {
      useSessionStore.getState().setStorage(storage);
    },
  );
  saveOnHide();
  useCapabilitiesStore.getState().setScanner(platform.scanner);
  useSoundStore.getState().setService(platform.sound);
  // Keep the screen on while a session exists (REQ: app-lifecycle-and-keep-awake).
  useSessionStore.subscribe((state, previous) => {
    if (state.session === previous.session) return;
    if (state.session === null) platform.keepAwake.release();
    else void platform.keepAwake.acquire();
  });

  syncScreenWithHistory();

  return {
    applyUpdate: () => {
      // Never reload under an active session: that would drop the lobby or game.
      const session = useSessionStore.getState().session;
      if (session !== null && session.status.get() !== 'closed') return;
      void platform.updates.applyUpdate();
    },
  };
}
