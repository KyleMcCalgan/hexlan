# Offline Testing

> **Maturity:** Planning baseline v0.1 · **Area:** Quality · **Phases:** 1, 6 · **Last reviewed:** 2026-12-20

## Purpose

Prove the "offline-first" promise: after one online visit the app works with no internet at all, in both distributions.

## What "offline" means here

| Level | Definition |
|---|---|
| O1 | No internet, but a local Wi-Fi/hotspot is available (the normal multiplayer case) |
| O2 | No network at all (airplane mode); hot-seat only |
| O3 | Cold start (app process killed) in O1 or O2 |

## Automated checks (CI)

Status after P1-M3: precache completeness, no runtime network requests, base path, CSP and the update flow are automated in `tests/e2e/pwa.spec.ts` (run by `e2e.yml`). The scripted hot-seat game and the wasm and font checks wait for the features that need them.

| Test | Method |
|---|---|
| Precache completeness | Build, serve under a sub-path, load, set the context offline (`context.setOffline(true)`), reload; app renders and a scripted hot-seat game progresses |
| No runtime network requests | In Playwright, fail any request outside the origin during a full scripted game; the test fails on any attempt |
| Wasm and fonts offline | Assert the QR decoder initialises offline and fonts load from cache |
| Update flow | Serve v1, load, serve v2, assert "Update available" is shown, no auto reload, update after game end works |
| Base path | Run against `/<repo>/` static server to catch root-absolute URLs |
| CSP | Page loads with no CSP violations in the console |

## Device checks (R1 in [real-device-testing](real-device-testing.md))

| # | Check | iPhone PWA | Android APK |
|---|---|---|---|
| 1 | Install online; wait for ready indicator | Yes | n/a (bundled) |
| 2 | Airplane mode, cold start | Yes | Yes |
| 3 | Hot-seat game start and play 10 turns | Yes | Yes |
| 4 | Host + join on a router with WAN unplugged | Yes | Yes |
| 5 | Camera pairing works with no internet | Yes | Yes |
| 6 | Save, kill, resume offline | Yes | Yes |
| 7 | Leave the app idle for 7 days (iOS) then launch offline | Yes: record whether storage/cache survived | n/a |
| 8 | Update prompt appears only when online; no crash offline | Yes | n/a |

Check 7 is the unknown (E-09); record results and adapt messaging.

## Failure behaviour to verify

| Situation | Expected |
|---|---|
| Service worker cache evicted while offline | App fails to load (platform limitation); the guide explains re-visiting online; Android unaffected |
| Update check fails (no network) | Silent; no error UI |
| Optional update check enabled and offline | Hidden failure, retry later |
| First launch offline after install failed to finish caching | "Not ready for offline. Connect once to finish." |

## Acceptance

REQ-DIST-02, REQ-QUAL-03: a full mixed-device game with **no internet** and with the cache-only app is played before release.

## Related Documents

[service-worker-and-offline](../07-platforms-and-distribution/service-worker-and-offline.md) · [pwa-overview](../07-platforms-and-distribution/pwa-overview.md) · [testing-strategy](testing-strategy.md)
