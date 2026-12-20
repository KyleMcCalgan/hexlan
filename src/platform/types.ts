// Platform abstraction (docs/02-architecture/platform-abstraction.md). Only the capabilities
// needed so far; more are added with the milestone that needs them.

export type Unsubscribe = () => void;

export type PlatformKind = 'web-pwa' | 'web-browser' | 'android-capacitor';

/** Whether the app can start with no internet. */
export type OfflineReadiness = 'unsupported' | 'preparing' | 'ready';

export type InstallHint = 'ios-share-sheet' | 'already-installed' | 'not-applicable';

export type StorageEstimate = { usage: number; quota: number } | null;

export interface PlatformServices {
  readonly kind: PlatformKind;
  readonly offline: {
    /** Reports the current readiness and every later change. */
    onChange(cb: (state: OfflineReadiness) => void): Unsubscribe;
  };
  readonly storage: {
    /** True when the browser granted persistent storage. False when denied or unsupported. */
    requestPersistence(): Promise<boolean>;
    isPersisted(): Promise<boolean>;
    estimate(): Promise<StorageEstimate>;
  };
  readonly updates: {
    /** Fires when a newer build is installed and waiting. Never reloads by itself. */
    onUpdateAvailable(cb: () => void): Unsubscribe;
    /** Activates the waiting build and reloads. Call only when no game is running. */
    applyUpdate(): Promise<void>;
  };
  readonly install: {
    hint(): InstallHint;
  };
}
