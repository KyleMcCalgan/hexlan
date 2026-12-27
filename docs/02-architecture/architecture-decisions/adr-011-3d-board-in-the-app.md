# ADR-011: The game board is drawn in 3D with three.js

> **Status:** DECIDED (owner approved the dependency and the adoption on 2026-12-22) · **Date:** 2026-12-22 · **Deciders:** owner · **Phases:** S1, 4

## Context

[technology-stack](../technology-stack.md) rejected Three.js and [board-rendering](../../05-interface-and-design/board-rendering.md) chose SVG. The owner did not like the flat look, had a 3D board built as a standalone prototype (D-047, D-050, D-061, D-062) and has approved it for the game together with the landscape mockups. Two conditions set earlier (D-047, D-062) were an ADR, which this is, and a real-phone test, which **has not happened**: the owner adopts the board first and tests it on the live site.

## Decision

1. `three` (MIT) is a runtime dependency. Nothing else is added: the model decoder ships inside it.
2. The renderer is a new module, `src/board3d/`. It imports nothing from the rest of the app and knows no game rules; it draws plain data (`BoardData`, pieces, robber). The prototype in `prototypes/board-3d/` uses the same folder, so there is one renderer.
3. Only `src/ui/game/Board3D.tsx` loads it, with `import()`. A normal import of `@/board3d` from the interface is a lint error (types are allowed), so three.js can never slip into the first download.
4. Models are separate bundled files, precached for offline use. They are never inlined: the content security policy allows model downloads from our own origin only.
5. The spots a player can tap are ordinary HTML buttons kept in place over the picture. That keeps keyboard, screen reader and test access. A tap goes to the nearest legal spot within 44 px; moving more than 10 px or using a second finger is a camera move, not a tap.
6. The SVG board stays as the fallback. It appears when WebGL is missing, loading fails, or a lost graphics context does not come back within 4 s, and a player can choose it in the menu. (Changed by D-119, 2026-12-27: the board as text, which stayed at first, is gone.)

## Consequences

- The lazy chunk is about 178 KB gzip and the 13 models about 160 KB. First-load JS stays within its 250 KB budget; the new budget rows are in [performance-budgets](../../09-testing-and-quality/performance-budgets.md).
- Two boards must be kept working. Both take the same list of legal targets.
- Frame rate, heat, memory and touch on phones are **unknown** until tested on the Galaxy S22 and iPhone 13. The board is redrawn only when something changes, and has a lighter quality setting that no control offers yet.
- On the 3D board seats differ by colour only (D-061). Another cue is still needed before release.
- CI has no graphics card, so browser tests draw in software: they prove behaviour, not speed.

## Alternatives considered

| Option | Why not |
|---|---|
| Keep SVG only | The owner rejected the look |
| Pre-rendered pictures of the tiles | No rotation or zoom detail, larger downloads, a second art pipeline |
| Hit testing with rays inside the 3D scene | No keyboard or screen-reader access without a second set of controls |

## Validation

The owner's phone test after each interface stage. If it is too slow or hot: use the lighter quality on phones, or make the flat board the default.

## Related

[board-rendering](../../05-interface-and-design/board-rendering.md) · [board-3d-prototype](../../05-interface-and-design/board-3d-prototype.md) · [application-structure](../application-structure.md) · D-063, D-064
