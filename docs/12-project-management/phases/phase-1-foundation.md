# Phase 1: Foundation and Walking Skeleton

> **Maturity:** Planning baseline v0.1 · **Area:** Project management · **Phases:** 1 · **Last reviewed:** 2026-12-20

## Purpose

Create the repository, toolchain, CI and a **walking skeleton**: an installable PWA and a debug APK that run the same trivial app on real devices, offline.

## Objective

Reach Gate G1. Everything later builds on this; it also de-risks distribution (REQ-DIST-*) early.

## Prerequisites

Phase 0 gate G0 (repository exists; tooling installed; Q-01 may remain open, a codename is used).

## Milestones

### P1-M1 Toolchain, versions and lint boundaries
**Objective:** A reproducible project that builds, lints, type-checks and tests locally.
**Tasks**
- P1-M1-T1 Scaffold Vite + React + TypeScript (strict) per [technology-stack](../../02-architecture/technology-stack.md); verify current versions at scaffold time and record them.
- P1-M1-T2 Create the source layout and empty module entry points ([application-structure](../../02-architecture/application-structure.md)).
- P1-M1-T3 Configure ESLint with the import-boundary rules; add a deliberately-failing fixture to prove enforcement.
- P1-M1-T4 Configure Vitest, Prettier (options in `package.json`), path aliases, npm scripts and the Node version file (`.node-version`; the JDK version is set in CI and in development-setup).
- P1-M1-T5 Add `src/brand/brand.ts` with the codename and the banned-terms check script.
**Deliverables:** Working `npm run lint|typecheck|test|build`; boundary fixture.
**Acceptance criteria:** Clean clone → documented commands succeed; fixture fails lint when included; no `any` lint exceptions.
**Docs to update:** development-setup, technology-stack (versions).
**Risks:** R-15, R-08.

### P1-M2 Continuous integration
**Objective:** Every push is verified; main is releasable.
**Tasks**
- P1-M2-T1 GitHub Actions workflow: install (lockfile), lint, typecheck, test, build PWA; pinned action versions; least-privilege permissions.
- P1-M2-T2 Android job: JDK 21 + Android SDK, build debug APK, upload artifact.
- P1-M2-T3 Licence check and `npm audit` (warning level) steps; docs link checker step.
- P1-M2-T4 Pages deployment job on `main` with correct base path ([github-pages-deployment](../../07-platforms-and-distribution/github-pages-deployment.md)).
**Deliverables:** Green CI; artifact download of the APK.
**Acceptance criteria:** A PR shows required checks; a merged commit deploys to Pages; the APK artifact installs on a test phone.
**Risks:** R-15.

### P1-M3 Web PWA shell and offline
**Objective:** Installable, offline-capable web app.
**Tasks**
- P1-M3-T1 Manifest (placeholder icons per [application-icons](../../13-assets-and-branding/application-icons.md)), `vite-plugin-pwa` in prompt-update mode, precache list.
- P1-M3-T2 SPA navigation without server fallback (hash or in-app routing; see ADR-004/[github-pages-deployment](../../07-platforms-and-distribution/github-pages-deployment.md)).
- P1-M3-T3 Update prompt and a version/build screen showing commit, protocol, rules and save-format versions.
- P1-M3-T4 Storage persistence request and a storage-status stub ([persistence-overview](../../08-storage-and-data/persistence-overview.md)).
- P1-M3-T5 Offline tests (Playwright with network disabled; manual airplane-mode launch checklist).
**Deliverables:** Deployed PWA; offline checklist results.
**Acceptance criteria:** Lighthouse installable; cold launch offline in a browser profile; update prompt demonstrated with two builds.
**Risks:** R-10.

### P1-M4 Capacitor Android shell
**Objective:** The same web build runs inside a Capacitor Android app.
**Tasks**
- P1-M4-T1 Add Capacitor at the versions in the stack doc; `appId` placeholder; targetSdk 36 (not 37, see F-09).
- P1-M4-T2 Disable the service worker inside Capacitor (feature-detect) and bundle assets locally.
- P1-M4-T3 Declare the camera permission and wire the WebView permission callback (stub screen to be exercised in P2-M2).
- P1-M4-T4 Debug signing in CI; documented local build.
**Deliverables:** Installable debug APK.
**Acceptance criteria:** APK installs on a physical Android phone and shows the same version screen as the PWA; works in airplane mode.
**Risks:** R-06.

### P1-M5 Walking skeleton on real devices
**Objective:** Prove the whole delivery path on real hardware and record how.
**Tasks**
- P1-M5-T1 Install the PWA on a real iPhone via Safari Add to Home Screen; run the airplane-mode launch test.
- P1-M5-T2 Install the APK on a real Android phone; run the airplane-mode launch test.
- P1-M5-T3 Document actual steps and any surprises in [pwa-overview](../../07-platforms-and-distribution/pwa-overview.md) and [ios-compatibility](../../07-platforms-and-distribution/ios-compatibility.md).
- P1-M5-T4 Write the G1 report.
**Deliverables:** Device test record; docs corrections.
**Acceptance criteria:** G1 checklist complete.
**Risks:** R-11, R-10.

## Gate G1

[Criteria](../../09-testing-and-quality/acceptance-criteria.md#g1-foundation-phase-1). Report `gates/g1-report.md`.

## Related Documents

[phase-plan](../phase-plan.md) · [ci-cd](../../10-development-and-workflow/ci-cd.md) · [android-and-capacitor](../../07-platforms-and-distribution/android-and-capacitor.md)
