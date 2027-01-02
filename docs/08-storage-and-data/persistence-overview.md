# Persistence Overview

> **Maturity:** Planning baseline v0.1 · **Area:** Storage · **Phases:** 1, 4, 5 · **Last reviewed:** 2026-12-20

> **Built differently in places, see [As built](#as-built-d-082) (D-082).** The rest of this page is the original plan.

## Purpose

What is stored on a device, where, how reliably, and how we cope with the storage being less durable than we would like.

## Scope

Settings, profile, saved games, rejoin records, diagnostics. No server storage exists.

## As built: profile and finished games (D-081)

`src/app/storage.ts` opens the database when the app starts; nothing waits for it. `src/stores/device.ts` connects it to the stores:

- **Profile:** a random player id, made once on this device, the name typed last and the colour chosen last. The name field on Home is filled in from it, and the colour is asked for in the next lobby, or the nearest free one when somebody has one like it (D-090). This is a profile on one device, **not an account** (D-008 stays): there is no password and no server, and it cannot be moved to another phone.
- **Finished games:** every phone in a game stores the same `GameRecord` (`src/engine/record.ts`) when somebody wins, by `gameId`. A game that is already there is never replaced. Unfinished games are not stored here.
- **Filling gaps:** two connected phones send each other the finished games the other does not have ([message-protocol](../04-networking/message-protocol.md)). A phone whose storage was emptied starts with a **new** player id until the host of the next game says who it is; then its id, its games with that host and the score come back ([session-and-identity](../04-networking/session-and-identity.md#a-phone-that-has-lost-its-data-d-083)).
- **Drawn maps** (D-084) are kept in `maps` by `src/stores/map-store.ts`, at most about 1.5 KB each. They are only on this phone; another player gets a copy through a game ([map-editor](../06-application-features/map-editor.md)).
- **Replays** (D-096) are kept by `src/stores/replay-store.ts`, 25 at first and any number kept for good ([replays](../06-application-features/replays.md)). When the phone has no room, old ones make place for the new one. The data is written before the entry in the list, and half a replay left by an app that was closed in between is tidied away at the next start.
- **The hidden game** (D-123) keeps its best score, who flew it and who flies next as one entry `flight` in `settings` ([secret-game](../06-application-features/secret-game.md)).
- **The daily island** (D-127) keeps the ids of each day's games as one entry `daily:<date>` in `settings`, up to 999 a day ([daily-island](../06-application-features/daily-island.md)).
- **Without storage** (a private window, or a browser that refuses) everything works until the app closes; the leaderboard and the replays page say so.

The sections below are the original plan; where they differ, this one is right.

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

## As built (D-082)

`src/persistence/storage.ts` opens one database with the collections `profile`, `records`, `saves` and `rejoin`, and checks every entry when it is read; an entry that is not valid is skipped and left in place. The app starts without waiting for it and works without it: then a game lives as long as the app. The host writes `saves` ([game-recovery](game-recovery.md#as-built-d-082)). Clients write `rejoin`: `{ sessionId, seat, seatToken, hostName, savedAt }`.

A client's seat is stored when the game starts and stays when the connection is lost, when the host closes the game and when the player leaves. It goes when somebody has won, when the player throws it away, or after 30 days.

Not built: a general settings store (`settings` holds only the choices about replays and the entries of the hidden game and the daily island), diagnostics, a quota warning, quarantine and "Delete all data".

## Privacy

Everything is local. No identifiers beyond the player-chosen name and random seat tokens. "Delete all data" in Settings clears all stores and the service worker caches.

## Testing and Validation

Fake IndexedDB (`fake-indexeddb`) for unit tests; real-browser tests for quota and persistence status; device tests for kill-during-write on both platforms ([game-recovery](game-recovery.md)).

## Related Documents

[indexeddb-schema](indexeddb-schema.md) · [saved-game-format](saved-game-format.md) · [privacy](../11-security-and-reliability/privacy.md)
