# Roadmap

> **Maturity:** Planning baseline v0.1 · **Area:** Overview · **Phases:** all · **Last reviewed:** 2026-12-20

> **Superseded in part by [D-051](../12-project-management/decision-log.md):** Phase 4 (a full UI against `LocalSession`, hot-seat and bots) is replaced by slice S1: a network-first playable slice with a plain placeholder UI, tested by two people on real devices. Polished UI work follows it. Follow the [milestone-tracker](../12-project-management/milestone-tracker.md) for the current order.

## Purpose

The high-level path from planning to release. Milestone-level detail is in [12-project-management](../12-project-management/phase-plan.md).

## Overview

The handoff's six phases are kept. The review changes the *shape*: networking and engine run in parallel, a gate sits between them and the UI, and a walking skeleton comes first.

```mermaid
flowchart LR
    P0["Phase 0\nPlanning and investigation"] --> G0{{"G0"}}
    G0 --> P1["Phase 1\nFoundation + walking skeleton"]
    P1 --> G1{{"G1"}}
    G1 --> P2["Phase 2\nNetworking PoC (devices)"]
    G1 --> P3["Phase 3\nGame engine"]
    P2 --> G2{{"G2 go / no-go"}}
    P3 --> G2
    G2 --> P4["Phase 4\nGame interface (GameSession)"]
    P4 --> G4{{"G4"}}
    G4 --> P5["Phase 5\nMultiplayer integration"]
    P5 --> G5{{"G5"}}
    G5 --> P6["Phase 6\nPolish and release"]
    P6 --> G6{{"G6 release"}}
```

| Phase | Outcome | Size | Gate question |
|---|---|---|---|
| 0 | Docs baseline, owner decisions, test devices | S | Is every major assumption written down? |
| 1 | Installable PWA and signed-debug APK from CI, offline launch | M | Do both channels run the same app? |
| 2 | Phones exchange messages offline in every combination | L | **Does WebRTC work on real phones?** |
| 3 | Complete rules engine, tested, simulated | L | Do 10,000 bot games finish with no invariant violations? |
| 4 | Playable UI against `LocalSession` (hot-seat + bots) | XL | Can a full game be played on phones, one device? |
| 5 | Real multiplayer, reconnection, saves | L | Can a group finish a mixed-device game offline? |
| 6 | Branding, polish, release, beta game night | M | Are the success criteria in the acceptance doc met? |

Sizes are T-shirt sizes (S about 1 to 2 weeks of focused agent-plus-owner work; XL about 6+), not commitments.

## If Gate G2 fails

Exit options, in order of preference. Detail in [poc-plan](../04-networking/poc-plan.md#gate-g2).

1. **GO with constraints**, such as "Android must be the hotspot owner" or "iOS may join but not host", with the UI adapted.
2. Adopt an Android-only native helper to inject local candidates (INVESTIGATING).
3. Re-scope to **single-device hot-seat plus Android-hosted multiplayer**.
4. Reconsider native iOS (Apple Developer Programme, TestFlight, sideload channels). This reverses DECIDED principle G-7 and needs a new ADR.

## Post-release

[future-enhancements](../12-project-management/future-enhancements.md).

## Related Documents

[phase-plan](../12-project-management/phase-plan.md) · [milestone-tracker](../12-project-management/milestone-tracker.md)
