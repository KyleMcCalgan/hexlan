# Saved Game Format

> **Maturity:** Planning baseline v0.1 · **Area:** Storage · **Phases:** 3, 5 · **Last reviewed:** 2026-12-20

## Purpose

The on-disk and export format of a saved game. It is a compatibility contract (REQ-PERS-05); changing it requires a `formatVersion` bump and a migration.

## Structure

```ts
interface SavedGame {
  formatVersion: 1;
  appVersion: string;            // informational
  rulesVersion: number;
  gameId: string;                // random 128-bit
  name: string;
  mode: 'network' | 'local';
  createdAt: number; savedAt: number;       // epoch ms (storage layer only; engine never sees clocks)

  config: GameConfig;
  seed: string;
  seats: { id: string; name: string; colour: string; isBot?: boolean; wasHost?: boolean }[];

  state: GameState;              // full authoritative state, includes rng and secrets
  actionLog: LoggedAction[];     // every accepted action in order: { v, seat, action }
  stateHash: string;             // hash of `state` (engine hashState)
  finished: boolean;
  summary?: GameSummary;         // present once finished
}
```

`LoggedAction` is `{ v: number (resulting stateVersion), seat: SeatId, action: Action }`. It does **not** include network envelopes or client ids.

## Why both state and action log

| Content | Purpose |
|---|---|
| `state` | Fast, exact resume independent of rule changes |
| `actionLog` | Replay, verification, summary stats, bug reproduction; `replay(config, seed, seats, log)` must reproduce `stateHash` when `rulesVersion` matches |

On load: parse (Zod) → check `formatVersion` → verify `stateHash == hashState(state)` → if `rulesVersion == RULES_VERSION`, optionally run `replay` in a background check (debug builds, tests, and on-demand "Verify game" in Developer options) and compare hashes.

## Sizes

State about 20 to 30 KB; action log about 150 B per action times about 400 actions in a long game = about 60 KB; JSON, optionally compressed with deflate when stored (`CompressionStream` where available). Target under 200 KB per save.

## Encoding rules

- JSON, UTF-8, keys in a canonical order for hashing (hash is computed over `JSON.stringify` of an object with sorted keys).
- No `NaN`, `Infinity`, `undefined`, `Map`, `Set`, or `Date`; numbers are integers or finite floats.
- Binary data (none expected) would be base64.
- Unknown fields are rejected on import to keep the format strict (a lenient mode can be added if needed).

## Export file

File name `<slug>-<yyyymmdd>.hexsave.json` (extension finalised with the brand, Q-01). Content:

```json
{ "kind": "saved-game", "formatVersion": 1, "checksum": "<hash of body>", "body": { ...SavedGame } }
```

Import validates `kind`, `formatVersion`, `checksum`, then the body. A file that contains more than one game (backup of all) uses `kind: "backup"` with an array of bodies.

## Privacy and trust

A save includes every player's hidden cards and the full RNG state; anyone holding it can see the future dice. The UI warns on export. Imported saves are treated as **untrusted input**: schema validation, size cap (2 MB), invariants I-1 to I-12 re-checked, and a refusal if they fail.

## Versioning

| Field | Increments when | Consequence |
|---|---|---|
| `formatVersion` | The save structure changes | Migration function added |
| `rulesVersion` | Rule outcomes change | Old saves resume by state; replay verification disabled and flagged |
| `GameState.schema` | State shape changes | Migration of `state` and `log` |

## Testing and Validation

Round-trip; golden fixtures for every format version stored in `tests/fixtures/saves/`; import fuzzing; replay equals state for simulated games; export/import across platforms.

## Related Documents

[game-recovery](game-recovery.md) · [data-migration](data-migration.md) · [saved-games](../06-application-features/saved-games.md) · [game-state](../03-game-engine/game-state.md)
