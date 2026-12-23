# Service Worker and Offline Behaviour

> **Maturity:** Planning baseline v0.1 · **Area:** Platforms · **Phases:** 1, 6 · **Last reviewed:** 2026-12-20

## Purpose

Specify caching, update flow and offline guarantees for the web build, with the rule that **an update never swaps the app during a game** (REQ-DIST-05, F-07).

## Strategy

| Aspect | Decision |
|---|---|
| Plugin | `vite-plugin-pwa` (Workbox `generateSW`), `registerType: 'prompt'` |
| Precache | All build output: HTML, JS, CSS, fonts, icons, SVG assets, **the QR decoder `.wasm`**, sounds, pictures of the flat board. Left out: `icon-512.png` and `icon-maskable-512.png`, which only the phone's installer reads (D-094). Nothing is fetched from a CDN at runtime |
| Runtime caching | None needed; the app makes no network requests during play |
| Navigation | Navigate fallback to `index.html` for the base path (single document app) |
| Cache cleanup | `cleanupOutdatedCaches: true`; a new version's precache replaces the old after activation |
| Scope | The deployed base path only |
| Android build | **No service worker registered** ([ADR-005](../02-architecture/architecture-decisions/adr-005-capacitor-android.md)) |

## Lifecycle and update flow

```mermaid
sequenceDiagram
    participant U as User
    participant P as Page (running v1)
    participant SW as Service worker
    participant N as Network
    P->>SW: register (on load)
    SW->>N: check for new sw.js (on load and every 6 h while open)
    N-->>SW: v2 available
    SW->>SW: install v2, precache all assets (state: waiting)
    SW-->>P: onNeedRefresh
    P->>U: "Update available" chip (never a modal during a game)
    Note over P: If a game is active: defer. Show after the game ends or from the menu
    U->>P: Tap "Update"
    P->>SW: skipWaiting + clients claim
    SW-->>P: controlling v2
    P->>P: reload
```

Rules:
1. **Never** call `skipWaiting` automatically. Never reload while `session.status` is not `closed` (lobby, playing or paused).
2. If the user starts a game on v1 while v2 is waiting, v1 continues to serve until the user updates; the handshake protects against version skew between devices ([message-protocol](../04-networking/message-protocol.md)).
3. After update, the home screen shows "Updated to v2" once.
4. Because the iOS PWA and the Android APK update independently, **pairing across versions is refused** with an instruction for the older device; a **compatibility policy** is stated in [release-and-update-process](release-and-update-process.md).

## "Ready to play offline" check

Show "Ready" when: the service worker is `activated`; the precache manifest is complete (Workbox `workbox-window` message when installation finishes); the wasm and fonts are present in the cache (check with `caches.match`); storage persistence status is known. Otherwise show "Connect once to finish setting up" with progress.

## iOS behaviour to account for

- Safari may purge a web app's storage and service worker after prolonged non-use for browser tabs; installed apps behave better but evidence conflicts (E-09). The app re-registers on next online launch and the **offline-ready** indicator turns off if the cache is gone.
- Updating the service worker needs a network visit; a user who never goes online keeps the old version indefinitely (acceptable, protocol-version handshake handles skew).
- First launch after install must be online; document in the install guide.

## Offline guarantees

| Scenario | Guarantee |
|---|---|
| Fresh install, online first load, then airplane mode | App launches, hot-seat and local networking work |
| Cache cleared by OS while offline | App cannot start (nothing we can do); install guide covers re-visiting online |
| New version published while offline | Ignored until online |
| Offline for months | Works; update prompt on first connection |

## Testing and Validation

Implemented in `tests/e2e/pwa.spec.ts` (Chromium and WebKit): sub-path serving, manifest and icons, no external requests or console errors, offline reload and cold start, the two-build update flow (prompt appears, the page is not reloaded by itself, **Update now** reloads into the new build), back button, 360 x 640 fit and the iOS install guide. Not yet: hot-seat play offline (no game exists).

- Playwright with offline emulation: load, go offline, reload, play hot-seat.
- Update test: serve v1, load, serve v2, assert prompt appears and no reload mid-game.
- Real iPhone and Android Chrome: airplane-mode cold launch after install; storage inspection ([offline-testing](../09-testing-and-quality/offline-testing.md)).
- Precache size budget enforced in CI ([performance-budgets](../09-testing-and-quality/performance-budgets.md)).

## Related Documents

[pwa-overview](pwa-overview.md) · [release-and-update-process](release-and-update-process.md) · [github-pages-deployment](github-pages-deployment.md)
