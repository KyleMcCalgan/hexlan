# IndexedDB Schema

> **Maturity:** Planning baseline v0.1 · **Area:** Storage · **Phases:** 1, 4, 5 · **Last reviewed:** 2026-12-20

> **Built smaller (D-082):** version 3 has eight stores: `profile` (key `key`), `records` (`gameId`), `maps` (`id`, since version 2, D-084), `saves` (`key`, `<gameId>:A` or `:B`) and `rejoin` (`sessionId`), and for replays `replays`, `replayData` (`gameId`) and `settings` (`key`, since version 3, D-096), without indexes and without `saveIndex`. The types are in `src/persistence/storage.ts`; see [persistence-overview](persistence-overview.md#as-built-d-082). The rest of this page is the original plan.

## Purpose

The exact object stores, keys and indexes. Changes here require a database version bump and a migration.

## Database

Name `app` (final brand-neutral name; avoid putting the product name here so a rebrand never orphans data). Current version: `3`. Opened by `openDb()` in `src/persistence/db.ts`, which runs migrations in `upgrade`.

## As built (D-081)

`src/persistence/storage.ts`, database `app`, version 3 (an update creates the stores that are missing and touches nothing else), one key path per store and no indexes. Everything read is checked with a schema; an entry that does not pass is skipped and left where it is.

| Store | Key path | Value |
|---|---|---|
| `profile` | `key` (always `'me'`) | `{ key, playerId, name, paint?, badges? }`: the player on this device; `badges` are the ids of the badges picked to show (D-111). Older profiles have a `colour` (a shape) instead, which is read as the classic colour of that shape (D-090) |
| `records` | `gameId` | `GameRecord` (schema version 1, `src/engine/record.ts`): one finished game with its players, points, totals and rules, about 1 KB. Since D-111 with an optional `badges` part: what the badges need to know |
| `maps` | `id` | `{ id, map, favourite, received, createdAt, updatedAt }`: a drawn map, at most about 1.5 KB (D-084). Since D-131 with an optional `fogged` list; older maps stay as they are |
| `saves` | `key` (`<gameId>:A` or `:B`) | the two slots of an unfinished game |
| `rejoin` | `sessionId` | what a player needs to take their seat back |
| `replays` | `gameId` | What the list shows of a replay and what the player did with it: name, kept, date, length, players with colours and points, map, and the final board for the picture; a few KB (D-096) |
| `replayData` | `gameId` | `{ gameId, hash, format, data }`: the whole replay as JSON, packed with the browser's own `CompressionStream` where there is one, else as text; about 20 to 75 KB. Separate, so that the list opens without reading every game |
| `settings` | `key` (always `'replays'` so far) | saving, limit, chosen view, and the ids of up to 300 games that were deleted or pushed out |

The stores and types below are the original plan; where they differ, this section is right.

## Object stores

| Store | Key path | Value | Indexes | Notes |
|---|---|---|---|---|
| `meta` | `key` | `{ key, value }` | | `schemaVersion`, `installId` (random, never sent), `firstRunAt` |
| `settings` | `key` (always `'main'`) | `Settings` | | Single record, Zod-validated |
| `saves` | `[gameId, slot]` | `SaveSlot` | `byGame: gameId` | Two slots (`A`/`B`) per game for atomic writes |
| `saveIndex` | `gameId` | `SaveIndexEntry` | `byUpdated: updatedAt` | Which slot is current; list metadata; one record per game |
| `snapshots` | `[gameId, n]` | `SaveSlot` | `byGame` | Named user snapshots (max 5/game) |
| `records` | `gameId` | `GameRecord` | `byFinished: finishedAt` | Finished games (seed, config, action log, summary) |
| `rejoin` | `sessionId` | `RejoinRecord` | `byUsed: lastUsedAt` | Client-side rejoin data |
| `diag` | auto-increment | `{ t, level, msg }` | | Ring buffer of 200 lines, trimmed on write |

## Types (specification)

```ts
interface Settings { schema: number; name: string; preferredColour?: string; textScale: number;
  reduceMotion: 'system' | 'on' | 'off'; highContrast: boolean; soundEnabled: boolean;
  haptics: boolean; confirmCostly: boolean; hintsShown: string[]; updateCheck: boolean;
  keepAwake: boolean; language: string; }

interface SaveIndexEntry {
  gameId: string; name: string; mode: 'network' | 'local'; createdAt: number; updatedAt: number;
  currentSlot: 'A' | 'B'; stateVersion: number; turnNumber: number;
  players: { name: string; colour: string }[]; rulesVersion: number; configSummary: string;
  finished: boolean; sizeBytes: number;
}

interface SaveSlot {                      // see saved-game-format.md
  gameId: string; slot: 'A' | 'B'; savedAt: number; formatVersion: number;
  payload: string;                        // JSON text of SavedGame (string keeps hashing exact)
  hash: string;                           // checksum of payload
}

interface RejoinRecord {
  sessionId: string; seat: string; seatToken: string; hostLabel: string;
  protocolVersion: number; rulesVersion: number; lastUsedAt: number;
}
```

## Write protocols

- **Autosave:** in one `readwrite` transaction over `saves` and `saveIndex`: write the new payload to the **non-current** slot, then update `saveIndex.currentSlot` to point to it. A crash before commit leaves the old slot current; IndexedDB transactions are atomic, and the double slot additionally guards against a corrupted payload (hash check on read).
- **Settings:** replace the single record; debounce 300 ms.
- **Rejoin:** upsert on join and after each token rotation; delete on `BAD_TOKEN`, `SESSION_MISMATCH` or after 30 days unused.
- **Diagnostics:** append and trim in the same transaction; never block on failure.

## Reads and validation

Every read runs through a Zod schema. A record that fails validation is **quarantined** (moved to `meta.quarantine` as a raw blob, up to 5) and the app continues with defaults, telling the user once. Corruption of a save falls back to the other slot ([game-recovery](game-recovery.md)).

## Migrations

`upgrade(db, oldVersion, newVersion, tx)` applies numbered steps `1→2`, `2→3`... Each step is a pure function with a fixture test. Downgrade is not supported: opening a newer database in an older app yields `blocked` and a "Please update the app" screen ([data-migration](data-migration.md)).

## Testing and Validation

`fake-indexeddb` tests for each store and protocol; a property test that kills the "transaction" at random points (simulated) and asserts a valid current slot; migration fixture tests per version.

## Related Documents

[persistence-overview](persistence-overview.md) · [saved-game-format](saved-game-format.md) · [session-and-identity](../04-networking/session-and-identity.md)
