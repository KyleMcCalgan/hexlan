# Visual Direction

> **Maturity:** Planning baseline v0.1 · **Area:** Interface · **Phases:** 4, 6 · **Last reviewed:** 2026-12-20

## Purpose

Set a distinct, original look for the product so the UI feels like a crafted board game rather than a generic web app, and so it stays clear of the reference game's identity ([legal-and-ip](../01-project-overview/legal-and-ip.md)).

## Status

The handoff asks for "a modern, polished" interface and leaves the style open. The owner approved this direction **as the starting point** (Q-09, D-044); the details below are working proposals that can still change. A first implementation is the **Design preview** screen in the app (tokens in `src/ui/theme/tokens.css`). The direction is specific on purpose: vague direction produces default-looking output.

## Direction: "survey map, printed in two inks"

An archipelago drawn as a **printed survey chart**. Flat, confident shapes; a limited ink palette on warm paper; fine hatch and stipple textures made from simple SVG patterns; a printed-ephemera sensibility (registration offsets, stamped numerals), not a skeuomorphic wooden table.

| Aspect | Proposal |
|---|---|
| Surface | Warm off-white paper tone (not pure white) for panels; the sea is a flat blue-green with sparse wave hatching. |
| Terrain | Each terrain is a flat fill plus one distinct **pattern** (hatch, stipple, wave, crosshatch, scree, bare) so terrain is readable without colour. |
| Tokens | Round stamped numerals with a fine ring; red numbers (6, 8) in a heavier weight and a different shape cue as well as colour. |
| Pieces | Settlements, cities and roads are **simple, distinct silhouettes** per player (for example different roof/tower shapes), plus colour. |
| Panels | Slightly squared corners (small radius), hairline borders, no drop-shadow stacks, no frosted glass. |
| Motion | Short, mechanical, physical: tokens drop and settle, cards slide, dice tumble briefly. No bouncy generic spring on every element. |
| Voice | Plain, warm, brief microcopy ("Your move", "Waiting for Sam"). No exclamation spam. |

## Typography (PROPOSED, all OFL, bundled locally)

| Use | Face | Why |
|---|---|---|
| Display and headings | A characterful serif with optical sizes, such as **Fraunces** | Gives the "printed" feel; not the default system look |
| Interface and body | **Atkinson Hyperlegible** (or similar) | Designed for legibility, helps accessibility |
| Numerals | Tabular figures from the body font; tokens use a bolder cut | Aligned numbers in tallies |

Fonts are subset to Latin and bundled; no CDN ([asset-inventory-and-guidelines](../13-assets-and-branding/asset-inventory-and-guidelines.md)). Verify licences before adoption.

## Colour (PROPOSED; concrete tokens in [design-system](design-system.md))

- Ink (near-black blue), paper, sea, and **one** warm accent for primary actions.
- Four **player colours** chosen for colour-blind separability, each paired with a unique silhouette and a letter or glyph.
- Semantic colours (success, warning, error) are used sparingly and always with an icon or text.
- Light theme first; a dark theme (night "chart room") is a COULD for v1.0.

## Things to avoid

A short list so that agents do not drift into generic output:

1. Purple-to-blue gradients, glassmorphism, neon glow.
2. Emoji as icons; a stock icon-pack look everywhere. Use a small custom icon set in one consistent stroke style.
3. Identical rounded cards with big shadows for every element.
4. Centred hero-style layouts with huge headings on game screens.
5. Excess animation that delays play (every animation can be skipped; none blocks input for over about 600 ms).
6. Copying the reference game's hex-tile art, number-disc style, resource icons, card art or colours ([legal-and-ip](../01-project-overview/legal-and-ip.md)).
7. Placeholder lorem ipsum or "AI-sounding" copy in shipped screens.

## Game terms (standard names, D-052)

The UI uses the **standard names** for game things, so nobody has to learn a second vocabulary. They are catalogue strings in `src/i18n`, so they can still be changed in one place ([terminology](../01-project-overview/terminology.md#ui-names)).

| Thing | UI name |
|---|---|
| Resources | **Brick, Lumber, Wool, Grain, Ore** |
| Terrains | Hills, Forest, Pasture, Fields, Mountains, Desert |
| Pieces | Road, **Settlement**, **City** |
| Blocking piece | **Robber** |
| Development cards | **Knight**, **Victory Point**, **Road Building**, **Year of Plenty**, **Monopoly** |
| Awards | **Longest Road**, **Largest Army** |

This replaces the earlier working theme names (D-044 had approved "themed resource names" only as a starting point). Art, icons, board look, wording and the product name stay original. See [legal-and-ip](../01-project-overview/legal-and-ip.md) for what is still off limits.

## Deliverables of the design work (Phase 4 M1/M3, Phase 6 M1)

1. Design tokens and the Tailwind theme.
2. The terrain pattern set and token style as SVG.
3. Piece silhouettes (4 colours × 3 piece types).
4. Icon set (about 30).
5. App icon and splash ([application-icons](../13-assets-and-branding/application-icons.md)).

## Related Documents

[design-system](design-system.md) · [board-rendering](board-rendering.md) · [brand-direction](../13-assets-and-branding/brand-direction.md)

## Open Questions

Q-01 and Q-23 name. (Q-09 visual direction and Q-10 dark theme are closed: D-044, D-045.)
