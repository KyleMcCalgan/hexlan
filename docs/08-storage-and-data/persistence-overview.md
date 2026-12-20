# Persistence Overview

> **Maturity:** Planning baseline v0.1 · **Area:** Storage · **Phases:** 1, 4, 5 · **Last reviewed:** 2026-12-20

## Purpose

What is stored on a device, where, how reliably, and how we cope with the storage being less durable than we would like.

## Scope

Settings, profile, saved games, rejoin records, diagnostics. No server storage exists.

## Decisions

| Topic | Decision | Status |
|---|---|---|
| Store | **IndexedDB** via the `idb` wrapper, one database `app` with several object stores | DECIDED (handoff) / RECOMMENDED (`idb`) |
| `localStorage` | Not used for anything that matters (synchronous, 5 MB, not worker-safe). May hold a tiny "last version seen" flag | RECOMMENDED |
| Cache Storage | Service worker only (assets) | |
| Schema | Versioned with explicit migrations ([data-migration](data-migration.md)) | RECOMMENDED |
| Repository layer | `src/persistence/` exposes typed repositories; no component calls IndexedDB | RECOMMENDED |
| Validation | Zod parse on every read from storage; failure = quarantine, never crash | RECOMMENDED |
| Transactions | One transaction per logical write; saves use double-slot writes ([game-recovery](game-recovery.md)) | RECOMMENDED |

## What is stored

| Data | Store | Written by | Sensitivity |
|---|---|---|---|
| Settings | `settings` | any device | low |
| Profile (name, colour) | `settings` | any device | low |
| Saved games | `saves`, `saveIndex` | host / local | contains **all hands** |
| Finished game records | `records` | host / local | same |
| Rejoin records | `rejoin` | client | contains a **seat token** |
| Hint progress, first-run flags | `settings` | any | low |
| Diagnostics log (ring buffer, last 200 lines) | `diag` | any | low; no secrets |

Detailed layout: [indexeddb-schema](indexeddb-schema.md).

## Durability reality (F-16, E-09)

| Platform | Risk | Mitigation |
|---|---|---|
| iOS Safari tab | Storage may be evicted after a period of non-use (7-day rule applies to browser tabs) | Encourage installing the PWA |
| iOS installed PWA | Own storage; evidence on eviction is conflicting | `navigator.storage.persist()`; show persistence status; export/import |
| Android APK | App data persists until uninstall or "clear data" | Fine |
| Android Chrome tab | Eviction under storage pressure for non-persistent origins | `persist()` |
| Any | User clears site data | Export |

The app requests persistent storage at first launch of the web build and again after the user's first saved game; shows the status in Settings → Data and on the Saved games screen. If **not persistent** the UI recommends **Export** after each session ([saved-games](../06-application-features/saved-games.md)).

## Size and quota

Typical use is tiny (under 5 MB for dozens of games). `navigator.storage.estimate()` is shown in Settings. If quota is under 50 MB free, warn and offer to delete old records. A write failing with `QuotaExceededError` is handled as a user-visible error (autosave pauses; the game continues in memory with a visible warning).

## Concurrency

Multiple tabs of the web build could open the same database. Use `idb` `blocked`/`versionchange` handlers; a second tab shows "The app is open in another window". The Capacitor build has one WebView.

## Privacy

Everything is local. No identifiers beyond the player-chosen name and random seat tokens. "Delete all data" in Settings clears all stores and the service worker caches.

## Testing and Validation

Fake IndexedDB (`fake-indexeddb`) for unit tests; real-browser tests for quota and persistence status; device tests for kill-during-write on both platforms ([game-recovery](game-recovery.md)).

## Related Documents

[indexeddb-schema](indexeddb-schema.md) · [saved-game-format](saved-game-format.md) · [privacy](../11-security-and-reliability/privacy.md)
