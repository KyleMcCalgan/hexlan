# Board 3D Prototype

> **Maturity:** Planning baseline v0.1 · **Area:** Interface · **Phases:** 4 (exploration) · **Last reviewed:** 2026-12-20

## Purpose

Record the exploration of a stylised 3D board (a low-poly miniature island in an ocean) as an alternative to the SVG board in [board-rendering](board-rendering.md), how the prototype stays independent of the app, and what must be decided before it could be adopted.

## Status

**INVESTIGATING** (D-047). The owner did not like the first 2D look (tiles too small for the pieces, number dots overlapping numerals, plain patterns, wrong fonts) and supplied a 3D mockup direction. A standalone prototype exists in `prototypes/board-3d/`. It is greybox: layout, camera, number tokens, island and ocean work; terrain, pieces and harbours are stand-in shapes. Blender modelling is a TODO for a later session on the owner's machine ([README](../../prototypes/board-3d/README.md)).

## Independence and reuse

| Concern | How it is handled |
|---|---|
| App, root lint, tests, CI, Pages | Untouched: the prototype has its own `package.json`, is excluded from root ESLint, is not in any tsconfig reference, and is not built by the Pages workflow |
| Bundle budgets | Not affected today. Three.js is about 165 KB gzip on its own in the prototype build, against a 250 KB JS budget for the whole app |
| Reuse | `src/board/` takes plain data (`BoardTile`, `Piece`, `Harbour`) and knows nothing of the engine, session or UI. The game would import that folder and ship `public/assets/` GLBs, never `main.ts` |
| Fallback | The SVG board stays the default. The 3D renderer would be an optional, lazily loaded view |

## What the prototype demonstrates so far

- Board built from individual components for each hex, positioned from axial coordinates.
- Number tokens as separate raised objects, with the numeral and the probability dots on separate bands so they cannot overlap (the 2D version's defect).
- Orbit, zoom and pan by touch and mouse, with limits, framed for both portrait phones and landscape.
- Island base and animated ocean; decorations kept off the token area so nothing clips.
- Optional terrain GLBs (`assets/terrain/<terrain>.glb`) loaded automatically when present.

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
- Blender (GPL, used as a tool only; exported models are ours) and the `blender-web-3d` skill (MIT, <https://github.com/czlonkowski/blender-web-3d-skill>, reviewed at commit `858762f`). Record both in the [asset register](../13-assets-and-branding/asset-register.csv) when used.

## Related Documents

[board-rendering](board-rendering.md) · [visual-direction](visual-direction.md) · [technology-stack](../02-architecture/technology-stack.md)
