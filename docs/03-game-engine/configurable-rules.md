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
  board: { layout: 'random' | 'beginner' | 'custom'; balance: 'standard' | 'strict'; harbours: 'frame';  // balance: default 'strict' (D-122)
           terrainApart?: true;               // off by default (D-122), and then left out
           fog?: { tiles?: true; numbers?: true };   // the whole board; off by default (D-129, fog.md), and then left out. Fog on some tiles is in `map` (D-131)
           map?: GameMap };                   // map only and always with 'custom' (D-084)
  supplies: { bank; roads; settlements; cities; deck };  // how much of everything there is (D-084)
  victoryTarget: number;                      // 3..20, default 10 (D-074); up to 30 with more supplies
  discardLimit: number;                       // 5..12, default 7; the most cards that are safe on a 7
  startingMode: 'standard' | 'fixedHand';     // default standard (setup round 2 yield)
  fixedHand?: Record<Resource, number>;       // only for fixedHand
  friendlyRobber: boolean;                    // default false; true in every preset for 2 players (D-120)
  tradeMode: 'standard' | 'bankOnly';         // default standard
  longestRoadMin: number;                     // default 5 (3..8)
  largestArmyMin: number;                     // default 3 (2..6)
  turnTimer: boolean;                         // default true (D-077); kept by the host's session, not the engine
  rollSeconds: number;                        // 3..30, default 7
  turnSeconds: number;                        // 15..300, default 60
  portRates: { generic: number; specific: number };  // 1..4 each, default 3 and 2 (D-080); specific <= generic <= bank rate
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
| Two players (experimental) | 2 players, victoryTarget 15, discardLimit 9, turnSeconds 30, friendlyRobber on (D-080, D-120; see [two-player-rules](two-player-rules.md)) |
| Busy harbours (`busyPorts`) | portRates 2 (generic) and 1 (specific). With 2 players it also has everything from Two players |

**In every preset** no two equal numbers touch (`board.balance: 'strict'`) and terrain falls anywhere (D-122), and with 2 players the friendly robber is on (D-120).

**A preset sets every rule, the turn timer too** (D-080; before, the timer stayed as it was). What the table does not name goes back to its default, so another preset after Two players gives 60 seconds again. A changed timer therefore also clears the mark on the preset.

**Changing the number of players** (`HostControls.setPlayerCount`): while the rules are still a preset, they become that preset for the new number; Standard and Two players turn into each other, so 2 players get the two-player rules and 3 or 4 the standard ones. Once the host has changed any rule, only the number of players changes. A new lobby opens with Two players.

## Supplies (D-084)

How much of everything there is, for trying out what suits a map. Code: `src/engine/config/supplies.ts`.

| Field | Standard | Range | Meaning |
|---|---|---|---|
| `bank` | 19 | 10 to 60 | Cards of each resource |
| `roads` | 15 | 10 to 50 | Roads for each player |
| `settlements` | 5 | 3 to 15 | Houses for each player |
| `cities` | 4 | 2 to 15 | Cities for each player |
| `deck` | 25 | 15 to 75 | Development cards; the kinds keep the shares of the standard deck |

- **The target stays in reach.** The highest target is what one player can get with all pieces, both awards and every point card, less 2, and never above 30. With the standard supplies that is 20. When the supplies go down, a target above the new limit comes down with them.
- **Fit to this map** (`suggestSupplies`): cards, roads and development cards grow with the number of tiles (tiles / 19); houses and cities with its square root, because they bring the points. Never less than the standard amounts. A starting point only: nobody has playtested it.
- **A map can carry supplies.** Picking it brings them; a map without them brings the standard ones.
- **Presets and the number of players leave the map and the supplies alone.** They belong to the board, not to the way of playing. Only Beginner, which has a board of its own, takes the place of a map and of the supplies that came with it.

## Extension policy

New variants go behind config keys with defaults that preserve current behaviour, never as forks of rule code. Boards of another shape are drawn maps (D-084, [board-generation](board-generation.md#drawn-maps-d-084)). The two expansions are parts of the config of their own, `seas` and `castles` ([ADR-016](../02-architecture/architecture-decisions/adr-016-expansions-as-rule-modules.md)).

## Implementation (S1-M1)

`src/engine/config/`: `gameConfigSchema` (strict, one Zod schema reused by the protocol, ADR-010), `defaultGameConfig`, `applyConfigPatch` (merges a partial edit, keeps dependent fields consistent, re-validates) and `presetConfig`. Additional rules enforced by the schema:

- `fixedHand` is required with `startingMode: 'fixedHand'` and forbidden otherwise; the hand must not be empty and every resource times `playerCount` must fit the bank (`supplies.bank`, invariant I-1).
- `twoPlayer` is required for 2 players and forbidden otherwise. The `twoPlayer` preset holds the owner's rules for two (D-080, [two-player-rules](two-player-rules.md)); 2-player stays experimental. The universal 3:1 bank rate is still an option. `neutralSeats` exists in the schema but is not implemented.
- `portRates`: a harbour is never worse than the bank, nor a specific harbour worse than a generic one. A patch that names a rate outside this is refused. A rate that the patch does not name comes down with the one above it, for example when the host sets the bank to 3:1. The rules screen only offers rates that are allowed.
- `rulesVersion` is stamped from `RULES_VERSION` when a config is created.

## Testing and Validation

Schema tests (valid, invalid, ranges); a "config grid" simulation (P3-M8) runs each preset and sampled combinations to completion with bots and checks invariants.

## Related Documents

[engine-overview](engine-overview.md) · [lobby-and-player-setup](../06-application-features/lobby-and-player-setup.md) · [lobby-synchronisation](../04-networking/lobby-synchronisation.md)
