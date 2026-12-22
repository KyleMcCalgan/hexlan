# Brand Direction

> **Maturity:** Planning baseline v0.1 · **Area:** Assets · **Phases:** 0, 6 · **Last reviewed:** 2026-12-20

## Purpose

Capture what the product is called and how it presents itself, with a process that avoids trademark and copyright trouble ([ADR-009](../02-architecture/architecture-decisions/adr-009-original-ip-and-branding.md)).

## Status

**Codename "Hexlan" is a working title only.** It has not been searched for conflicts. The real name is Q-01 and is needed before any public URL, package id or store-like listing exists, because those are painful to change (PWA scope, `appId`, signing identity, [github-pages-deployment](../07-platforms-and-distribution/github-pages-deployment.md)).

## Naming process (RECOMMENDED)

1. Brainstorm 20 candidates fitting the theme in [visual-direction](../05-interface-and-design/visual-direction.md) (maps, islands, surveys, trade).
2. Reject anything resembling the reference game's name or its sub-brands, or common words used by existing board-game publishers.
3. Check the top 5 against: trademark databases (US, EU, and the owner's country), app stores, GitHub, domain names, general web search.
4. Pick one; record in the [decision-log](../12-project-management/decision-log.md); fill the brand file.
5. Ask a lawyer for a quick check if the project will be distributed beyond friends (REQ-LEGAL-03).

## Brand sheet (to complete when Q-01 is decided)

| Item | Value |
|---|---|
| Product name | TBD |
| Short name (home-screen label, 12 chars) | TBD |
| Tagline | TBD (plain, descriptive) |
| Android `appId` | `org.example.<name>` → real reverse-domain id, **permanent** |
| Web base path / domain | `/<repo>/` or custom domain, **permanent once installed** |
| File extensions (saves) | `.<name>save.json` (placeholder `.hexsave.json`) |
| Colours | See [design-system](../05-interface-and-design/design-system.md) |
| Typefaces | See [visual-direction](../05-interface-and-design/visual-direction.md) |
| Logo | The app icon is chosen (D-076): a painted island in a gold hexagon. For a logo: a simple, original mark: hexagon-and-compass idea; **not** a hexagon-with-number-disc composition similar to the reference game's marketing |
| Voice | Plain, warm, brief |

## Where brand strings live in code

All in `src/brand/brand.ts` (name, short name, tagline, urls, file extension, theme strings) and the generated manifest/Capacitor config; the CI step `check-banned-terms` fails if the reference game's terms appear anywhere else. Changing the brand = edit that file, regenerate icons, update the asset inventory, republish.

## Guidelines

1. The product is **a game inspired by a genre**, never "a clone of X"; marketing text does not compare to the reference game by name.
2. Credit open-source and asset sources in About ([licensing-and-attribution](licensing-and-attribution.md)).
3. Use the logo and name consistently; do not use the working codename in user-facing places after Q-01.
4. Do not imply endorsement by any third party.

## Related Documents

[legal-and-ip](../01-project-overview/legal-and-ip.md) · [application-icons](application-icons.md) · [asset-inventory-and-guidelines](asset-inventory-and-guidelines.md)

## Open Questions

Q-01 final name; Q-11 repository visibility; Q-22 licence of our own code.
