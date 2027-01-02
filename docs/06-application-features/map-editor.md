# Map Editor and Own Maps

> **Maturity:** As built v1 (D-084) · **Area:** Features · **Last reviewed:** 2027-01-02

## Purpose

Players draw their own islands, keep them on the phone and play on them. A map is **only a shape**: the land, the places for harbours and the tiles in fog. Terrain, numbers and kinds of harbour are drawn anew for every game, so a map never gets stale ([board-generation](../03-game-engine/board-generation.md#drawn-maps-d-084)). Not yet tried on a device.

## What a map holds

`GameMap` in `src/engine/board/map.ts`, at most about 1.5 KB:

| Field | Meaning |
|---|---|
| `id` | Random, made once; the same on every phone that keeps the map |
| `name`, `tags` | Up to 40 characters; up to 8 tags of 20 characters. "Big" and "big" are the same tag |
| `author` | The name of who has drawn it, as it was then |
| `tiles` | 10 to 60 hexes, at most 15 rows and 15 columns |
| `ports` | Up to 30 sides of the coast |
| `supplies` | Optional: amounts that suit this map ([configurable-rules](../03-game-engine/configurable-rules.md#supplies-d-084)) |
| `fogged` | Optional: the tiles that begin in fog ([fog](../03-game-engine/fog.md#maps-with-fog), D-131) |
| `fog` | What those hide: the tile, its number or both (D-129). Without `fogged`, in maps from 0.12.0, it is for the whole map |

Land in several pieces and lakes are allowed. **Nobody can cross between islands:** a player builds on where their first two houses stand, as in two separate corners of an ordinary game.

## Drawing (`MapEditorScreen`, `src/ui/maps/editor/`)

- **Land:** a tap or a drag adds land; a stroke that begins on land takes it away. Drawing stops at 60 tiles or 15 rows and columns and says why.
- **Harbours:** free places show a plus. **Add some for me** fills up evenly, about as many for the coast as on the standard island, never on the shore of a lake. A harbour that no longer fits after a change of the land disappears; undo brings it back.
- **Moving:** two fingers always move and zoom, and take back a stroke that had begun. One finger does it in Harbours and Move.
- **Shapes** to start from, among them the empty sea, which is also the way to clear the map. Undo and redo cover everything.
- **Fog** is a tool like Land (D-131): a tap or a drag over land puts it in fog, a stroke that begins on fog clears it. The bar says what fog hides on this map: tiles, numbers or both. Fog goes with its land, and undo covers it. In the preview, **Look below** lifts it. To hide the whole board, use the switches in the rules.
- **The bar** counts tiles and harbours, and says how many tiles of each terrain a game will get ("7–8" when the draw decides). It warns when there is little room for the players; that does not stop anybody.
- **Preview** shows a possible game in 3D, and **Shuffle** draws another one.
- **Save** needs two taps: the name is filled in. The shape is moved to the middle before it is stored.
- A drawing left without saving is still there on coming back, until the app closes.

## My maps (`MapsScreen`, `src/ui/maps/`)

Opened from Home. Cards with a picture, size, tags, how often the map was played, and a star. Search, tags (a map must have all that are lit), favourites, and three orders. In the details, name and tags are stored as they are typed; Edit, Copy, Remove (with Undo). **Play this map** picks the map for the open lobby, or opens a lobby on it when there is no game (D-085).

## Playing

The lobby has a **Map** row with the picture and name of the map, seen by all players. The host taps it to pick a map or the standard island (D-085); Board layout in the rules does the same. The map and its supplies travel with the rules, so the others need nothing.

**Keeping the map of a game:** every player has **Save this map** in the menu during the game and on the winner screen. It says when the map is there already, which goes by the shape and the fog. A copy is the player's own: changing it does not change the other one. When a map with the same id but another shape is there, both stay.

The finished game keeps only the id and name of its map, for counting how often it was played.

## Testing

`src/engine/board/map.test.ts`, `tests/stores/map-store.test.ts`, `tests/ui/map-editor*.test.ts`, `tests/ui/maps.test.ts`; in the browser `map-editor.spec.ts`, `maps.spec.ts` and `map-flow.spec.ts` (from the first line to a resumed game).

## Not built

Codes to share a map outside a game, ships and special tiles. Maps are only on the phone and are gone when its storage is emptied.

## Related Documents

[board-generation](../03-game-engine/board-generation.md) · [configurable-rules](../03-game-engine/configurable-rules.md) · [indexeddb-schema](../08-storage-and-data/indexeddb-schema.md) · [board-rendering](../05-interface-and-design/board-rendering.md)
