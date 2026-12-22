# Configurable Rules

> **Maturity:** Planning baseline v0.1 · **Area:** Engine · **Phases:** 3, 4 · **Last reviewed:** 2026-12-20

## Purpose

Define the `GameConfig` schema, defaults, validation and extension policy (handoff 6.13).

## Schema

```ts
interface GameConfig {
  schema: 1;
  playerCount: 2 | 3 | 4;
  seatOrderMode: 'lobby' | 'random';          // default 'random'
  board: { layout: 'random' | 'beginner'; balance: 'standard' | 'strict'; harbours: 'frame' };
  victoryTarget: number;                      // 3..20, default 10 (D-074)
  discardLimit: number;                       // 5..12, default 7; the most cards that are safe on a 7
  startingMode: 'standard' | 'fixedHand';     // default standard (setup round 2 yield)
  fixedHand?: Record<Resource, number>;       // only for fixedHand
  friendlyRobber: boolean;                    // default false
  tradeMode: 'standard' | 'bankOnly';         // default standard
  longestRoadMin: number;                     // default 5 (3..8)
  largestArmyMin: number;                     // default 3 (2..6)
  turnTimer: boolean;                         // default true (D-077); kept by the host's session, not the engine
  rollSeconds: number;                        // 3..30, default 7
  turnSeconds: number;                        // 15..300, default 60
  twoPlayer?: TwoPlayerOptions;               // see two-player-rules
  bankShortage: 'standard';                   // reserved; only one implemented
  rulesVersion: number;                       // copied at creation
}
```

## Rules for the schema

1. Validated with Zod at creation, on lobby edits and when loading saves. Unknown keys are rejected, not ignored.
2. Every field has a documented default and range; the UI shows only allowed values.
3. Defaults produce the standard game. A "Standard" preset equals the defaults.
4. **The config is frozen at game start** and saved with the game. Changing it mid-game is not supported.
5. Adding a field: add default, range, a rule test, a UI control (or mark "advanced"), and bump `schema` if old saves need migration ([data-migration](../08-storage-and-data/data-migration.md)).
6. Config is part of the protocol (`LOBBY_UPDATE`, `START_GAME`) so all devices show the same values.
7. Ranges are chosen so no combination can create an impossible game (for example a victory target above what the pieces allow: 10 max points from pieces plus awards etc. is checked by a simulation test that every config in a sampled grid can finish).

## Presets

| Preset | Differences from default |
|---|---|
| Standard | none |
| Quick | victoryTarget 8, `startingMode: fixedHand` (2 each of brick, lumber, wool, grain) |
| Long | victoryTarget 12 |
| Beginner | board layout `beginner`, friendlyRobber on |
| 2-player (experimental) | see [two-player-rules](two-player-rules.md) |

A preset leaves the turn timer as the host has set it (D-077).

## Extension policy

New variants go behind config keys with defaults that preserve current behaviour, never as forks of rule code. Expansions and larger boards require a new `board.radius`/layout and a separate decision (DEFERRED).

## Implementation (S1-M1)

`src/engine/config/`: `gameConfigSchema` (strict, one Zod schema reused by the protocol, ADR-010), `defaultGameConfig`, `applyConfigPatch` (merges a partial edit, keeps dependent fields consistent, re-validates) and `presetConfig`. Additional rules enforced by the schema:

- `fixedHand` is required with `startingMode: 'fixedHand'` and forbidden otherwise; the hand must not be empty and every resource times `playerCount` must fit the bank's 19 (invariant I-1).
- `twoPlayer` is required for 2 players and forbidden otherwise. The `twoPlayer` preset is the **Q-05 working default**: bank-only trading at the ordinary 4:1 rate (3:1 until D-074; still an option) and a victory target of 8 (options A and C of [two-player-rules](two-player-rules.md)); 2-player stays experimental. `neutralSeats` exists in the schema but is not implemented.
- `rulesVersion` is stamped from `RULES_VERSION` when a config is created.

## Testing and Validation

Schema tests (valid, invalid, ranges); a "config grid" simulation (P3-M8) runs each preset and sampled combinations to completion with bots and checks invariants.

## Related Documents

[engine-overview](engine-overview.md) · [lobby-and-player-setup](../06-application-features/lobby-and-player-setup.md) · [lobby-synchronisation](../04-networking/lobby-synchronisation.md)
