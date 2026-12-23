# Documentation Index

> **Maturity:** Planning baseline v0.1 · **Last reviewed:** 2026-12-20

This directory is the **source of truth** for the project. Code follows the docs; when they disagree, one of them is wrong and a human decides which.

## Start here

| You are... | Read, in order |
|---|---|
| The owner | [architecture-review](00-review/architecture-review.md) → [open-questions](12-project-management/open-questions.md) → [phase-plan](12-project-management/phase-plan.md) |
| A new coding agent | [../AGENTS.md](../AGENTS.md) → [overview](01-project-overview/overview.md) → [terminology](01-project-overview/terminology.md) → [system-architecture](02-architecture/system-architecture.md) → the area docs below |
| Starting a milestone | its file in [12-project-management/phases/](12-project-management/phases/phase-0-requirements-and-investigation.md) |
| Checking the original brief | [PROJECT_HANDOFF.md](PROJECT_HANDOFF.md) (frozen) and [changes-from-handoff](00-review/changes-from-handoff.md) |

## Status labels

The handoff defined seven labels. This planning pass adds two. Every non-trivial statement about a decision or a platform behaviour should carry one.

| Label | Meaning |
|---|---|
| **DECIDED** | Confirmed project decision. Changing it needs an ADR and a decision-log entry. |
| **RECOMMENDED** | New or changed in the review. The **working default**; agents build on it. It becomes DECIDED when the owner confirms. |
| **PROPOSED** | Direction from the handoff, awaiting validation. |
| **OPEN** | Needs a decision. Tracked in [open-questions](12-project-management/open-questions.md) with a working default. |
| **INVESTIGATING** | Feasibility is being researched. Never describe as working. |
| **DEFERRED** | Intentionally postponed. See [future-enhancements](12-project-management/future-enhancements.md). |
| **IMPLEMENTED** | Completed **and verified** (for networking: on physical devices). |
| **BLOCKED** | Cannot proceed until another item is resolved. |
| **SUPERSEDED** | Replaced by a later decision; kept for history. |

## ID prefixes

| Prefix | Meaning | Home |
|---|---|---|
| `F-nn` | Review finding | [architecture-review](00-review/architecture-review.md) |
| `E-nn` | External evidence | [evidence-log](00-review/evidence-log.md) |
| `REQ-AREA-nn` | Requirement | [requirements](01-project-overview/requirements.md) |
| `D-nnn` | Decision | [decision-log](12-project-management/decision-log.md) |
| `ADR-nnn` | Architecture decision record | [architecture-decisions](02-architecture/architecture-decisions/README.md) |
| `Q-nn` | Open question | [open-questions](12-project-management/open-questions.md) |
| `PF-nn` | Playtest feedback | [playtest-feedback](12-project-management/playtest-feedback.md) |
| `R-nn` | Risk | [risk-register](12-project-management/risk-register.md) |
| `Pn-Mm` / `Pn-Mm-Tk` | Phase n, milestone m, task k | [phases](12-project-management/phases/phase-0-requirements-and-investigation.md) |
| `G0`...`G6` | Phase gates | [phase-plan](12-project-management/phase-plan.md) |

## Map

| Folder | Covers |
|---|---|
| [00-review](00-review/architecture-review.md) | Critical review, changes from the handoff, evidence log, measurement script |
| [01-project-overview](01-project-overview/overview.md) | Overview, goals, requirements, features, terminology, roadmap, legal and IP |
| [02-architecture](02-architecture/system-architecture.md) | System architecture, structure, stack, data flow, platform and session abstractions, ADRs |
| [03-game-engine](03-game-engine/engine-overview.md) | Rules, state, actions, board, every rule area, configuration, two-player, simulation |
| [04-networking](04-networking/networking-overview.md) | WebRTC, signalling, QR codec, ICE, protocol, sync, reconnection, platform compatibility, PoC plan |
| [05-interface-and-design](05-interface-and-design/visual-direction.md) | Visual direction, design system, layout, interaction, board rendering, accessibility |
| [06-application-features](06-application-features/main-menu-and-settings.md) | One document per screen or feature area |
| [07-platforms-and-distribution](07-platforms-and-distribution/pwa-overview.md) | PWA, service worker, iOS, Android, Capacitor, signing, Pages, releases, lifecycle |
| [08-storage-and-data](08-storage-and-data/persistence-overview.md) | IndexedDB, save format, recovery, migration |
| [09-testing-and-quality](09-testing-and-quality/testing-strategy.md) | Strategy, engine and network testing, devices, offline, acceptance, performance |
| [10-development-and-workflow](10-development-and-workflow/development-setup.md) | Setup, conventions, CI/CD, agent workflow, templates |
| [11-security-and-reliability](11-security-and-reliability/threat-model.md) | Threat model, validation, failure handling, privacy |
| [12-project-management](12-project-management/phase-plan.md) | Phases, milestones, risks, questions, decisions, future work |
| [13-assets-and-branding](13-assets-and-branding/brand-direction.md) | Brand, assets, icons, licensing |

## Documentation rules

1. One canonical home per topic. Link to it; do not copy it.
2. Distinguish confirmed decisions from proposals using the labels above.
3. Update the docs in the same change as the code. A change that alters behaviour and not the docs is incomplete.
4. Keep unresolved questions visible until resolved (Q-nn).
5. Record significant decisions as ADRs. Never silently change architecture.
6. Use Mermaid diagrams where they help; keep examples concrete.
7. Every document uses this skeleton (omit headings that do not apply): *Purpose · Scope · Overview · Requirements · Architecture/Implementation · Dependencies · Constraints and Limitations · Testing and Validation · Related Documents · Open Questions.* Template: [templates](10-development-and-workflow/templates.md).
8. Each file begins with a maturity line: `Maturity · Area · Phases · Last reviewed`.
9. Platform facts decay. External claims cite an `E-nn` in the [evidence-log](00-review/evidence-log.md); re-verify before relying on them in a new phase.
10. Do not describe proposed networking behaviour as implemented or proven.
