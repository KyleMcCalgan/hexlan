import { create } from 'zustand';

export type OfflineStatus = 'unsupported' | 'preparing' | 'ready';
export type InstallHintStatus = 'ios-share-sheet' | 'already-installed' | 'not-applicable';

interface StatusState {
  offline: OfflineStatus;
  updateAvailable: boolean;
  installHint: InstallHintStatus;
  /** null until the browser has answered */
  storagePersisted: boolean | null;
  storage: { usage: number; quota: number } | null;
  setOffline: (value: OfflineStatus) => void;
  setUpdateAvailable: (value: boolean) => void;
  setInstallHint: (value: InstallHintStatus) => void;
  setStorage: (persisted: boolean, estimate: { usage: number; quota: number } | null) => void;
}

/** Mirrors platform status for the UI. Holds no game state. */
export const useStatusStore = create<StatusState>((set) => ({
  offline: 'preparing',
  updateAvailable: false,
  installHint: 'not-applicable',
  storagePersisted: null,
  storage: null,
  setOffline: (offline) => {
    set({ offline });
  },
  setUpdateAvailable: (updateAvailable) => {
    set({ updateAvailable });
  },
  setInstallHint: (installHint) => {
    set({ installHint });
  },
  setStorage: (storagePersisted, storage) => {
    set({ storagePersisted, storage });
  },
}));
