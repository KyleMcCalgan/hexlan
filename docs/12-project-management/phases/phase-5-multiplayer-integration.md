# Phase 5: Multiplayer Integration

> **Maturity:** Planning baseline v0.1 · **Area:** Project management · **Phases:** 5 · **Last reviewed:** 2026-12-20

## Purpose

Connect the proven transport (Phase 2) to the finished engine and interface through `HostSession` and `ClientSession`, adding identity, rejoin, hardening and resume.

## Objective

Reach Gate G5: groups play complete mixed-device games offline, with either platform hosting, and recover from realistic disruptions.

## Prerequisites

G2 passed (GO or GO with constraints), G3 and G4 passed. Designs: [04-networking](../../04-networking/networking-overview.md), [11-security-and-reliability](../../11-security-and-reliability/threat-model.md).

## Milestones

### P5-M1 Host/Client sessions and real lobby
**Objective:** The lobby works over real connections.
**Tasks**
- P5-M1-T1 `HostSession` and `ClientSession` implementing `GameSession` ([session-abstraction](../../02-architecture/session-abstraction.md)); run the shared contract tests.
- P5-M1-T2 Lobby flow: add players one at a time by QR, name/colour, ready, start ([lobby-synchronisation](../../04-networking/lobby-synchronisation.md)); host-controlled seat order (Q-15).
- P5-M1-T3 Pairing UI from the PoC rebuilt with the design system (camera pairing mode, pairing code, error messages).
**Acceptance criteria:** Three phones in a lobby; seat capacity, kick and leave behave; contract tests green.
**Risks:** R-01, R-13.

### P5-M2 State synchronisation, size and timing
**Tasks**
- P5-M2-T1 STATE and STATE_UPDATE with version checks, `viewHash`, ACTION/ACK/REJECT, idempotency ([game-state-synchronisation](../../04-networking/game-state-synchronisation.md)).
- P5-M2-T2 Optimistic UI limited to pending indicators (no speculative state).
- P5-M2-T3 Measure message size and action latency on devices; compare with [performance-budgets](../../09-testing-and-quality/performance-budgets.md).
**Acceptance criteria:** Clients never diverge in a 200-action scripted game; p95 action round trip < 300 ms on LAN.
**Risks:** R-14, R-19.

### P5-M3 Identity and rejoin
**Tasks**
- P5-M3-T1 Seat tokens, session ids, rotation on rejoin, take-over rules ([session-and-identity](../../04-networking/session-and-identity.md)).
- P5-M3-T2 Rejoin flow: client taps "Rejoin", scans host's rejoin OFFER, shows ANSWER ([disconnection-and-reconnection](../../04-networking/disconnection-and-reconnection.md)); auto-pause and resume ([host-lifecycle](../../04-networking/host-lifecycle.md)).
- P5-M3-T3 Honest UX copy about the two scans required (R-13).
**Acceptance criteria:** A killed client rejoins its seat with its hand intact; a wrong token is rejected; a stale OFFER fails cleanly.
**Risks:** R-13.

### P5-M4 Validation hardening and adversarial tests
**Tasks**
- P5-M4-T1 Full inbound pipeline ([message-validation-and-session-integrity](../../11-security-and-reliability/message-validation-and-session-integrity.md)); rate limits and abuse thresholds.
- P5-M4-T2 Adversarial client harness: oversize, malformed, wrong-turn, replayed, forged-actor, flood, secret-probing.
- P5-M4-T3 Fuzz tests of decode paths; review of the projection allow-list for leaks.
**Acceptance criteria:** Adversarial suite passes; a network capture of a game shows no other seat's hidden data.
**Risks:** R-12, R-19.

### P5-M5 Disconnection and lifecycle on devices
**Tasks**
- P5-M5-T1 Presence indicators, pause overlay, wait/continue-without options ([failure-handling](../../11-security-and-reliability/failure-handling.md)).
- P5-M5-T2 Wake lock and lifecycle handling ([app-lifecycle-and-keep-awake](../../07-platforms-and-distribution/app-lifecycle-and-keep-awake.md)).
- P5-M5-T3 Real-device lifecycle test matrix with the real app, both host platforms.
**Acceptance criteria:** Every row in the matrix has a recorded outcome; user messaging matches behaviour.
**Risks:** R-03.

### P5-M6 Persistence, resume and mixed-device game
**Tasks**
- P5-M6-T1 Host autosave with double-slot writes after every accepted action ([game-recovery](../../08-storage-and-data/game-recovery.md)); client session record for rejoin.
- P5-M6-T2 Resume a hosted game after host app kill: all clients re-pair and keep seats.
- P5-M6-T3 Complete mixed-device games, 3 and 4 players, both host platforms; save/export/import across platforms.
- P5-M6-T4 G5 report.
**Acceptance criteria:** G5 checklist complete.
**Risks:** R-03, R-20.

## Gate G5

[Criteria](../../09-testing-and-quality/acceptance-criteria.md#g5-multiplayer-integration-phase-5).

## Related Documents

[phase-plan](../phase-plan.md) · [networking-testing](../../09-testing-and-quality/networking-testing.md) · [real-device-testing](../../09-testing-and-quality/real-device-testing.md)
