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
| `background_color` | `#1268b8`, the blue of the icon | The phone's own start picture is this colour with the icon; our splash screen goes on from it (D-095) |
| `theme_color` | ink | |
| `icons` | 192, 512 PNG plus maskable 512 | Generated from one master picture ([application-icons](../13-assets-and-branding/application-icons.md)) |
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
- `vite-plugin-pwa` **2.0.0** (installed in P1-M3; the docs named 1.3 or newer, and 2.0.0 lists Vite 8 as a supported peer) with `registerType: 'prompt'`, `injectRegister: false` (register manually so the Android build never registers), `workbox.navigateFallback` set to the base `index.html`, `cleanupOutdatedCaches: true`.
- Source maps are not shipped to production Pages: the build uses `sourcemap: 'hidden'` (no `sourceMappingURL` comment), the Pages workflow deletes `*.map` before upload, and the CI `web-dist` artefact keeps them.

## Implemented in P1-M3

- Manifest generated from `src/brand` (name, colours, stable `id`), `start_url` and `scope` `./`, standalone display, 192 and 512 icons plus a maskable 512. The icons come from one master picture (D-076, see [application-icons](../13-assets-and-branding/application-icons.md)).
- CSP meta tag with exactly the policy above, **production builds only** (the dev server needs inline scripts). The e2e test fails on any console error, so a violation is caught.
- `navigator.storage.persist()` is requested at startup and the answer shown on the version screen.
- iOS install guide shown on iPhone and iPad Safari when not standalone. iPadOS reports itself as a Mac, so it is detected by touch support.
- Chrome's installability check (`Page.getInstallabilityErrors` over CDP) reports no errors. **Lighthouse cannot be used for this any more**: Lighthouse 13.9.1 (checked 2026-12-20) rejects `--only-categories=pwa` and has no installability audit, so the phase plan's "Lighthouse installable" criterion is met by Chrome's own installability check over CDP instead (D-042).
- **A first visit is not controlled by the service worker** (no `clientsClaim`, deliberately, so an update can never swap a running page). The "Ready to play offline" badge still turns on once precaching finishes. An update takes effect on the next launch, or on **Update now**, which reloads only for pages the worker already controls.

## Testing and Validation

Lighthouse (PWA installability) in CI; manual install on a physical iPhone; airplane-mode launch; update test (old → new version) in P1-M5 and P6-M2 ([offline-testing](../09-testing-and-quality/offline-testing.md)).

## Related Documents

[service-worker-and-offline](service-worker-and-offline.md) · [ios-compatibility](ios-compatibility.md) · [ADR-004](../02-architecture/architecture-decisions/adr-004-pwa-distribution.md)
