# Licensing and Attribution

> **Maturity:** Planning baseline v0.1 · **Area:** Assets · **Phases:** 1, 6 · **Last reviewed:** 2026-12-20  
> Engineering guidance, not legal advice.

## Purpose

Decide the licence of our own code and assets, set rules for third-party code and assets, and specify the in-app attribution.

## Our own code and content (no licence yet, D-033; choice is OPEN Q-24)

| Question | Options | Working default |
|---|---|---|
| Source licence | MIT or Apache-2.0 (permissive); GPL-3.0 (copyleft); "all rights reserved" (source visible, no licence) | **None for now (D-033)**: the repository is public but unlicensed, so others may view but not reuse it. Do not promote it as open source. Pick before accepting contributions (Q-24). Apache-2.0 offers an explicit patent grant; MIT is simplest |
| Art/assets licence | CC-BY 4.0 or same as code; or all rights reserved for the art only | Decide with the brand; keep art separable |
| Contributions | Inbound = outbound licence; DCO sign-off | Add `CONTRIBUTING.md` when public |
| Rules text | Original wording; same licence as docs | |
| Trademark | The product name is not licensed with the code; add a short trademark note | |

Without a licence file, default copyright applies and others may not legally reuse the code; this matters for both open contribution and for AI-agent-generated contributions (record tool terms).

## Known non-permissive dependencies

`lightningcss` (MPL-2.0, weak copyleft) and its platform binaries are pulled in by Tailwind's Vite plugin at **build time only**; nothing from it ships in the app. `npm run licences` lists it as a development-only warning and fails only on non-permissive **runtime** dependencies. Revisit if a runtime dependency ever uses MPL-2.0 or stronger.

## Third-party code

| Rule | Detail |
|---|---|
| Allowed licences | MIT, ISC, BSD-2/3, Apache-2.0, 0BSD, Unlicense, CC0, MPL-2.0 (file-level copyleft, avoid modifying) |
| Disallowed in the shipped bundle | GPL/AGPL/LGPL (static linking concerns in a bundled web app), SSPL, commercial or unknown licences |
| WASM and native pieces | Check the licence of the QR decoder and any codec (zxing-cpp is Apache-2.0; verify the exact build) |
| Process | `npm run licences` generates `THIRD_PARTY_LICENSES.txt` (name, version, licence, text); CI fails on disallowed licences; the file is bundled and shown in About |
| Review | A new dependency PR records the licence in the stack doc ([technology-stack](../02-architecture/technology-stack.md)) |

## Fonts, icons, audio, images

OFL, CC0, CC-BY, MIT, Apache only; each with its licence file copied into `licenses/` and an entry in the asset register ([asset-inventory-and-guidelines](asset-inventory-and-guidelines.md)). OFL fonts may be bundled and subsetted but not sold standalone and must keep their reserved font name rules; do not rename a modified font with its reserved name.

The pictures on the development cards (D-101) are our own renders. Blender, which makes them, is GPL software, but it is only a tool here: nothing of it ships, and what it renders belongs to whoever made the scene.

## In-app attribution

About → **Licences** lists: the project's own licence; "Open-source software" (generated list with licence texts); fonts; icons and illustrations; sounds; any CC-BY credits with the required wording (author, title, source, licence link). Everything works offline (static content in the bundle).

## Release checklist (licences)

- [ ] `THIRD_PARTY_LICENSES.txt` regenerated and in the bundle
- [ ] No disallowed licence in `npm ls` (production) output
- [ ] Asset register complete; attributions present
- [ ] README states the licence and links to the notices
- [ ] Trademark note present
- [ ] No reference-game assets or text (grep + visual review)

## Related Documents

[legal-and-ip](../01-project-overview/legal-and-ip.md) · [asset-inventory-and-guidelines](asset-inventory-and-guidelines.md) · [application-structure](../02-architecture/application-structure.md)

## Open Questions

Q-24 licence choice. (Q-11 repository visibility is closed: public, D-031. Q-20 generative tools is closed: allowed with review, D-046.)
