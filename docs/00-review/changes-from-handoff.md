# Changes from the Handoff

> **Maturity:** Planning baseline v0.1 · **Area:** Review · **Phases:** 0 · **Last reviewed:** 2026-12-20

## Purpose

State exactly what this planning pass changed relative to [PROJECT_HANDOFF.md](../PROJECT_HANDOFF.md), why, and where each handoff section now lives. The original is kept untouched. Where the two disagree, **these docs win** once the owner confirms the change; until then RECOMMENDED items are the working default.

Change types: **Kept** (confirmed as written) · **Clarified** · **Changed** · **Added** · **Merged** (documentation structure only).

## A. Content changes

| # | Handoff ref | Type | Change | Why | Finding |
|---|---|---|---|---|---|
| 1 | 1.2 | Clarified | The **hotspot owner** and the **game host** are separate roles. The default is that they are the same phone, but the design must not require it. | Hotspot-owner behaviour is the largest networking unknown. | F-05 |
| 2 | 1.3, 3 | Kept | Seven product principles and the stack kept. Stack gains the libraries listed in row 17. | | F-20 |
| 3 | 2.1 | Changed | Update mode is **prompt**, never auto-activate during a game; add an in-app "offline ready" check and install instructions (no install prompt API on iOS). | Avoid mid-game reloads. | F-07, F-16 |
| 4 | 2.2 | Changed | Distribution adds **Android developer verification** and signing-key custody as explicit workstreams. | New platform rule. | F-08 |
| 5 | 2.3, 3 | Added | A service worker is registered only in the web build, never in the Capacitor build. | Avoid double caching. | F-15 |
| 6 | 4.3, 5.2 | Changed | Signalling is **non-trickle**, with **no STUN servers**, one **compact binary codec**, and a camera-active "pairing mode". | Offline reality. | F-02, F-03, F-04 |
| 7 | 4.3, 7.3 | Changed | "Reconnection" is split into *transient recovery* (automatic) and *rejoin* (new QR exchange with a seat token). | A dead connection has no signalling channel. | F-01 |
| 8 | 5.1 | Changed | The host sends **per-seat projections**, not one broadcast state. | Hidden information. | F-11 |
| 9 | 5.4 | Clarified | Host migration is DEFERRED and conflicts with hidden information. A lost host means resume from the host's save. | | F-12 |
| 10 | 5.3 | Added | Test matrix is host x client x hotspot owner, plus a router with client isolation. | | F-05 |
| 11 | 5.5 | Added | Concrete protocol: versioning rules, handshake, size limit, heartbeat, error codes. | Implementation-ready. | F-07 |
| 12 | 6.3 | Added | Board generation algorithm and measured acceptance rates. | Determinism and testability. | E-20 |
| 13 | 6.14 | Changed | Two-player is "experimental" until a ruleset is validated by simulation. | | F-19 |
| 14 | 6, 11.1 | Added | Requirements for disconnect policy, pause, AFK, accessibility and localisation scaffold. | Missing. | F-21 |
| 15 | 7 | Added | Save format, double-slot crash-safe writes, export and import, migration policy. | IndexedDB can be wiped. | F-16 |
| 16 | 8.1 | Changed | Visual direction is RECOMMENDED as **Option B (original identity)** with tactile materials. | IP risk of imitating the reference game. | F-10 |
| 17 | 3 | Added | Zod, `qrcode`/`uqr`, `barcode-detector` (zxing-wasm), a serialisable PRNG, Immer, `fast-check`, ESLint import-boundary rules, `idb`. | Gaps. | F-20 |
| 18 | 10 | Changed | Phase 2 and 3 run in parallel; Gate G2 added; a walking skeleton is added to Phase 1; `GameSession` abstraction is added to Phase 4; a beta game night is added to Phase 6. | Reduce rework. | F-13 |
| 19 | 11.4 | Clarified | GitHub Pages for the PWA and GitHub Releases for the APK are accepted as the working plan. | Matches the handoff's own preference. | |
| 20 | New | Added | Legal and IP workstream, ADR-009. | | F-10 |
| 21 | New | Added | Evidence log with re-verification guidance. | Platform facts decay. | |

## B. Documentation structure changes

