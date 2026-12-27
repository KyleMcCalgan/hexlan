# Saved Game Format

> **Maturity:** Planning baseline v0.1 · **Area:** Storage · **Phases:** 3, 5 · **Last reviewed:** 2026-12-20

> **Built differently in places, see [As built](#as-built-d-082) (D-082).** The rest of this page is the original plan.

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

## As built (D-082)

`src/session/saved-game.ts` holds the format and `src/engine/state-schema.ts` the strict schema of `GameState`. Tests: `tests/session/saved-game.test.ts`, with a property test that saves and loads random games at many points and compares them with the same games played without a stop.

```ts
interface SavedGame {
  formatVersion: 4;              // 1 before D-096: without `log`; 2 before D-111: without `badges`; 3 before D-116: without `times`
  rulesVersion: number;
  appVersion: string;            // for a bug report only
  gameId: string;                // the same in the record of the finished game
  lobby: LobbyState;             // session id, seats with names, shapes, optional paints (D-090) and player ids, rules
  tokens: { [seat]: string };    // every client's seat token
  state: GameState;              // everything, with the deck and the dice to come
  stats: StatsLog;               // the running totals for the summary
  playedMs: number;              // time played, pauses not counted
  turnLeftMs: number | null;     // what was left of the turn timer
  log?: { players: SeatSetup[]; moves: [SeatId, Action][] };  // the moves so far, for the replay (D-096)
  badges?: BadgeLog;             // what the badges need to know so far (D-111)
  times?: TimesLog;              // how long each player took so far (D-116)
}
```

It is stored as JSON text in a `StoredSave { key, gameId, savedAt, stateVersion, payload, hash }`, where `hash` is the engine's hash of the text. A save is about 6 to 12 KB, and since D-096 about 60 bytes more for every move played. It contains all hands and all seat tokens, so **it never leaves the host's device**.

On load: the hash, then both versions, then the strict schema, which also runs `checkInvariants` and checks that seats, tokens and state belong together, and that nobody has won.

**Format 1 still opens** (D-096): it has no moves, so that game is played on as usual and gets no replay at the end. So do **formats 2 and 3**: a game from format 2 counts for no badge, and neither shows at the end how long the players took.

**Another `rulesVersion`, or a `formatVersion` this app does not know, is refused** with a message on the card. The plan was to go on by state. We refuse because the rules would change in the middle of a game and the strict schema of the rule options may no longer fit. If a later version should carry old games over, it needs a migration and a test for that step. So an update with new rules ends the unfinished games: finish them first.

Left out for now, because nothing uses it: a name for the save, export and import files, compression, `createdAt`, and the list of past events. After a resume the log on the screen therefore starts empty.

## Related Documents

[game-recovery](game-recovery.md) · [data-migration](data-migration.md) · [saved-games](../06-application-features/saved-games.md) · [game-state](../03-game-engine/game-state.md)
