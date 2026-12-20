import { createPlatform } from '@/platform';
import { useAppInfoStore, useStatusStore } from '@/stores';
import { syncScreenWithHistory } from './history';
import { collectVersionInfo } from './versions';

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

  syncScreenWithHistory();

  return {
    applyUpdate: () => {
      // No game exists yet. Once sessions exist, this must refuse while a session is active.
      void platform.updates.applyUpdate();
    },
  };
}
