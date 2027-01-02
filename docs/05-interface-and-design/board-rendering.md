# Board Rendering

> **Maturity:** Planning baseline v0.1 · **Area:** Interface · **Phases:** 4 · **Last reviewed:** 2026-12-27

## Purpose

Decide how the hex board is drawn and hit-tested, and how it scales across phones.

## Which board is shown (DECIDED, D-113)

**The flat board is the default**, in games and in replays. The 3D board is one tap away in the game menu (and on the replay screen), and the device remembers the choice, shared by both (`src/stores/board-store.ts`, `src/platform/board-view.ts`, `localStorage` key `hexlan.board`; where storage is missing or refuses, the choice lasts until the app closes). The splash screen fetches the 3D code ahead of a game only for somebody who chose 3D; it is precached either way. A device that cannot draw 3D shows the flat board without overwriting the choice. The preview in the map editor stays 3D.

## The 3D board (DECIDED, D-063)

The 3D board ([ADR-011](../02-architecture/architecture-decisions/adr-011-3d-board-in-the-app.md)) is for who chooses it; **the flat SVG board described in the rest of this file is what a new player sees**, and also what a device that cannot draw 3D shows. Not tested on a phone yet.

| Topic | How it works |
|---|---|
| Renderer | `src/board3d/`, loaded on demand by `src/ui/game/Board3D.tsx`; `board-data.ts` turns the player's view into plain data for it |
| Framing | The largest board that fits without going under an element marked `data-board-avoid`, ports included. Recalculated when the screen size changes, unless the player moved the camera |
| Camera | Like a map (D-065): one finger moves the board, two pinch to zoom and twist to turn, and dragging both turns or tilts it. Mouse: left button moves, right button turns, wheel zooms. The board cannot be lost off screen, and a button puts the view back once it has moved |
| Boards of any shape (D-084) | Camera limits, default view, depth range and shadows follow the land (`extent.ts`). The closest zoom is the same on every board, so a tile gets as large on 60 tiles as on 19. The shadow map grows with the land up to about 9 million pixels (4 on the standard board); not measured on a phone. Harbour signs with the same picture share one mesh, so 60 tiles need about as many draw calls as 19. On maps above 19 tiles the board also keeps clear of the button that buys a card |
| Phone held upright (D-087) | The camera stands steeper (68 degrees) and the board is framed between the opponents and the foot, again whenever the foot changes its height; the move takes about a quarter of a second. If the player has moved the camera, the middle and the size of the tiles stay, also when the phone is turned |
| Long drawn maps, upright (D-087) | Shown a quarter turned when that makes the tiles at least 15% larger; numbers, harbour signs, houses and the robber are built to face the player. Never the standard island |
| Very small tiles, upright (D-087) | On a drawn map whose tiles are less than 28 px, the first tap flies closer to that place and the second one chooses. The button that puts the view back returns to the whole map |
| Preview of a drawn map | `src/ui/board/MapPreview.tsx`: the same 3D board with a possible draw and nothing built; the flat board when 3D is not available |
| Harbours | Stand where `view.board.harbours` says; their signs show the rates of this game (`config.portRates`, D-080). `src/board3d/Ports.ts` paints a sign once per picture and rate. The flat board, its labels and the board list use `harbourRate` and `harbourName` in `format.ts` |
| Tapping | Legal spots are HTML buttons kept over the picture, small and see-through until pointed at. A tap goes to the nearest one within 44 px; more than 10 px of movement or a second finger is not a tap |
| Tapping a road piece (D-109) | Shows the longest route of the owner's connected roads that includes it (`longestRouteThrough`), on both boards and in any phase: a bright line along the roads (`RouteGlow.tsx`) and their number in a pill, just below the row of the menu when upright and above the turn when sideways. A tap counts within 22 px of the piece, at most half a tile (`road-tap.ts`). A spot where something can be built wins unless the road is clearly nearer; while tiles can be chosen, tiles win; a tap on a number still opens the tile's card. A tap on another road of the route shows that road's own route if it is longer; otherwise a second tap on the route, a tap elsewhere, a preview, a panel or going back takes it away. The replay does not have it |
| Preview | The chosen piece is drawn see-through in the player's colour, on both boards; a city preview replaces the settlement under it. A road's touch area covers its middle part, so a tap at its end means the corner. The card with tick and cross finds the spot by `data-chosen` (`PlaceCallout.tsx`): on screens up to 480 px high it stays at the right above the buttons, on larger ones beside the spot (`callout.ts`) (D-066) |
| New roads, houses and cities | Fall onto their edge or corner, squash and spring back (`drop.ts`; `.plop` in `show.css` on the flat board). `use-placed.ts` decides what is new, so nothing drops when a board first appears or a preview is cancelled (D-070). A small ring of dust shoots out when they land and is gone after half a second (`Dust.ts`, `.puff`; D-071). Roads do the same since D-078 |
| Flat board | Looks like the 3D board since D-094, see below. Moves with one finger or the mouse and zooms with two fingers or the wheel (`FlatSurface.tsx`, `flat-view.ts`); it does not turn (D-070) |
| Lit tiles | An SVG over the picture draws the outline of tiles (`LitHex.tsx`), moved with the camera: the ones that paid out, the robber's, and the ones that can be chosen. They are cut out around houses. Flying cards start from these outlines, on both boards (D-067) |
| Small screens | At 640 x 360 neighbouring corners are closer together than 48 px, so touch areas overlap and the nearest spot wins; zooming in separates them |
| Painted textures (D-091) | Ground, harbour signs and numbers are painted on canvases that are kept for later boards. **Make every such canvas with `src/board3d/paintCanvas.ts`**: it keeps the picture in ordinary memory. Kept on the graphics card, it is lost when the browser's graphics process dies, and the tiles turn black. `tests/e2e/graphics-loss.spec.ts` crashes that process on purpose; it needs a real graphics card and skips without one |
| Fallback | No WebGL, a failed load, or a lost graphics context that does not return within 4 s |

