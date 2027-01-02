# Architecture Decision Records

> **Maturity:** Planning baseline v0.1 · **Area:** Architecture · **Phases:** all · **Last reviewed:** 2026-12-20

## Purpose

An ADR records one significant, hard-to-reverse decision, its context and its consequences. The running one-line log is [decision-log](../../12-project-management/decision-log.md); ADRs are the long form.

## Index

| ADR | Title | Status | Gate / dependency |
|---|---|---|---|
| [ADR-001](adr-001-shared-codebase.md) | One shared TypeScript codebase for PWA and Android | DECIDED | |
| [ADR-002](adr-002-host-authoritative.md) | Host-authoritative game with no server | DECIDED | |
| [ADR-003](adr-003-webrtc-transport.md) | WebRTC data channels as the only transport | PROPOSED (gated) | Gate G2 |
| [ADR-004](adr-004-pwa-distribution.md) | Distribute iOS as an installable PWA | DECIDED | |
| [ADR-005](adr-005-capacitor-android.md) | Capacitor 8 for the Android APK | DECIDED | |
| [ADR-006](adr-006-qr-signalling-compact-codec.md) | QR signalling with a compact binary codec | RECOMMENDED | Gate G2 |
| [ADR-007](adr-007-deterministic-engine-and-projections.md) | Deterministic engine with per-seat projections | RECOMMENDED | |
| [ADR-008](adr-008-android-distribution-and-signing.md) | Android distribution, signing and developer verification | RECOMMENDED | Q-04 |
| [ADR-009](adr-009-original-ip-and-branding.md) | Original IP and centralised branding | RECOMMENDED | Q-01 |
| [ADR-010](adr-010-protocol-may-import-engine-schemas.md) | The protocol may import engine schemas | DECIDED | D-053 |
| [ADR-011](adr-011-3d-board-in-the-app.md) | The game board is drawn in 3D with three.js | DECIDED | D-063; phone test outstanding |
| [ADR-012](adr-012-computer-opponent.md) | The computer opponent is a module of its own, seated inside the host's session | DECIDED | D-106 |
| [ADR-013](adr-013-badges.md) | Badges are counted from finished games by a pure module of their own | DECIDED | D-111 |
| [ADR-014](adr-014-online-play-through-a-relay.md) | Online play is an optional extra, through a free relay | DECIDED | D-121; test on two networks outstanding |
| [ADR-015](adr-015-a-badge-from-the-hidden-game.md) | One badge comes from the hidden game, not from finished games | DECIDED | D-123; test on phones outstanding |
| [ADR-016](adr-016-expansions-as-rule-modules.md) | Expansions are rule modules of the one engine, scenarios are data | DECIDED | D-132 |

Statuses use the shared labels in the [docs index](../../README.md#status-labels). An accepted ADR is not edited in substance; a new ADR supersedes it and the old one is marked `SUPERSEDED by ADR-nnn`.

## Template

Copy for each new ADR. Name the file `adr-nnn-short-title.md`.

```markdown
# ADR-nnn: Title

> **Status:** PROPOSED | DECIDED | RECOMMENDED | SUPERSEDED by ADR-nnn · **Date:** YYYY-MM-DD · **Deciders:** owner / agent · **Phases:** n

## Context
What problem, what forces, what evidence (cite F-, E-, REQ- ids).

## Decision
The choice in one or two sentences, then specifics.

## Alternatives considered
| Option | Pros | Cons | Why not |

## Consequences
Positive, negative, follow-up work, what must be re-verified.

## Validation
How and when we will know it was right (milestone, gate, test).

## Related
Links to docs, requirements, risks, questions.
```

## When to write an ADR

Write one when a choice changes the layering, a public interface, a dependency of consequence, a platform strategy, a data format, or a security property; or when someone later will ask "why did we do it this way?". Small choices go in the decision log only.