| Handoff location | Delivered location | Change |
|---|---|---|
| `docs/PROJECT_HANDOFF.md` | same | Kept verbatim. |
| (none) | `00-review/` | **Added**: review, changes, evidence. |
| `01-project-overview/*` | same six files | Kept. **Added** `legal-and-ip.md`. |
| `02-architecture/dependency-management.md` | merged into `platform-abstraction.md` and `application-structure.md` | Merged. |
| `02-architecture/` | added `session-abstraction.md` | Added. |
| `architecture-decisions/adr-001..005` | adr-001..005 plus **adr-006..009** | Added. Plus a README index and template. |
| `03-game-engine/*` | all kept; **added** `rules-reference`, `actions-and-events`, `setup-phase`, `simulation-and-bots` | Added. |
| `04-networking/host-authoritative-model.md` | merged into `networking-overview.md` | Merged. |
| `04-networking/` | **added** `qr-payload-codec`, `session-and-identity`, `poc-plan` | Added. |
| `05-interface-and-design/typography`, `colour-system`, `iconography` | merged into `design-system.md` | Merged. |
| `navigation`, `layout-and-responsiveness` | merged into `layout-and-navigation.md` | Merged. |
| `interaction-patterns`, `animation-guidelines` | merged into `interaction-and-animation.md` | Merged. |
| `accessibility.md` | `accessibility-and-i18n.md` | Extended. **Added** `board-rendering.md`. |
| `06-application-features/main-menu`, `settings` | `main-menu-and-settings.md` | Merged. |
| `lobby`, `player-setup` | `lobby-and-player-setup.md` | Merged. |
| `game-board`, `player-information` | `game-board-and-player-info.md` | Merged. |
| `building-interface` | `building-and-robber-interface.md` | Extended. |
| `game-history` | `game-history-and-summary.md` | Extended. |
| (none) | `tutorial-and-help.md` | Added. |
| `07-platforms-and-distribution/offline-functionality` | merged into `service-worker-and-offline.md` | Merged. |
| `android-overview`, `capacitor-integration` | `android-and-capacitor.md` | Merged. |
| (none) | `app-lifecycle-and-keep-awake.md` | Added. |
| `08-storage-and-data/storage-limitations` | merged into `persistence-overview.md` | Merged. |
| `09-testing-and-quality/unit-testing`, `integration-testing`, `end-to-end-testing` | merged into `testing-strategy.md` | Merged. |
| (none) | `performance-budgets.md` | Added. |
| `10-development-and-workflow/` | six files folded into four plus `templates.md` | Merged: setup/env/build into `development-setup`; repository/coding/branching into `repository-and-coding-conventions`. |
| `11-security-and-reliability/message-validation`, `session-integrity` | `message-validation-and-session-integrity.md` | Merged. |
| `12-project-management/task-breakdown.md` | `task-breakdown.md` (index) plus seven files in `phases/` | Changed: detailed milestone specs are per phase. |
| `13-assets-and-branding/asset-inventory`, `asset-guidelines` | `asset-inventory-and-guidelines.md` | Merged. |

Rule applied: **every major area still has a clearly identifiable documentation home**, and no file is an empty placeholder.

## C. Handoff section to document map

| Handoff section | Canonical home |
|---|---|
| 1 Project overview | [overview](../01-project-overview/overview.md), [goals-and-non-goals](../01-project-overview/goals-and-non-goals.md) |
| 2 Distribution | [pwa-overview](../07-platforms-and-distribution/pwa-overview.md), [android-and-capacitor](../07-platforms-and-distribution/android-and-capacitor.md), [ADR-001](../02-architecture/architecture-decisions/adr-001-shared-codebase.md) |
| 3 Technology stack | [technology-stack](../02-architecture/technology-stack.md) |
| 4 Core architecture | [system-architecture](../02-architecture/system-architecture.md), [application-structure](../02-architecture/application-structure.md) |
| 5 Multiplayer | [networking-overview](../04-networking/networking-overview.md) and the rest of `04-networking/` |
| 6 Features | [feature-inventory](../01-project-overview/feature-inventory.md), `03-game-engine/`, `06-application-features/` |
| 7 Persistence | [08-storage-and-data/](../08-storage-and-data/persistence-overview.md) |
| 8 Visual and UX | [05-interface-and-design/](../05-interface-and-design/visual-direction.md), [13-assets-and-branding/](../13-assets-and-branding/brand-direction.md) |
| 9 Security | [11-security-and-reliability/](../11-security-and-reliability/threat-model.md) |
| 10 Phases | [phase-plan](../12-project-management/phase-plan.md), [phases/](../12-project-management/phases/phase-0-requirements-and-investigation.md) |
| 11 Open questions | [open-questions](../12-project-management/open-questions.md) |
| 12-13 Documentation | [docs/README](../README.md), [templates](../10-development-and-workflow/templates.md) |
| 14 Planning-agent instructions | [agent-workflow](../10-development-and-workflow/agent-workflow.md), [AGENTS.md](../../AGENTS.md) |
| 15 Success | [acceptance-criteria](../09-testing-and-quality/acceptance-criteria.md) |
| 16 Scope boundaries | [goals-and-non-goals](../01-project-overview/goals-and-non-goals.md), [future-enhancements](../12-project-management/future-enhancements.md) |

## Edits after the baseline was delivered

| Date | Change | Why |
|---|---|---|
| 2026-12-20 | The reference game's real name was replaced by the codename `voldemort` in [PROJECT_HANDOFF](../PROJECT_HANDOFF.md) (title and three other mentions), [architecture-review](architecture-review.md) F-10 and [legal-and-ip](../01-project-overview/legal-and-ip.md). The Techdirt link in [evidence-log](evidence-log.md) was replaced by a description because its URL slug contains the name. The handoff is otherwise unchanged. | Public repository, D-031 |
## Related Documents

[architecture-review.md](architecture-review.md) · [decision-log.md](../12-project-management/decision-log.md)
