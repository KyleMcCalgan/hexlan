# Legal and Intellectual Property

> **Maturity:** Planning baseline v0.1 · **Area:** Overview · **Phases:** 0, 4, 6 · **Last reviewed:** 2026-12-20
> **This is engineering guidance, not legal advice.** Get a lawyer's review before public release ([REQ-LEGAL-03](requirements.md)).

## Purpose

The handoff describes a "voldemort-style" game and says the project "should not automatically imitate the original game's artwork, branding or proprietary assets". This document turns that into rules the team can follow. It addresses review finding F-10.

## Scope

Names, art, text, icons, store metadata, repo contents, third-party licences. Not covered: rules content (see [rules-reference](../03-game-engine/rules-reference.md)).

## What the evidence says (E-19)

- **Game mechanics are generally not protected by copyright.** Rules, systems and processes are treated as ideas; many jurisdictions say so explicitly.
- **Expression is protected:** written rulebooks, board and card artwork, icons, graphic design and thematic text.
- **Trademarks protect names and branding.** Using the reference game's name, or a confusingly similar name, in the product or its metadata invites a claim. Describing a game accurately as "like X" is less clearly infringing, but it is still risky for a commercial-looking product.
- **Patents** on specific mechanics are possible in principle. None is known; a lawyer should check before release.
- The rights holder of the reference game has a **documented history of sending takedowns** to indie clones, including mobile apps. A public repository plus a downloadable APK is highly visible.

## Rules for this project (RECOMMENDED)

1. **Name.** Original product name. Do not use the reference game's name (its codename in these docs is "voldemort", see below), any earlier or alternative title it has been sold under, or sound-alike variants in the app, repo, package id, domain, icons, release notes or store text. Clear the final name against trademark search before adopting it ([Q-01](../12-project-management/open-questions.md)).
2. **Artwork.** All art original or properly licensed ([licensing-and-attribution](../13-assets-and-branding/licensing-and-attribution.md)). Do not trace, redraw or "inspire from" the reference game's tiles, tokens, cards or box art.
3. **Terminology.** Changed by the owner in D-052. The UI uses the **standard names** for game things (Brick, Lumber, Wool, Grain, Ore; Settlement, City, Robber; Knight, Victory Point, Road Building, Year of Plenty, Monopoly; Longest Road, Largest Army), so players and contributors share one vocabulary. This is a **known, accepted risk**: these are the genre's terms and some are tied to the reference game's identity (see R-09). Mitigations: names are catalogue strings in `src/i18n` so a rename is cheap; the reference game's own name, art, icons, card art and rulebook text are still never used; "Monopoly" is also another company's trademark, so its UI name is the first one to change if a notice arrives or a lawyer advises it.
4. **Rules text.** Write rules help in our own words. Never copy the rulebook.
5. **Board identity.** The 19-hex hexagonal island is the genre's structure; give it a distinct look (shape language, palette, token style, harbour design).
6. **Metadata.** No keywords or descriptions referencing the reference game.
7. **Repository.** The repository is public (D-031). Documentation refers to the reference game only by its codename, see the section below.
8. **Third-party code and assets.** Every dependency and asset has a recorded licence compatible with distribution (MIT, Apache-2.0, OFL fonts, CC0). No GPL code if the project is to remain permissively licensed. Attribution screen in-app.
9. **Fonts.** Use open fonts (OFL) bundled locally. Never link a CDN font.
10. **Takedown readiness.** If a notice arrives: stop distributing the affected build, preserve records, get advice, rebrand if necessary. Keep brand strings centralised (one file) so a rename is cheap ([brand-direction](../13-assets-and-branding/brand-direction.md)).

## Naming the reference game in this repository (DECIDED, see D-031)

The repository is public (Q-11), so the reference game's real name, and any earlier title it was sold under, must not appear in any file, filename, URL, commit message or issue. In every doc, code comment and message the reference game is called **"voldemort"**. Owner and agents know what it means; a casual reader does not learn it from the repo.

- Never write the real name. Do not put it in a link slug either; describe the source instead (see the Techdirt entry in [evidence-log](../00-review/evidence-log.md)).
- The banned-terms check (P1-M1-T5) must not contain the banned words in plain text, or the repository would contain them. It stores **SHA-256 hashes of the lower-case banned words** and hashes each word it scans. It also knows the names of the reference game's expansions, including a name of several words however its words are joined (spaces, hyphens, "&", "and", camel case); a name split over two lines is not found.
- This lowers discoverability only. It does not change the IP analysis above and is not a defence against a claim.
## Release checklist

- [ ] Name cleared; domain and package id free of reference marks
- [ ] Asset inventory complete, each item with licence ([asset-inventory-and-guidelines](../13-assets-and-branding/asset-inventory-and-guidelines.md))
- [ ] Dependency licence report generated in CI
- [ ] In-app attribution and about screen
- [ ] Legal review done or explicitly waived by the owner (record in [decision-log](../12-project-management/decision-log.md))

## Related Documents

[ADR-009](../02-architecture/architecture-decisions/adr-009-original-ip-and-branding.md) · [brand-direction](../13-assets-and-branding/brand-direction.md) · [visual-direction](../05-interface-and-design/visual-direction.md)

## Open Questions

Q-23 final product name; Q-24 licence for our own code. (Q-01, Q-11, Q-22 are closed: D-032, D-031, D-033.)
