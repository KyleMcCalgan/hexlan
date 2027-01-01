# Fog

> **Maturity:** As built v1 (D-129), checked in tests, simulated games and browsers only · **Area:** Engine · **Last reviewed:** 2027-01-01

## Purpose

An optional rule of the board: tiles, numbers or both stay hidden until somebody builds beside them. This is the canonical description of the rule and of what a player may know.

## The rule

| Switch in the rules | `board.fog` | Hidden |
|---|---|---|
| Hidden tiles | `tiles: true` | What a tile gives. Its number shows, unless numbers are hidden too |
| Hidden numbers | `numbers: true` | The number of a tile. What it gives shows, unless tiles are hidden too |

- Off in every preset, and then the field is left out. Older rules and saves are valid as they are.
- **A tile is found when anything is built on one of its corners or sides**: a house in the opening or later, and also a road. It is found for everybody at once and stays open.
- **The tile the robber begins on is open from the start**, as the robber shows that it is a desert. Further deserts on a bigger map are hidden like any tile. With hidden tiles and visible numbers, a tile without a number is a desert, and the app says so.
- The opening is played in fog: the first houses are placed without knowing the land. The second house finds its tiles first and then brings its starting cards.
- **The robber may be put on a hidden tile.** That does not find it, and it blocks the tile as usual. Nobody can be stolen from there, as a tile with a house beside it is never hidden.
- Harbours are never hidden.
- Once somebody has won, the whole island is shown.

## What a player may know

- Which tiles are hidden follows from the pieces alone (`foggedHexes` in `src/engine/fog.ts`), so `GameState` has no new field and the save format did not change.
- `projectFor` gives every seat `seenBoard(state)`: a hidden tile is `terrain: 'unknown'`, a hidden number is `token: null, tokenHidden: true`.
- **The seed would give the island away**, so in fog the view has an empty seed and `START_GAME` comes without one. Only the host has it.
- The event `TILES_FOUND` carries the tiles just found and nothing else.
- In fog the board is part of every update, because it changes during the game ([game-state-synchronisation](../04-networking/game-state-synchronisation.md)).
- The computer opponent sees the same view as a person. For a hidden tile it expects the average of what has not been found yet, from the amounts everybody can read in the rules (`src/bot/know/land.ts`).
- **The host's own phone holds the whole island**, as it holds everybody's cards. The app never shows it.
- A daily island is the same for everybody, so a second try knows what the first one found.

## Maps with fog

A drawn map can carry `fog` ([map-editor](../06-application-features/map-editor.md)). Picking the map switches the same fog on in the rules, and putting it away takes that fog along. The host can still change both switches; what the host has chosen stays when a map comes or goes. It is for the whole map, not for single tiles.

## Simulated games

200 games each of Sharp against Sharp on 2027-01-01, with the rules of the daily island, all invariants checked. No game got stuck and no move was refused.

| | Turns of both, half of the games | nine in ten |
|---|---|---|
| No fog | 57 | 80 |
| Hidden tiles | 60 | 86 |
| Hidden tiles and numbers | 69 | 100 |

## Testing

`src/engine/fog.test.ts`: the rule, and that the views of two games which differ only in what is hidden are equal through whole random games. `tests/session/fog.test.ts`: the same through the messages. `tests/bot/know/land.test.ts`, `tests/protocol/message-size.test.ts` (fog on the biggest map), `tests/e2e/fog.spec.ts` (editor, rules and a game on both boards).

## Related Documents

[configurable-rules](configurable-rules.md) · [game-state](game-state.md) · [robber-rules](robber-rules.md) · [daily-island](../06-application-features/daily-island.md) · [map-editor](../06-application-features/map-editor.md)
