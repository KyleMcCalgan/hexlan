# Fog

> **Maturity:** As built v2 (D-129, D-131), checked in tests, simulated games and browsers only · **Area:** Engine · **Last reviewed:** 2027-01-02

## Purpose

An optional rule of the board: tiles, numbers or both stay hidden until somebody builds beside them. This is the canonical description of the rule and of what a player may know.

## The rule

Two switches in the rules hide the **whole board**:

| Switch in the rules | `board.fog` | Hidden |
|---|---|---|
| Hidden tiles | `tiles: true` | What a tile gives. Its number shows, unless numbers are hidden too |
| Hidden numbers | `numbers: true` | The number of a tile. What it gives shows, unless tiles are hidden too |

A drawn map can have fog on **some of its tiles** as well: see [Maps with fog](#maps-with-fog).

- Off in every preset, and then the field is left out. Older rules and saves are valid as they are.
- **A tile is found when anything is built on one of its corners or sides**: a house in the opening or later, and also a road. It is found for everybody at once and stays open.
- **The tile the robber begins on is open from the start**, as the robber shows that it is a desert. Further deserts on a bigger map are hidden like any tile. With hidden tiles and visible numbers, a tile without a number is a desert, and the app says so.
- The opening is played in fog: the first houses are placed without knowing the land. The second house finds its tiles first and then brings its starting cards.
- **The robber may be put on a hidden tile.** That does not find it, and it blocks the tile as usual. Nobody can be stolen from there, as a tile with a house beside it is never hidden.
- Harbours are never hidden.
- Once somebody has won, the whole island is shown.

## What a player may know

- Which tiles are hidden follows from the rules, the map and the pieces alone (`foggedHexes` in `src/engine/fog.ts`), so `GameState` has no new field and the save format did not change.
- `projectFor` gives every seat `seenBoard(state)`: a hidden tile is `terrain: 'unknown'`, a hidden number is `token: null, tokenHidden: true`.
- **The seed would give the island away**, so in fog the view has an empty seed and `START_GAME` comes without one. Only the host has it.
- The event `TILES_FOUND` carries the tiles just found and nothing else.
- In fog the board is part of every update, because it changes during the game ([game-state-synchronisation](../04-networking/game-state-synchronisation.md)).
- The computer opponent sees the same view as a person. For a hidden tile it expects the average of what has not been found yet, from the amounts everybody can read in the rules (`src/bot/know/land.ts`).
- **The host's own phone holds the whole island**, as it holds everybody's cards. The app never shows it.
- A daily island is the same for everybody, so a second try knows what the first one found.

## Maps with fog

A drawn map names the tiles that begin in fog, painted in the [map-editor](../06-application-features/map-editor.md) (D-131):

- `fogged` is the list of tiles, and `fog` says what those hide: tiles, numbers or both, the same for all of them. Neither is there without the other, but for the older maps below.
- This fog **belongs to the map**. Picking the map leaves both switches in the rules as they are, off at first, and a line above them says how many tiles of the map lie in fog.
- **The switches still hide the whole board.** What the map hides and what the rules hide add up. The fog of a map cannot be switched off in the rules; its owner clears it in the editor.
- When the robber's first desert falls on a tile of the list, that tile is open, as always.
- **Maps from 0.12.0** have `fog` without a list, for the whole map. They play as before: picking one switches that fog on in the rules, and putting it away takes it along. The editor shows such a map with every tile in fog and stores the list from then on.

## Simulated games

200 games each of Sharp against Sharp on 2027-01-01, with the rules of the daily island, all invariants checked. No game got stuck and no move was refused.

| | Turns of both, half of the games | nine in ten |
|---|---|---|
| No fog | 57 | 80 |
| Hidden tiles | 60 | 86 |
| Hidden tiles and numbers | 69 | 100 |

## Testing

`src/engine/fog.test.ts`: the rule, on the whole board and on part of a map, and that the views of two games which differ only in what is hidden are equal through whole random games. `tests/session/fog.test.ts`: the same through the messages. `tests/bot/know/land.test.ts`, `tests/protocol/message-size.test.ts` (fog on the biggest map), `tests/e2e/fog.spec.ts` (editor, rules and a game on both boards).

## Related Documents

[configurable-rules](configurable-rules.md) · [game-state](game-state.md) · [robber-rules](robber-rules.md) · [daily-island](../06-application-features/daily-island.md) · [map-editor](../06-application-features/map-editor.md)
