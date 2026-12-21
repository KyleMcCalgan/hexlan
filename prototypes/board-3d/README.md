# Board 3D prototype

A standalone prototype for a stylised, low-poly 3D board (a small floating island in an ocean).
It is **not** part of the app, its tests, its lint or its CI, and nothing from here is published to
GitHub Pages. The design notes, budgets and the decision path to adopting it are in
[docs/05-interface-and-design/board-3d-prototype.md](../../docs/05-interface-and-design/board-3d-prototype.md).

![Final board](../../docs/05-interface-and-design/board-3d/board-desktop.jpg)

## Run it

```text
cd prototypes/board-3d
npm install
npm run dev          # opens a LAN-visible dev server; open it on a phone to test touch
npm run build        # typecheck and production build into dist/
```

Add `?debug` to the URL for a readout of fps, draw calls, triangles and which parts use real models.

Controls: one finger or left mouse rotates, two fingers or the wheel zoom, right mouse or two-finger
drag pans. **Reset view** re-frames the board. **Quality** switches shadows and pixel ratio.

## Status

All models are real and wired in: six terrains, number token, camp / town / road in four seat colours,
harbour pier and lantern, and a sculpted island with sea rocks. Every one still has a greybox fallback
(delete a file from `public/assets/` and the code-made stand-in is used). The shipped GLBs are committed,
so you do not need Blender to run the prototype.

## Regenerate the models (needs Blender 4.2 or newer; 5.1 tested, and Node 22+)

```text
npm run models                      # Blender scripts -> build/raw -> optimise -> public/assets
npm run models -- --only terrain    # one group: terrain, tokens, pieces, harbour, environment
npm run models -- --render          # also write preview renders to build/renders (EEVEE, game lighting)
npm run models:optimize             # only the optimise step (build/raw -> public/assets)
```

Blender is found through `$BLENDER`, then `PATH`, then the usual install folders. The terrain build fails if
a tile breaks the contract below (footprint, token clearance, corner clearance, triangle budget). Working
files, raw exports and renders go to `build/` and `screenshots/`, which are git-ignored.

## Layout

```text
src/board/                the reusable renderer; knows nothing about game rules or the app
  layout.ts               pure hex maths and the BoardTile / Piece / Harbour data types
  assets.ts               one GLTFLoader (bundled meshopt decoder, no CDN); missing file -> null -> greybox
  BoardScene.ts           builds the scene from plain data, owns the render loop and lights
  TerrainRenderer.ts      instanced tiles from assets/terrain/*.glb, greybox fallback
  NumberToken.ts          token rims instanced, all faces merged with a numeral atlas painted on a canvas
  Pieces.ts               camps, towns, roads, piers and lanterns, instanced per kind and seat
  IslandEnvironment.ts    island, rocks, foam and the GPU-animated sea
  BoardCamera.ts          orbit / zoom / pan with limits, frames portrait and landscape
  palette.ts              colours (our own, not another game's)
src/main.ts               prototype page only (buttons, debug); not part of the reusable code
public/assets/            terrain/ tokens/ pieces/ harbour/ environment/   (the shipped GLBs)
scripts/blender/          lib.py (builder, validation, preview rig), palette.py, terrain.py, tokens.py,
                          pieces.py, harbour.py, environment.py
scripts/export/           build-models.mjs (runs it all), optimize.mjs (gltf-transform + meshopt)
```

The game would import `src/board/*` and ship `public/assets/*`; it would never import `main.ts`.

## The asset contract

Terrain tiles (`assets/terrain/<terrain>.glb`):

- origin at the tile centre on the ground, +Y up, hexagon circumradius 1 with a vertex along +Z;
- flat centre plateau at y = 0.66 (the token sits there) and **nothing above it within radius 0.45**;
- every decoration inside the hex, at least 0.066 from an edge (roads) and 0.27 from a corner (towns);
- 2,500 triangles or fewer (the six tiles are 530 to 920), no textures, no emissive;
- the tall forms are on the back half (Blender +Y), the front half stays low, so a tall form never hides the
  token from the default camera. The renderer turns tiles by -60, 0 or +60 degrees for variety.

Other models: `Token_Rim` and `Token_Face` (unit size, face has UVs); `Seat_Colour` material and `Finial_0..3`
meshes on pieces (the renderer swaps the colour and keeps one finial per seat); pier runs +X from its inner
end with the deck top at y = 0; island nodes `Island_*` with `Island_Foam` translucent; rocks have their
origin at the waterline. Names are the contract between model and code.

Budget: terrain set 58 KB gzipped, everything about 135 KB (target was 600 KB for the terrain set).

## Identity rules for the assets

Keep what is stylistic: low-poly miniature diorama, layered rocky island edges, soft light, small
environmental details. Do **not** reproduce the reference game's identity: its resource-to-colour mapping
and icons, cream round number discs, the 2:1 and 3:1 flag harbours, the cactus desert.
(AGENTS.md rule 5; D-031, D-049.) Our own: Timber (conifers), Fleece (wool puffs and a shepherd's crook),
Grain (crop rows and stooks), Clay (terraced terracotta strata), Stone (violet crystals), Barren (crescent
dunes and a standing stone); hexagonal brass tokens; lantern piers.

## Still to do

1. Test on a real phone (Galaxy S22, iPhone 13): frame rate, memory and heat over a long session.
2. A second variant per terrain, if repetition (four timber tiles) bothers the owner.
3. The ADR and budgets work listed in the design doc before any adoption.
