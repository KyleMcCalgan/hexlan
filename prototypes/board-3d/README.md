# Board 3D prototype

A standalone prototype for a stylised, low-poly 3D board on a plain blue background.
The renderer and its models were adopted by the app (D-063, ADR-011) and now live in `src/board3d/` at the root of the
repository; this page uses them from there. The rest of this folder (test page, viewer, Blender scripts) is **not** part
of the app, its tests, its lint or its CI, and nothing from here is published to GitHub Pages. The design notes, budgets and the decision path to adopting it are in
[docs/05-interface-and-design/board-3d-prototype.md](../../docs/05-interface-and-design/board-3d-prototype.md).

![Final board](../../docs/05-interface-and-design/board-3d/board-desktop.jpg)

## Run it

```text
npm install          # in the repository root first: three.js comes from there
cd prototypes/board-3d
npm install
npm run dev          # opens a LAN-visible dev server; open it on a phone to test touch
npm run build        # typecheck and production build into dist/
```

Add `?debug` to the URL for a readout of fps, draw calls, triangles and which parts use real models.

Controls: one finger or left mouse moves the board, two fingers pinch to zoom and twist to turn, right mouse turns and
tilts, the wheel zooms. **Reset view** re-frames the board. **Mode** switches between
Detailed (shadows, full sharpness) and Fast (no shadows, fewer pixels). The board is only redrawn when something changes;
call `BoardScene.invalidate()` after changing its scene. `?debug` redraws all the time, to measure.

## Status

All models are real and wired in: six terrains, number token, house / city / road in four seat colours, robber and
trading ports (D-062). Most have a greybox fallback (delete a file from `src/board3d/models/` and the code-made stand-in is
used). You do not need Blender to run the prototype. The picture above still shows the first board.

The first board's island, sea rocks, brass token, pier and lantern are no longer shown. Their files and scripts
(`terrain.py`, `tokens.py`, `pieces.py`, `harbour.py`, `environment.py`, `IslandEnvironment.ts`) are kept for now.

## Regenerate the models (needs Blender 4.2 or newer; 5.1 tested, and Node 22+)

```text
npm run models                      # Blender scripts -> build/pilot/raw -> optimise -> src/board3d/models
npm run models -- --only terrain    # one group: terrain, or pieces (tokens, pieces and ports)
npm run models -- --render          # also write preview renders of the tiles to build/pilot/renders
npm run models:optimize             # only the optimise step (build/pilot/raw/contract -> src/board3d/models)
```

Blender is found through `$BLENDER`, then `PATH`, then the usual install folders. The terrain build fails if
a tile breaks the contract below (footprint, token clearance, corner clearance, triangle budget). Working
files, raw exports and renders go to `build/` and `screenshots/`, which are git-ignored.

## Look at the models without a server

```text
node scripts/viewer/build.mjs      # -> build/pilot/view/tiles.html and board.html, open with a double click
```

The models follow the owner's reference images, which are kept out of this public repository (`references/`). The ground patterns are painted at runtime by
`src/board3d/GroundPattern.ts` (the desert's ripples are modelled), and the port signs by `src/board3d/Ports.ts`.

## Layout

```text
../../src/board3d/        the renderer, shared with the app; knows nothing about game rules
  models/                 the shipped GLBs: terrain/ tokens/ pieces/ harbour/
  models.ts               finds a bundled model by name
  framing.ts              fits the board into the space the controls leave free
  layout.ts               pure hex maths and the BoardTile / Piece / Harbour data types
  assets.ts               one GLTFLoader (bundled meshopt decoder, no CDN); missing file -> null -> greybox
  BoardScene.ts           builds the scene from plain data, owns the render loop and lights
  TerrainRenderer.ts      instanced tiles from assets/terrain/*.glb, greybox fallback
  NumberToken.ts          token rims instanced, all faces merged with a numeral atlas painted on a canvas
  GroundPattern.ts        painted ground of the tiles
  Pieces.ts               camps, towns, roads and ports, instanced per kind and seat; the robber
  Ports.ts                where a port stands, and its painted sign
  BoardCamera.ts          orbit / zoom / pan with limits, frames portrait and landscape
  palette.ts              colours (our own, not another game's)
src/main.ts               prototype page only (buttons, debug)
src/sample-board.ts       the board it shows
src/IslandEnvironment.ts  the first board's island, no longer shown
public/assets/            models of the first board, no longer shown
scripts/blender/          lib.py (builder, validation, preview rig), palette.py, terrain.py, tokens.py,
                          pieces.py, harbour.py, environment.py
scripts/export/           build-models.mjs (runs it all), optimize.mjs (gltf-transform + meshopt)
```


## The asset contract

Terrain tiles (`models/terrain/<terrain>.glb`):

- origin at the tile centre on the ground, +Y up, hexagon circumradius 1 with a vertex along +Z;
- flat centre plateau at y = 0.66 (the token sits there) and **nothing above it within radius 0.45**;
- every decoration inside the hex, at least 0.066 from an edge (roads) and 0.27 from a corner (towns);
- 2,500 triangles or fewer (the six tiles are 826 to 2,488), no texture files, no emissive;
- the tall forms are on the back half (Blender +Y), the front half stays low, so a tall form never hides the
  token from the default camera. The renderer turns tiles by -60, 0 or +60 degrees for variety.

Other models: `Token_Rim` and `Token_Face` (unit size, face has UVs); `Seat_Colour` material on pieces (the renderer swaps
the colour); the port's origin is the middle of the tile edge at the tile's underside, +X out to sea; island nodes `Island_*` with `Island_Foam` translucent; rocks have their
origin at the waterline. Names are the contract between model and code.

Budget: terrain set 57 KB gzipped, tokens, pieces and ports 23 KB (target was 600 KB for the terrain set).

## Identity rules for the assets

Keep what is stylistic: low-poly miniature diorama, layered rocky island edges, soft light, small
environmental details. Do **not** reproduce the reference game's identity: its resource-to-colour mapping
and icons, cream round number discs, the 2:1 and 3:1 flag harbours, the cactus desert.
(AGENTS.md rule 5; D-031, D-049.) Our own: hedged pasture, bales and bundles in the grain, terraced clay, a mine in the
stone, a rippled empty desert; white number cards with bars; timber docks with a hexagonal sign and our own pictures.

## Still to do

1. Test on a real phone (Galaxy S22, iPhone 13): frame rate, memory and heat over a long session.
2. A second variant per terrain, if repetition (four timber tiles) bothers the owner.
3. A cue besides colour for the seats (D-061).
