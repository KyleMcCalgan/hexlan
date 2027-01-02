# Asset Inventory and Guidelines

> **Maturity:** Planning baseline v0.1 · **Area:** Assets · **Phases:** 4, 6 · **Last reviewed:** 2026-12-20

## Purpose

List every asset the app needs, how each is made and tracked, and the technical rules for producing them, so that assets are original, licensed and light.

## Inventory (planned)

| Group | Items | Format | Source | Phase |
|---|---|---|---|---|
| App icons | Master mark, PWA icons (192/512/maskable), Apple touch (180), Android adaptive icon, favicon | PNG master → PNG | AI-generated for the owner, see the register (D-076) | 4/6 |
| Splash | The app's own splash screen (D-095); Android splash, iOS start images (optional, not made) | SVG in code; PNG generated | Original | 6 |
| Terrain patterns | 6 SVG patterns | SVG | Original | 4 |
| Board elements | Number tokens and harbour signs | SVG | Original | 4 |
| Ships, pirate and gold tile (3D) | Models made in code at run time: no model files | TypeScript | Original; `src/board3d/Ships.ts`, `GoldTile.ts`, with the kit in `Shaper.ts` | Seas |
| Flat board pictures | 7 tiles and the fog in two sets, 12 docks, the robber and the pirate (D-094). After a change to the code models: `node tools/make-tile-pictures.mjs gold gold-turned pirate` | WebP | Taken from our own 3D models by `tools/make-tile-pictures.mjs` | 4 |
| Home screen pictures | 3 islands and a floating tile (D-100) | WebP | Taken from our own 3D models by `tools/make-home-pictures.mjs` | 4 |
| Pieces | Road, settlement, city, ship, in any colour | SVG | Original | 4 |
| Resource icons | 5 + back-of-card | SVG | Original | 4 |
| Development card art | 5 scenes, the back and two frames (D-101) | WebP | Rendered in Blender from our own models by `tools/make-card-pictures.mjs` | 4 |
| README pictures | 8 pictures of the app in `docs/images/readme/`, not shipped (D-114) | WebP | Taken from the running app by `npm run readme:pictures` | S1 |
| UI icons | about 30 (build, trade, cards, settings, camera, QR, wifi, host, ...) | SVG | Original or permissive icon set with recorded licence | 4 |
| Fonts | Display serif, interface sans (subsetted) | woff2 | OFL fonts, bundled | 4 |
| Badges | 29 scenes in four grades, a simpler set for small sizes and the Starlight scene (D-111) | SVG drawn in code, `src/ui/badges/art/` | Original, made for this app | after S1 |
| Hidden game | Three fliers, tiles seen from the side, scenery (D-123) | SVG text and canvas drawing in code, `src/ui/flight/` | Original, made for this app | after S1 |
| Sound effects | 20 short cues (D-077, D-078, D-093, D-111) | WAV master → MP3 | Original, made by our own script | 6 |
| Illustrations for help | Install steps, pairing steps, rules diagrams | SVG | Original | 4/6 |
| Screenshots / promo | For README and release page | PNG | Taken from the app | 6 |
| Legal text | Licences, attributions | Markdown/JSON | Generated | 6 |

## Provenance register

`docs/13-assets-and-branding/asset-register.csv` (created in P4-M1; started 2026-12-20 with the fonts, placeholder icons, terrain patterns, pieces and number token) with one row per asset or asset group: `id, path, kind, author, source, licence, licence URL, attribution required, date added, notes`. CI check: every file under `src/assets/` and `public/` appears in the register; every register row points to an existing file.

## Rules

1. **Original or clearly licensed.** Permitted licences: CC0, MIT, Apache-2.0, OFL (fonts), CC-BY (with attribution shown in-app). **Not permitted:** CC-NC, CC-ND, GPL assets, "free for personal use", ripped or AI-reproduced versions of the reference game's art, assets whose origin is unknown.
2. **Generative tools** (allowed with review, D-046; the app icon is the first such image that ships, D-076; the owner approves each use): if an AI tool is used to help create art, record the tool and terms, avoid prompts naming the reference game or its artists, and review the result for resemblance; this carries legal uncertainty (Q-20).
3. **No raster where SVG will do.** SVG for all game graphics; PNG only for icons/splash that platforms require. Exceptions: the flat board (D-094) and the development cards (D-101), which are WebP pictures of our own 3D models.
4. **Size.** Each SVG optimised (SVGO) with `viewBox`, no embedded rasters; sprite/symbol reuse; total graphics under 400 KB gzipped ([performance-budgets](../09-testing-and-quality/performance-budgets.md)).
5. **Accessibility.** Meaningful graphics have text equivalents; decorative ones `aria-hidden`; patterns plus colour for distinctions.
6. **Naming.** `kebab-case`, grouped by folder (`icons/`, `terrain/`, `pieces/`, `cards/`, `sounds/`); no spaces; no reference-game names.
7. **Colour.** Use tokens; assets use `currentColor` or CSS variables so themes work.
8. **Fonts.** Subset to needed glyphs (Latin and common punctuation) with licence file bundled; no CDN loading.
9. **Audio.** Short, normalised, small (under 170 KB total, D-119), loaded lazily and cached.
10. **Review.** A reviewer checks new assets against the reference game for resemblance before merge (checklist in the PR template).

## Asset pipeline

```mermaid
flowchart LR
    S["Source SVG / design file (kept in assets-src/)"] --> O["SVGO optimise"]
    O --> R["Register row (licence, author)"]
    R --> B["Build: symbols, sprite, subset fonts, icon generation"]
    B --> P["Precache list (service worker)"]
```

Icon generation (`tools/make-icons`) turns the master picture into all sizes; fonts subset with `pyftsubset` or `glyphhanger`; output deterministic and checked into `public/` or generated at build.

## Related Documents

[application-icons](application-icons.md) · [trailer-production](trailer-production.md) · [licensing-and-attribution](licensing-and-attribution.md) · [visual-direction](../05-interface-and-design/visual-direction.md)

## Open Questions

None. (Q-07 sound is closed, D-077. Q-20 use of generative tools is closed: allowed with review, D-046.)
