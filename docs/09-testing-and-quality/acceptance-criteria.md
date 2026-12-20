# Acceptance Criteria

> **Maturity:** Planning baseline v0.1 · **Area:** Quality · **Phases:** all · **Last reviewed:** 2026-12-20

## Purpose

Objective, checkable criteria for each phase gate and for release. A criterion is met only when demonstrated and recorded; things not shown on real devices are **UNVERIFIED**.

## Gate criteria by phase

### G0: Planning complete (Phase 0)
- [ ] Owner has answered or consciously deferred each blocking question in [open-questions](../12-project-management/open-questions.md) (Q-01 name, Q-02 devices, Q-03 minimum OS, Q-04 Android verification route, Q-11 repository visibility, Q-12 rules confirmations)
- [ ] Documentation set reviewed; link/label checks pass
- [ ] Test devices identified ([real-device-testing](real-device-testing.md))

### G1: Foundation (Phase 1)
- [ ] One commit builds a PWA and a debug APK in CI
- [ ] PWA deployed to a Pages URL; installed on a real iPhone; **airplane-mode cold launch works**
- [ ] APK installed on a real Android phone; launches; version screen shows build info
- [ ] Lint boundaries enforced (a failing fixture proves it)
- [ ] Service worker absent in the APK, present on web; update prompt flow demonstrated
- [ ] Docs describe the real commands ([development-setup](../10-development-and-workflow/development-setup.md))

### G2: Networking feasibility (Phase 2) **go/no-go**
- [ ] Criteria in [poc-plan](../04-networking/poc-plan.md#gate-g2): ≥ 95% of 20 consecutive pairings per required combination in at least one network variant within 60 s; 60-minute soak with ≥ 3 clients; p95 RTT < 150 ms; lifecycle characterised; negative control fails cleanly
- [ ] Decision recorded; ADR-003 updated; `platform-compatibility` filled with results
- [ ] Minimum OS versions (Q-03) decided from evidence

### G3: Engine (Phase 3)
- [ ] Every rule section has tests; traceability report clean
- [ ] Coverage thresholds met ([testing-strategy](testing-strategy.md))
- [ ] 10,000 bot games per player count, zero invariant violations; failures replayable
- [ ] Projection secrecy tests pass; replay equals live for all simulated games
- [ ] `[CONFIRM]` rules resolved by the owner (Q-12)

### G4: Interface (Phase 4)
- [ ] A complete game (3 and 4 players, hot-seat and with bots) is playable on phones from setup to victory
- [ ] All screens usable at 360 x 640 and with 150% text; axe has no serious issues
- [ ] Performance budgets met on the reference devices ([performance-budgets](performance-budgets.md))
- [ ] Visual direction implemented; no reference-game assets ([legal-and-ip](../01-project-overview/legal-and-ip.md))

### G5: Multiplayer integration (Phase 5)
- [ ] A **complete mixed-device game with no internet** is played in each host platform (Android-hosted, iOS-hosted), 3 or 4 players
- [ ] Rejoin works after: client app kill, client lock, airplane toggle; host resume from save works with all clients
- [ ] Adversarial client suite passes; no hidden-information leaks
- [ ] Saves: kill tests pass; export/import works across platforms

### G6: Release (Phase 6)
- [ ] All MUST requirements in [requirements](../01-project-overview/requirements.md) are demonstrated or have a recorded waiver
- [ ] Beta game night completed with at least 6 people, issues triaged
- [ ] 2-player rules decision made (ship experimental or validated)
- [ ] Signed APK installs and updates on a real device; Android developer verification route confirmed (ADR-008)
- [ ] Legal checklist completed ([legal-and-ip](../01-project-overview/legal-and-ip.md))
- [ ] Docs match shipped behaviour; release notes written; known issues listed

## Product-level success criteria (from the handoff)

| Criterion | Measure |
|---|---|
| iPhone PWA installs and runs offline | G1 demonstration, repeated at G6 |
| Android APK installs and runs | G1, G6 |
| Cross-platform play with either as host | G2 (feasibility), G5 (integrated) |
| A full game with no internet | G5, G6 |
| Rules correct and tested | G3 |
| Reconnect / recover after a drop | G5 (rejoin and resume), described honestly in the UI |
| Looks and feels polished | G4, G6 (beta feedback) |
| Maintainable | Docs current; architecture boundaries enforced; ADRs for decisions |

## How to record

Each gate has a short report in `docs/12-project-management/gates/` (created at the gate): checklist with PASS / FAIL / UNVERIFIED, evidence links, decisions, and sign-off line by the owner. [milestone-tracker](../12-project-management/milestone-tracker.md) links to it.

## Related Documents

[phase-plan](../12-project-management/phase-plan.md) · [testing-strategy](testing-strategy.md) · [requirements](../01-project-overview/requirements.md)
