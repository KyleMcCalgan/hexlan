# Board 3D Prototype

> **Maturity:** Planning baseline v0.1 · **Area:** Interface · **Phases:** 4 (exploration) · **Last reviewed:** 2026-12-21

## Purpose

Record the exploration of a stylised 3D board (a low-poly miniature island in an ocean) as an alternative to the SVG board in [board-rendering](board-rendering.md), how the prototype stays independent of the app, and what must be decided before it could be adopted.

## Status

**Adopted in the app on 2026-12-22** (D-063, [ADR-011](../02-architecture/architecture-decisions/adr-011-3d-board-in-the-app.md)): the renderer and its models now live in `src/board3d/` and the prototype uses them from there. This file keeps the history; the app's behaviour is described in [board-rendering](board-rendering.md). Still open from the list below: the real-device test (3) and a seat cue besides colour (4).

Before that, INVESTIGATING (D-047). The owner did not like the first 2D look and supplied a 3D mockup direction. A standalone prototype exists in `prototypes/board-3d/` with real Blender-made models for every part (D-050): terrain, tokens, pieces, harbour piers, a sculpted island and sea rocks. Greybox fallbacks remain. Not yet tested on a physical phone.

## Independence and reuse

| Concern | How it is handled |
|---|---|
| App, root lint, tests, CI, Pages | Untouched: the prototype has its own `package.json`, is excluded from root ESLint, is not in any tsconfig reference, and is not built by the Pages workflow |
| Bundle budgets | Not affected today. Three.js is about 165 KB gzip on its own in the prototype build, against a 250 KB JS budget for the whole app |
| Reuse | The renderer (now `src/board3d/`) takes plain data (`BoardTile`, `Piece`, `Harbour`) and knows nothing of the engine, session or UI. Its GLBs are in `src/board3d/models/`; `main.ts` stays in the prototype |
| Fallback | The SVG board stays the default. The 3D renderer would be an optional, lazily loaded view |

## What the prototype demonstrates so far

![Desktop view](board-3d/board-desktop.jpg)

- Board built from plain data (`BoardTile`, `Piece`, `Harbour`) positioned from axial coordinates.
- Six terrains, each recognisable by silhouette and not only colour: conifers, wool puffs with a crook, crop rows with stooks, terraced terracotta strata, violet crystals, crescent dunes with a standing stone.
- Number tokens as hexagonal brass medallions, with the numeral and the probability dots on separate bands so they cannot overlap (the 2D version's defect). Painted at runtime, no font file.
- Camps (tents) and towns (hall with tower) and roads in four seat colours, with a different finial shape per seat.
- **Changed on 2026-12-22 (D-061, [D-062](../12-project-management/decision-log.md)):** new tiles and pieces from the owner's references, round white number cards, plain roofs, a robber, and dock-style trading ports, on plain blue without the island. The pictures, the list above and the table below still describe the first board.
- A sculpted island built around the board outline (grass, beach, a stacked-strata rock skirt, foam) and a flat-shaded sea whose waves run on the GPU.
- Orbit, zoom and pan by touch and mouse, with limits, framed for portrait and landscape phones.

| Close-ups | Phone portrait | Phone landscape | Island from the side |
|---|---|---|---|
| ![Terrains](board-3d/terrain-closeups.jpg) | ![Portrait](board-3d/board-phone-portrait.jpg) | ![Landscape](board-3d/board-phone-landscape.jpg) | ![Island](board-3d/island-side.jpg) |

### Models and budgets (measured)

| Item | Result |
|---|---|
| Terrain tiles | 530 to 920 triangles each (limit 2,500), no textures; set is 58 KB gzipped (target about 600 KB) |
| All shipped GLBs | about 135 KB gzipped |
| Frame cost | 92 draw calls and about 55k triangles per frame including the shadow pass (47 and 32k on Quality: low) |
| JS | the prototype bundle is 175 KB gzipped with three.js and the meshopt decoder (the app budget is 250 KB for everything, so it must be lazily loaded) |
| Frame rate | 165 fps (display cap) on a desktop RTX 2060 in Chromium at 1280x800 and phone-sized viewports at 3x. **Not a phone result.** A Galaxy S22 and an iPhone 13 still need testing |

### How the models are made

Procedural Blender Python in `scripts/blender/` (no generative AI), optimised by gltf-transform with meshopt. Each terrain build checks the tile contract and fails on a violation. Details and the regenerate command are in the [prototype README](../../prototypes/board-3d/README.md). Draw calls are kept low by baking colours into vertex colours and merging static scenery, and by instancing tiles, tokens, pieces and piers.

## Decisions needed before adoption (an ADR is required)

1. **Dependency and reversal of a documented rejection.** [technology-stack](../02-architecture/technology-stack.md) rejected Three.js ("revisit only if profiling fails"). Adopting it adds a large runtime dependency (AGENTS.md section 10) and changes the board-rendering decision.
2. **Budgets** ([performance-budgets](../09-testing-and-quality/performance-budgets.md)): JS 250 KB gzip, precache 3 MB, APK 20 MB. Three.js plus models must be lazily loaded and the GLB set kept small (target: terrain set under about 600 KB gzipped).
3. **Real-device performance:** frame rate and memory on the Galaxy S22 and iPhone 13, with shadows on and off, in a long session.
4. **Interaction and accessibility:** hit testing for vertices and edges in 3D, the text board list ([board-rendering](board-rendering.md)), reduced motion, and a 2D fallback for devices where WebGL is slow or unavailable.
5. **Offline:** models and decoders are precached; nothing loads from a CDN (the skill's viewer template loads Google Fonts from a CDN, which must be removed).
6. **Identity (D-049):** see below.

## Identity

The mockup direction is welcome as a **style** (miniature diorama, layered rocky island edges, soft light, small details). It also contains identity-bearing elements of the reference game that this public project does not reproduce: its resource colours and icons, cream round number discs with dots, 2:1 and 3:1 flag harbours, a cactus desert. The prototype uses its own palette, hexagonal brass tokens, lantern piers and a standing-stone desert. See [legal-and-ip](../01-project-overview/legal-and-ip.md), AGENTS.md rule 5, and Q-25.

## Third-party tools

- Three.js (MIT), Vite (MIT), TypeScript (Apache-2.0) in the prototype.
- Blender (GPL, used as a tool only; exported models are ours) and the `blender-web-3d` skill (MIT, <https://github.com/czlonkowski/blender-web-3d-skill>, reviewed at commit `858762f` and re-checked unchanged on 2026-12-21; used for its workflow only, none of its files or its CDN font link are in this repo). gltf-transform and meshoptimizer (MIT) are dev dependencies of the prototype. All are recorded in the [asset register](../13-assets-and-branding/asset-register.csv).

## Related Documents

[board-rendering](board-rendering.md) · [visual-direction](visual-direction.md) · [technology-stack](../02-architecture/technology-stack.md)
