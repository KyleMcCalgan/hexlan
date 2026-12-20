# Board 3D prototype

A standalone prototype for a stylised, low-poly 3D board (a small floating island in an ocean).
It is **not** part of the app, its tests, its lint or its CI, and nothing from here is published to
GitHub Pages. The design notes, budgets and the decision path to adopting it are in
[docs/05-interface-and-design/board-3d-prototype.md](../../docs/05-interface-and-design/board-3d-prototype.md).

## Run it

```text
cd prototypes/board-3d
npm install
npm run dev          # opens a LAN-visible dev server; open it on a phone to test touch
npm run build        # typecheck and production build into dist/
```

Add `?debug` to the URL for an fps counter and to see which terrains use real models.

Controls: one finger or left mouse rotates, two fingers or the wheel zoom, right mouse or two-finger
drag pans. **Reset view** re-frames the board. **Quality** switches shadows and pixel ratio.

## Status

Greybox only: simple stand-in shapes for terrain decorations, pieces and harbours. The layout, camera,
number tokens, island and ocean are real. Terrain GLBs are picked up automatically when present, see
the TODO below.

## Layout

```text
src/board/                the reusable renderer; knows nothing about game rules or the app
  layout.ts               pure hex maths and the BoardTile / Piece / Harbour data types
  BoardScene.ts           builds the scene from plain data, owns the render loop
  TerrainRenderer.ts      loads assets/terrain/<terrain>.glb, falls back to greybox
  NumberToken.ts          hexagonal brass medallion, numeral and dots on separate bands
  Pieces.ts               camps, towns, roads, harbour piers (greybox)
  IslandEnvironment.ts    island layers and animated ocean
  BoardCamera.ts          orbit / zoom / pan with limits, frames portrait and landscape
  palette.ts              colours (our own, not another game's)
src/main.ts               prototype page only (buttons, debug); not part of the reusable code
public/assets/            terrain/ environment/ tokens/ pieces/  (GLBs go here)
scripts/blender/          Blender Python scripts (to come)
scripts/export/           GLB optimisation scripts (to come)
```

The game would import `src/board/*` and ship `public/assets/*`; it would never import `main.ts`.

## TODO: Blender modelling session (next session, on the machine with Blender)

1. Check `blender --version` works from a terminal (Blender on PATH) and `node --version` is 22 or newer.
2. Clone this repo there, `git switch prototype/board-3d` (or main once merged), then `npm install` here.
3. Get the Blender workflow skill, MIT licensed: <https://github.com/czlonkowski/blender-web-3d-skill>.
   It was reviewed on 2026-12-20 at commit `858762f` (Markdown, Blender scripts and a Vite viewer
   template; no hooks or commands; its viewer loads Google Fonts from a CDN, which must be removed).
   Use it by reading `SKILL.md`, or install it with `/plugin marketplace add czlonkowski/blender-web-3d-skill`
   then `/plugin install blender-web-3d@blender-web-3d` (typed by you in Claude Code).
4. Model six terrain tiles as GLB into `public/assets/terrain/`, named `timber.glb`, `fleece.glb`,
   `grain.glb`, `clay.glb`, `stone.glb`, `barren.glb`. Contract for each file:
   - origin at the tile centre on the ground, +y up, hex circumradius 1 with a vertex pointing along +z;
   - total height about 0.66 (the number token sits at y = 0.66);
   - **keep a flat clear area of radius 0.45 at the centre** so nothing overlaps or clips the token;
   - 2,500 triangles or fewer, textures 512 px or smaller, shared materials.
5. Then number-token, camp, town, road and harbour models, and a sculpted island with rocky edges to
   replace the stacked-hexagon base. Keep names meaningful (names are the contract with the code).
6. Optimise (gltf-transform with meshopt), keep the whole terrain set under about 600 KB gzipped.
7. Work iteratively: render, look, refine, and keep screenshots of each step.
8. Test on a real phone (Galaxy S22, iPhone 13) and record the frame rate.

## Identity rules for the assets

Keep what is stylistic: low-poly miniature diorama, layered rocky island edges, soft light, small
environmental details. Do **not** reproduce the reference game's identity: its resource-to-colour mapping
and icons, cream round number discs with dots, the 2:1 and 3:1 flag harbours, the cactus desert.
(AGENTS.md rule 5; D-031, D-049.)
