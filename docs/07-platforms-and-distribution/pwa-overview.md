# PWA Overview

> **Maturity:** Planning baseline v0.1 · **Area:** Platforms · **Phases:** 1, 6 · **Last reviewed:** 2026-12-20

## Purpose

Define the web build: manifest, installability, icons, display behaviour and what is and is not available to an installed iOS web app.

## Requirements

REQ-DIST-01, -02, -05, -06, -07, -08.

## Web app manifest (RECOMMENDED values)

| Field | Value | Notes |
|---|---|---|
| `name` / `short_name` | from `src/brand` | Brand strings are generated into the manifest at build time |
| `start_url` | `./` relative to the deployed base | Must stay inside `scope` ([github-pages-deployment](github-pages-deployment.md)) |
| `scope` | `./` | Same base path |
| `display` | `standalone` | Full screen without browser chrome |
| `orientation` | `any` (portrait preferred in UI) | iOS ignores orientation locking |
| `background_color`, `theme_color` | paper tone / ink | Avoid white flash on launch |
| `icons` | 192, 512 PNG plus maskable 512 | Generated from one source SVG ([application-icons](../13-assets-and-branding/application-icons.md)) |
| `id` | stable string | Keeps identity across `start_url` changes |

iOS-specific tags in `index.html`: `apple-touch-icon` (180 x 180), `apple-mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style`, `apple-mobile-web-app-title`, `viewport-fit=cover`. Splash images for iOS are optional (nice to have), generated at build.

## Install experience

| Platform | How the user installs | App behaviour |
|---|---|---|
| iOS Safari | Share → Add to Home Screen. **No install prompt exists.** | Show an in-app visual guide when not in standalone mode (REQ-DIST-08) |
| iOS 26+ | Sites added to the Home Screen open as web apps by default (E-10) | Detect standalone with `navigator.standalone` and `display-mode` |
| Android Chrome | Optional (PWA install prompt); the **APK is the supported Android path** | The web build is still usable on Android as a fallback |
| Desktop (dev) | Browser install | Useful for testing only |

## Offline readiness

The app shows **"Ready to play offline"** only after the service worker has finished precaching and reported success ([service-worker-and-offline](service-worker-and-offline.md)). First load requires internet once.

## iOS web app limits the design accepts

| Limit | Consequence |
|---|---|
| No push notifications for our use | The app relies on being in the foreground |
| No background execution | Hosting requires foreground ([app-lifecycle-and-keep-awake](app-lifecycle-and-keep-awake.md)) |
| Storage eviction risk (E-09) | Persistence request, status, export ([persistence-overview](../08-storage-and-data/persistence-overview.md)) |
| No `BarcodeDetector` by default (E-14) | WASM decoder bundled |
| Camera permission prompts per launch can reappear | Pairing flow explains why; handle denial |
| Add to Home Screen is manual | Guide and reminders |
| Standalone apps have separate storage from Safari tabs | An install made after play in the browser starts empty; document it |

## Security headers and CSP

GitHub Pages cannot set arbitrary HTTP headers; use a `<meta http-equiv="Content-Security-Policy">` with: `default-src 'self'`; `script-src 'self' 'wasm-unsafe-eval'` (for the WASM decoder); `connect-src 'self'` (version check to the Releases API only if enabled, see [release-and-update-process](release-and-update-process.md)); `img-src 'self' data:`; `style-src 'self'` (no inline styles in production; Tailwind output is a file); `worker-src 'self'`; `media-src 'self' blob:`. Revisit with the actual build in P1-M3.

## Build configuration notes

- Vite `base` is read from an environment variable (`/<repo>/` on Pages, `./` for the Capacitor build).
- `vite-plugin-pwa` 1.3 or newer for Vite 8 (E-16), `registerType: 'prompt'`, `injectRegister: false` (register manually so the Android build never registers), `workbox.navigateFallback` set to the base `index.html`, `cleanupOutdatedCaches: true`.
- Source maps are not shipped to production Pages; stored as CI artefacts.

## Testing and Validation

Lighthouse (PWA installability) in CI; manual install on a physical iPhone; airplane-mode launch; update test (old → new version) in P1-M5 and P6-M2 ([offline-testing](../09-testing-and-quality/offline-testing.md)).

## Related Documents

[service-worker-and-offline](service-worker-and-offline.md) · [ios-compatibility](ios-compatibility.md) · [ADR-004](../02-architecture/architecture-decisions/adr-004-pwa-distribution.md)