## The sea, ships and the pirate (IMPLEMENTED, [ADR-016](../02-architecture/architecture-decisions/adr-016-expansions-as-rule-modules.md))

Only games with the Seas rules have any of this. Without `view.board.sea` neither board draws water, and both look exactly as before. Not tested on a phone yet.

| Topic | How it works |
|---|---|
| Sea spaces | `view.board.sea`. A light panel with a thin rim for each (`SeaSpaces.tsx`; `Sea.ts` in 3D, which also paints shallows and foam round every island). They count for the frame, the camera limits, the quarter turn and the first tap that comes closer, as land does |
| Ships | On an open edge they lie on it. Beside land they lie 0.2 of a tile out to sea (`SHIP_OFF`, the same number in `src/ui/board/sea.ts` and `src/board3d/layout.ts`; a test compares the two), so a road and a ship can be offered on the same coast and the nearer one counts. The bow points to the right of the screen, or up; the sail always faces the reader |
| Moving a ship | `carried` is the edge of the ship in the hand: it is lifted there, and becomes faint once another place is chosen, where the preview stands |
| Pirate | `view.pirateHex`, `heldPirate` and a chosen `pirate` spot work as for the robber. It moves aside for a harbour sign. The robber and the pirate may both be off the board (null) |
| Spots | `shipSpots` and `pirateSpots` in `targets.ts` turn the hints into spots; the screen passes the text of their labels. `Board`, `FlatBoard` and `Board3D` take the kinds of pieces as a type (`BoardProps<P>` in `board-props.ts`), so a screen without the sea need not know of them. Tiles for the robber and spaces for the pirate can be offered together |
| Colours of owners | `ownerLook` in `owner-look.ts` is the one place that says what an owner's pieces look like. A seat where nobody sits is a neutral colour: one of two muted paints, as far as possible from the players' own, with one light band or two |
| Gold tile | Dark plum rock with a bright stream of gold: told from grain by its darkness, also without colours |
| Route | The glow bends out to the ships of the route |

**The stage** (`tools/board-stage/`) shows the real game screen, or a board with chosen spots, over a prepared game: start the development server and open `/tools/board-stage/index.html`, or take pictures with `node tools/board-stage/shoot.mjs orders.json folder`. It is in no build.

