# Phase Plan

> **Maturity:** Planning baseline v0.1 · **Area:** Project management · **Phases:** all · **Last reviewed:** 2026-12-20

## Purpose

One page showing how the seven phases fit together, what each phase depends on, which work can run in parallel and what a gate decides. Details live in the phase files.

## Phase summary

| Phase | Objective | Milestones | Depends on | Gate | File |
|---|---|---|---|---|---|
| 0 | Documentation baseline, owner decisions, test devices | 3 (P0-M1..M3) | none | G0 | [phase-0](phases/phase-0-requirements-and-investigation.md) |
| 1 | Toolchain, CI, PWA shell, Capacitor shell, walking skeleton | 5 (P1-M1..M5) | G0 | G1 | [phase-1](phases/phase-1-foundation.md) |
| 2 | Networking proof of concept on real devices | 6 (P2-M1..M6) | G1 | **G2 go/no-go** | [phase-2](phases/phase-2-networking-poc.md) |
| 3 | Rules engine, simulation and bots | 8 (P3-M1..M8) | G1 | G3 | [phase-3](phases/phase-3-game-engine.md) |
| 4 | Complete interface over `LocalSession` | 9 (P4-M1..M9) | G2 decided; engine progress (G3 for later milestones) | G4 | [phase-4](phases/phase-4-game-interface.md) |
| 5 | Multiplayer integration, rejoin, hardening, resume | 6 (P5-M1..M6) | G2 passed, G3, G4 | G5 | [phase-5](phases/phase-5-multiplayer-integration.md) |
| 6 | Brand, release engineering, polish, beta, release | 6 (P6-M1..M6) | G5 | G6 | [phase-6](phases/phase-6-polish-and-release.md) |
| 7 | Two expansions: Seas and Castles (D-132) | 7.1 to 7.6 | started beside the open work of S1 | the owner plays each step | [phase-7](phases/phase-7-expansions.md) |

## Dependency graph

```mermaid
flowchart TD
    P0[Phase 0] --> P1[Phase 1]
    P1 --> P2[Phase 2 Networking PoC]
    P1 --> P3[Phase 3 Engine]
    P2 --> G2{G2 go / no-go}
    P3 --> P4
    G2 --> P4[Phase 4 Interface]
    P3 --> G3{G3}
    G3 --> P4
    P4 --> P5[Phase 5 Integration]
    G2 --> P5
    P5 --> P6[Phase 6 Release]
```

## Parallel lanes

| Lane | Work | Notes |
|---|---|---|
| A: Networking | Phase 2 | Needs physical devices and the owner's time for device sessions |
| B: Engine | Phase 3 | Fully agent-executable; no hardware |
| C: Interface | Phase 4 | P4-M1..M3 may start when engine through P3-M2 exists; P4-M6 onward needs the complete engine |
| D: Assets/brand | Parts of P4-M1, P6-M1 | Name (Q-01) can stay open until P6-M1 only if no permanent URLs are published |

Lane A and B start together after G1. **Nothing in Phase 5 starts before G2 is decided**, but Phase 4 may proceed while G2 is pending if the owner accepts the risk that a no-go changes the product scope.

## Gate summary

| Gate | Decides | If it fails |
|---|---|---|
| G0 | Planning is complete enough to code | Resolve questions |
| G1 | Delivery path works on real devices | Fix tooling or platform assumptions |
| G2 | Whether the networking design works | Exit options in [roadmap](../01-project-overview/roadmap.md#if-gate-g2-fails) |
| G3 | The engine is trustworthy | Fix defects; do not start trading UI on a shaky engine |
| G4 | A full game is playable and accessible | Fix before integration |
| G5 | Real multiplayer survives real disruptions | Fix before polish |
| G6 | Release | Triage and re-test |

Gate reports are stored in [gates](gates/README.md).

## Effort and sequence

Sizes in [roadmap](../01-project-overview/roadmap.md). Time depends on how much the owner can do in parallel; the critical path is P0 → P1 → P2 → G2, because the largest unknown sits there and device sessions need the owner. Phase 3 absorbs agent capacity while the owner runs the device sessions.

## Change control

Milestones can be split but not reordered across a gate without a decision-log entry. A new feature requires a requirement id and a phase assignment ([future-enhancements](future-enhancements.md) for anything out of v1.0).

## Related Documents

[milestone-tracker](milestone-tracker.md) · [task-breakdown](task-breakdown.md) · [risk-register](risk-register.md)
