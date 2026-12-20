import type { PlatformServices } from './types';

/** `navigator.storage` wrapped so that "unsupported" is a result, never an exception. */
export const browserStorage: PlatformServices['storage'] = {
  async requestPersistence() {
    try {
      return await navigator.storage.persist();
    } catch {
      return false;
    }
  },
  async isPersisted() {
    try {
      return await navigator.storage.persisted();
    } catch {
      return false;
    }
  },
  async estimate() {
    try {
      const { usage, quota } = await navigator.storage.estimate();
      return usage === undefined || quota === undefined ? null : { usage, quota };
    } catch {
      return null;
    }
  },
};