## SVG board (the default, D-113)

The board has 19 hexes, 54 vertex spots, 72 edge spots and a few dozen pieces. That is a few hundred SVG elements, well within what mobile browsers handle at 60 fps when only transforms are animated.

| Option | Pros | Cons | Verdict |
|---|---|---|---|
| **SVG (inline)** | Crisp at any zoom; DOM events; CSS styling and patterns; accessible names; small | Many nodes if overdone | **Chosen** |
| Canvas 2D | Fast for thousands of objects | Manual hit-testing, no accessibility, blurry unless scaled carefully | Not needed |
| WebGL / PixiJS | Effects, particles | Weight, complexity, iOS memory | Not needed |
| HTML/CSS grid | Easy for hexes with clip-path | Poor for vertices/edges | No |

This table is the original reasoning. The owner later chose the 3D look over it (D-063).

## Coordinate mapping

Pointy-top hexes with size `s` (centre-to-corner). For hex `(q, r)`:

```text
x = s * sqrt(3) * (q + r / 2)
y = s * 1.5 * r
corner k (0..5, starting at N, clockwise): angle = -90deg + 60deg * k
```

Vertices and edges are positioned from the corner geometry of any hex that owns them using the canonical IDs in [board-representation](../03-game-engine/board-representation.md). The renderer computes positions once per board and caches them.

The view box is the bounding box of the land and the harbours; one element around the SVG gets the pan and zoom transform.

## Layers (back to front, D-094)

1. The sea spaces, then shallow water and a strip of sand around the land.
2. Tiles: pictures of our own 3D tiles, back to front, so that trees stand in front of what lies behind them.
3. Number tokens, drawn as cream cards with dots.
4. Harbours: a picture of the dock for each of the twelve directions, with the sign drawn on it.
5. Lit tiles, the route through a tapped road, then ships, roads, houses and cities, then the robber and the pirate.
6. The spots that can be tapped, and the preview.

**The pictures** are small WebP files in `src/ui/board/pictures/`: seven tiles and the fog in two sets (as they stand, and for a board shown a quarter turned), twelve docks, the robber and the pirate. They are taken from the models by `node tools/make-tile-pictures.mjs`. **Run it by hand whenever a model in `src/board3d/models` or a painted ground changes**; a build never does. It draws in software, so it gives the same files again.

**Houses, cities, roads and ships** are SVG (`src/ui/board/PieceShapes.tsx`), shaded from one colour, so they take any player's colour (D-090). The colour picker shows them too.

**Framing** follows the 3D board: as large as fits between the elements marked `data-board-avoid` (`flat-geometry.ts`), a long drawn map a quarter turned when the phone is upright, and a first tap that comes closer when tiles are tiny (`tiny-tiles.ts` holds the limits for both boards). Where two harbours face the same small water, their docks move towards their own shore until the signs are apart.

## Hit testing

- Only spots that are legal now are drawn. A tap on or near one counts for the nearest spot within 22 px; a tap on a tile's number means the tile. Road pieces: see the table above.
- Each spot is a button with a label, reached with Tab and pressed with Enter, and carries `data-spot` with the canonical id.

## Accessibility of the board

The SVG has a text equivalent: a **board list** view (toggle) listing hexes as "Forest 8, Fields 5 ..." and a list of your legal actions; focusable legal targets can be reached with Tab and activated with Enter. Tooltips are available on long press.

## Performance rules

- Re-render only changed layers (memoised by piece arrays); the board is not re-created on every update.
- Animate with transforms/opacity only; avoid filters (blur, drop-shadow) on many elements.
- `will-change: transform` only on the pan/zoom group.
- Measure: first board render under 100 ms on the reference mid-range device, interaction frame time under 16 ms.

## Testing and Validation

Snapshot tests of the geometry (positions for the 19 hexes, 54 vertices, 72 edges within a tolerance), hit-test unit tests (tap at known coordinates returns expected IDs), visual regression for three zoom levels, performance trace in P4-M3.

## Related Documents

[interaction-and-animation](interaction-and-animation.md) · [visual-direction](visual-direction.md) · [game-board-and-player-info](../06-application-features/game-board-and-player-info.md)
