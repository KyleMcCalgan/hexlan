# Platform Abstraction

> **Maturity:** Planning baseline v0.1 · **Area:** Architecture · **Phases:** 1, 2, 6 · **Last reviewed:** 2026-12-20

## Purpose

Isolate every difference between the iOS PWA, the Android Capacitor app and a plain browser behind small interfaces, so that the rest of the codebase has none.

## Scope

All code that calls an API not available identically everywhere: service worker, wake lock, camera permission, storage persistence, file export, haptics, lifecycle, version info, install hints.

## Design

`src/platform/index.ts` exports one `platform` object chosen at **build time** (`VITE_TARGET=web|android`) and implements `PlatformServices`. UI and stores use it through hooks; nothing else imports `@capacitor/*` or touches `navigator.serviceWorker`.

```ts
// Specification sketch, not final code
interface PlatformServices {
  readonly kind: 'web-pwa' | 'web-browser' | 'android-capacitor';
  readonly appVersion: { semver: string; build: number; protocol: number; rules: number };

  // lifecycle
  onForeground(cb: () => void): Unsubscribe;
  onBackground(cb: () => void): Unsubscribe;
  onBackButton(cb: () => boolean): Unsubscribe;          // Android only; web returns a no-op

  // keep-awake (wake lock with fallback)
  keepAwake: { acquire(): Promise<KeepAwakeResult>; release(): Promise<void>; };

  // camera for pairing
  camera: { ensurePermission(): Promise<'granted' | 'denied' | 'unavailable'>; };

  // storage
  storage: { requestPersistence(): Promise<boolean>; estimate(): Promise<{ usage: number; quota: number }>; };

  // files
  files: { exportText(name: string, text: string): Promise<void>; importText(): Promise<string | null>; };

  // updates and install
  updates: { onUpdateAvailable(cb: () => void): Unsubscribe; applyUpdate(): Promise<void>; };
  install: { hint(): 'ios-share-sheet' | 'already-installed' | 'not-applicable'; };

  // feedback
  haptics: { tap(): void };                               // no-op where unsupported
  network: { localAddresses?(): Promise<string[]> };      // Android-native helper only (INVESTIGATING)
}
```

## Implementations

| Capability | Web / PWA | Android (Capacitor) |
|---|---|---|
| Service worker | Registered by vite-plugin-pwa (prompt mode) | **Not registered** ([android-and-capacitor](../07-platforms-and-distribution/android-and-capacitor.md)) |
| Keep awake | Screen Wake Lock API; hidden-video fallback on iOS before 18.4 (INVESTIGATING) | Capacitor keep-awake plugin or window flag |
| Camera | `getUserMedia` | `getUserMedia` after native CAMERA runtime permission, WebView permission callback (E-15) |
| Storage persistence | `navigator.storage.persist()` | Same call inside the WebView; app data is not evicted like browser data |
| File export/import | Download link / `showSaveFilePicker` where present / share sheet | Filesystem + Share plugins |
| Back button | not applicable | `App` plugin `backButton` |
| Haptics | `navigator.vibrate` where supported (not iOS) | Haptics plugin |
| Update | Service worker waiting state | Compare bundled version with the latest-release check; user installs APK manually |
| Local addresses | Not available | Optional native plugin returning interface IPv4 addresses (including the hotspot interface) to synthesise host candidates (INVESTIGATING, only if Phase 2 proves the need) |

## Rules

1. Feature-detect, do not user-agent sniff. Where UA sniffing is unavoidable (iOS install hint), keep it in `platform/web`.
2. Every method has a defined failure result; none throws for "unsupported".
3. Interfaces are fakeable: tests inject a `FakePlatform`.
4. Adding a platform capability means: update this document, add an interface method, implement both adapters, add a fake.

## Constraints and Limitations

- Behaviour that **cannot** be abstracted is documented, not hidden: iOS has no install prompt, no push, no background execution.
- The same JavaScript runs in Safari and an Android WebView (Chromium); small engine differences (for example mDNS handling) are handled in the transport layer, not here.

## Testing and Validation

Contract tests run against `FakePlatform`; each real adapter has a manual checklist in [real-device-testing](../09-testing-and-quality/real-device-testing.md).

## Related Documents

[system-architecture](system-architecture.md) · [app-lifecycle-and-keep-awake](../07-platforms-and-distribution/app-lifecycle-and-keep-awake.md) · [ios-compatibility](../07-platforms-and-distribution/ios-compatibility.md)
