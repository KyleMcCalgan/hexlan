# Phase 0: Requirements and Investigation

> **Maturity:** Planning baseline v0.1 · **Area:** Project management · **Phases:** 0 · **Last reviewed:** 2026-12-20

## Purpose

Turn the handoff into a reviewed, implementation-ready documentation baseline and collect the owner decisions and test devices that later phases need.

## Status

The documentation baseline (this `docs/` tree) is **delivered in draft** by the architecture review. What remains is owner review and answers. Phase 0 has no application code.

## Objective

Reach Gate G0: every major assumption is written down, blocking questions are answered or consciously deferred, and test hardware is identified.

## Prerequisites

None.

## Milestones

### P0-M1 Review and baseline the documentation
**Objective:** The owner has read the review and the doc set and accepted or amended it.
**Tasks**
- P0-M1-T1 Owner reads [architecture-review](../../00-review/architecture-review.md) and [changes-from-handoff](../../00-review/changes-from-handoff.md); records disagreements in [decision-log](../decision-log.md).
- P0-M1-T2 Owner skims each area's overview doc; flags anything that contradicts intent.
- P0-M1-T3 Agent resolves flagged items; updates status labels (RECOMMENDED → DECIDED for accepted items).
- P0-M1-T4 Run the doc consistency checks ([agent-workflow](../../10-development-and-workflow/agent-workflow.md)).
**Deliverables:** Updated decision log; docs at "Planning baseline v1.0" maturity.
**Acceptance criteria:** Each finding F-01..F-26 has a recorded owner response (accept / modify / reject); checks pass.
**Risks:** R-18 (doc drift).

### P0-M2 Resolve blocking questions
**Objective:** Answer the questions that block Phases 1 to 4.
**Tasks**
- P0-M2-T1 Answer or defer Q-01 (name), Q-02 (devices), Q-03 (minimum OS), Q-04 (Android verification route), Q-11 (repository visibility), Q-22 (licence).
- P0-M2-T2 Review the `[CONFIRM]` rules in [rules-reference](../../03-game-engine/rules-reference.md); answer Q-12 (can complete by the Phase 3 start rather than now).
- P0-M2-T3 Approve or redirect the visual direction (Q-09), needed before P4-M1.
**Deliverables:** Open-questions table updated; decision-log entries.
**Acceptance criteria:** No blocking question is without an answer or a recorded deferral with a working default.
**Risks:** R-09 (IP), R-06 (verification).

### P0-M3 Test devices and accounts
**Objective:** Obtain the hardware and accounts that Phase 2 needs.
**Tasks**
- P0-M3-T1 Inventory owned devices; fill [real-device-testing](../../09-testing-and-quality/real-device-testing.md) device table (at least one iPhone and one Android phone; ideally two of each, plus a router that allows client-to-client traffic).
- P0-M3-T2 Fill reference devices for performance ([performance-budgets](../../09-testing-and-quality/performance-budgets.md), Q-17).
- P0-M3-T3 Create the GitHub repository (visibility per Q-11), enable Pages and Actions, protect `main`.
- P0-M3-T4 Start the Android developer verification registration if Q-04 chose a route needing lead time ([apk-build-and-signing](../../07-platforms-and-distribution/apk-build-and-signing.md)).
- P0-M3-T5 Install tooling per [development-setup](../../10-development-and-workflow/development-setup.md) on the owner's machine and one clean machine/container to prove it.
**Deliverables:** Device table; repository; accounts.
**Acceptance criteria:** At least one iOS and one Android phone are available and can browse the internet and join the same Wi-Fi.
**Risks:** R-11 (device availability).

## Gate G0

Criteria in [acceptance-criteria](../../09-testing-and-quality/acceptance-criteria.md#g0-planning-complete-phase-0). Report: `gates/g0-report.md` (from the template in [gates/README](../gates/README.md)).

## If the owner has only one phone type

Phase 2 cannot reach its verdict. Borrow a device (a friend's) for the PoC sessions; do not assume results.

## Related Documents

[phase-plan](../phase-plan.md) · [open-questions](../open-questions.md) · [roadmap](../../01-project-overview/roadmap.md)
