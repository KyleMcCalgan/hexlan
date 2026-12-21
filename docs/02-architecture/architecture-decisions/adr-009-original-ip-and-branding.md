# ADR-009: Original IP and centralised branding

> **Status:** RECOMMENDED · **Date:** 2026-12-20 · **Deciders:** owner (Q-01) · **Phases:** 0, 4, 6

## Context

The handoff imitates a commercial board game's mechanics and uses its name as the working title. Mechanics are not copyrightable but names, artwork and wording are protected, and the rights holder is known to enforce (E-19, F-10). This is not legal advice ([legal-and-ip](../../01-project-overview/legal-and-ip.md)).

## Decision

1. The product uses an **original name, theme, art, icons and rules text**. "Hexlan" is a **codename** only; the final name is decided in Q-23 after a trademark search (Q-01 kept the codename, D-032).
2. Internal identifiers stay neutral (`brick`, `lumber`, `knight`...). User-facing names for resources, cards and awards live in `src/i18n` and `src/brand`, not in engine code. **Amended by D-052:** the UI now uses the standard game names instead of themed ones; the catalogue location is unchanged, so a rename stays a catalogue edit.
3. **All brand strings** (product name, short name, tagline, package id, URLs, about text) live in `src/brand/` and `docs/13-assets-and-branding/brand-direction.md`. A rebrand is a one-folder change plus asset swap.
4. No assets derived from the reference game. Asset provenance is logged ([asset-inventory-and-guidelines](../../13-assets-and-branding/asset-inventory-and-guidelines.md)).
5. The repository does not use the reference game's name in the package id, repo name, domain, store text or release notes.

## Consequences

- Original name, art and wording still reduce takedown risk. Using the standard terms (D-052) removes part of that reduction; it is accepted by the owner and logged as a risk (R-09).
- The repository is public (D-031), so documentation refers to the reference game only by the codename `voldemort`; its real name appears nowhere in the repo, including history. The banned-terms check stores hashes, not words.
- Phase 4 UI work uses the standard names (D-052); the engine is unaffected.

## Alternatives considered

| Option | Why not |
|---|---|
| Use the reference name and art for a private, free game | Distribution to friends still involves copies of protected expression; risk grows with visibility. |
| Ask the rights holder for a licence | Possible but out of scope; revisit only if the project commercialises. |
| Delay naming | Cheap now, expensive late; so the brand folder exists from Phase 1. |

## Validation

Release checklist in [legal-and-ip](../../01-project-overview/legal-and-ip.md#release-checklist); a CI grep for banned terms (`tools/check-banned-terms`) fails the build.

## Related

[brand-direction](../../13-assets-and-branding/brand-direction.md) · [licensing-and-attribution](../../13-assets-and-branding/licensing-and-attribution.md) · F-10 · R-09
