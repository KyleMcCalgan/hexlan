# Phase 6: Polish and Release

> **Maturity:** Planning baseline v0.1 · **Area:** Project management · **Phases:** 6 · **Last reviewed:** 2026-12-20

## Purpose

Finish the brand, performance, accessibility and release engineering; verify with real players; ship.

## Objective

Reach Gate G6: all MUST requirements demonstrated, a beta game night held, signed APK and public PWA released with accurate documentation.

## Prerequisites

G5 passed; Q-01 (name) decided and cleared; Q-04 route in place; Q-22 licence decided.

## Milestones

### P6-M1 Brand and assets
**Tasks**
- P6-M1-T1 Apply the final name and identity ([brand-direction](../../13-assets-and-branding/brand-direction.md)); change `appId`/base path **only if still unpublished**.
- P6-M1-T2 Final icons and splash ([application-icons](../../13-assets-and-branding/application-icons.md)); sound is decided and built (D-077).
- P6-M1-T3 Asset register complete; licences and attributions in About ([licensing-and-attribution](../../13-assets-and-branding/licensing-and-attribution.md)).
- P6-M1-T4 Legal/IP checklist pass.
**Acceptance criteria:** Banned-terms check clean; every asset has provenance.
**Risks:** R-09.

### P6-M2 Release engineering and verification dry run
**Tasks**
- P6-M2-T1 Production signing key generated, backed up offline, documented ([apk-build-and-signing](../../07-platforms-and-distribution/apk-build-and-signing.md)).
- P6-M2-T2 Release workflow: tagged build → signed APK, checksums, release notes, Pages deploy ([release-and-update-process](../../07-platforms-and-distribution/release-and-update-process.md)).
- P6-M2-T3 Dry run: install the signed APK on a clean device; install over an older version; verify under the Android developer verification route (Q-04).
- P6-M2-T4 Update-compatibility rehearsal: old/new protocol and rules versions produce the documented "update required" messages.
**Acceptance criteria:** A tagged commit produces all artefacts without manual steps beyond signing secrets; upgrade preserves saves.
**Risks:** R-06, R-15.

### P6-M3 Performance and accessibility audit
**Tasks**
- P6-M3-T1 Performance profiling on the lowest-end reference devices; fix regressions against budgets.
- P6-M3-T2 Accessibility re-audit with real assistive tech; fix.
- P6-M3-T3 Offline audit: a full game with network requests monitored; zero external requests.
**Acceptance criteria:** Budgets met; no serious accessibility issues; offline audit clean.
**Risks:** R-14.

### P6-M4 Playtest, beta night and two-player decision
**Tasks**
- P6-M4-T1 Beta night with at least 6 people on mixed devices; observation protocol and feedback form; triage issues into must-fix / later.
- P6-M4-T2 Decide two-player status: ship as experimental or validated, based on simulation statistics and playtest (Q-05).
- P6-M4-T3 Fix must-fix issues; re-test on devices.
**Acceptance criteria:** No known data-loss or hidden-information issue open; triage list recorded.
**Risks:** R-17, R-13.

### P6-M5 Documentation sync
**Tasks**
- P6-M5-T1 Update every doc to match shipped behaviour; promote status labels to IMPLEMENTED; archive obsolete text.
- P6-M5-T2 Write user-facing guide (install, host, join, rejoin) and troubleshooting.
- P6-M5-T3 Final doc consistency run (links, labels, ids).
**Acceptance criteria:** No doc contradicts the app; consistency checks green.
**Risks:** R-18.

### P6-M6 Release
**Tasks**
- P6-M6-T1 Release checklist ([release-and-update-process](../../07-platforms-and-distribution/release-and-update-process.md)); publish tag, APK, checksums, Pages site.
- P6-M6-T2 G6 report; mark the roadmap; open a post-release backlog from [future-enhancements](../future-enhancements.md).
**Acceptance criteria:** G6 checklist complete; owner sign-off.

## Gate G6

[Criteria](../../09-testing-and-quality/acceptance-criteria.md#g6-release-phase-6).

## Related Documents

[phase-plan](../phase-plan.md) · [release-and-update-process](../../07-platforms-and-distribution/release-and-update-process.md) · [legal-and-ip](../../01-project-overview/legal-and-ip.md)
