# CI/CD

> **Maturity:** Planning baseline v0.1 · **Area:** Workflow · **Phases:** 1, 6 · **Last reviewed:** 2026-12-20

## Purpose

Specify GitHub Actions workflows for checking, building, deploying and releasing, with least-privilege and no secrets exposure.

## Workflows

| Workflow | Trigger | Jobs |
|---|---|---|
| `ci.yml` | PR and push to `main` | install (cached), lint, typecheck, unit/property tests with coverage, docs check, build web, build Android debug APK (artefact), bundle-size check, engine smoke simulation (1,000 games per player count) |
| `e2e.yml` | PR (or nightly) | Playwright: Chromium and WebKit, offline checks, sub-path serving |
| `nightly.yml` | schedule | 100,000-game random-bot simulation, engine benchmarks, dependency audit, licence report, full e2e |
| `deploy-pages.yml` | push to `main` and manual dispatch during Phases 1 to 5; **tag `v*` from P6-M2** (D-041) | lint, typecheck, test, build web with `VITE_BASE`, upload and deploy Pages. Skipped until the repository variable `PAGES_ENABLED` is `true` |
| `release-apk.yml` | tag `v*` | build signed release APK, verify, checksum, create GitHub Release with assets and notes |
| `codeql.yml` (optional) | weekly | static analysis |

## Status (P1-M2)

Implemented: `ci.yml` (one `verify` job: lint, typecheck, format check, tests, banned terms, docs check, licence report, advisory `npm audit`, PWA build with the Pages base path, `dist` artefact), `deploy-pages.yml` (written, **not enabled**), Dependabot for npm and Actions. Added in P1-M3: `e2e.yml` (Playwright on Chromium and WebKit, one job for WebKit and two halves for Chromium, which runs every test, because of the 20-minute limit; offline, install, update and sub-path tests) and source-map removal in `deploy-pages.yml` (its offline smoke test was removed by D-058). `ci.yml` also runs `check:contrast`. Not yet: the debug-APK job (needs the P1-M4 `android/` project), coverage, bundle-size check, e2e, nightly, release workflows. Actions are pinned by commit SHA with the version in a comment.

## Pipeline sketch

```mermaid
flowchart LR
    PR[Pull request] --> CI[ci.yml: lint, typecheck, test, build, size]
    CI --> E2E[e2e.yml]
    E2E --> Merge[Merge to main]
    Merge --> Tag[Tag vX.Y.Z]
    Tag --> Pages[deploy-pages.yml]
    Tag --> APK[release-apk.yml]
    Pages --> Smoke[Post-deploy smoke]
    APK --> Release[GitHub Release]
```

## Rules

1. **Least privilege:** `permissions: contents: read` by default; elevate per job (`pages: write`, `id-token: write`, `contents: write` for releases).
2. **Pin actions** by commit SHA; Dependabot updates them.
3. **Secrets** only in the release job, only on tags from protected branches; use environments with required reviewers for the signing environment.
4. **Caches:** npm cache keyed on the lockfile; Gradle cache; Playwright browsers cache.
5. **Reproducibility:** `npm ci`; Node from `.node-version` (24) and JDK 21 via `setup-node` and `setup-java` (Temurin); Gradle wrapper committed.
6. **Artefacts:** debug APK, coverage report, simulation reports, bundle stats, kept for 30 days; release assets permanent.
7. **Fail fast on boundaries:** lint boundary violations, banned terms (`tools/check-banned-terms`), docs check failures fail the PR.
8. **No deploy from PRs**; previews (if any) from trusted branches only.
9. **Docs check** (`npm run check:docs`): relative links resolve; every doc has the maturity line and a Purpose heading; status labels are from the allowed list; requirement and finding ids referenced exist; milestone ids match [phase-plan](../12-project-management/phase-plan.md).
10. **Licences:** the licence report fails on copyleft or unknown licences in runtime dependencies.

## Release job outline (Android)

1. Checkout tag; set up Node, JDK.
2. `npm ci`, `npm run build:android`, `npx cap sync android`.
3. Decode the keystore from the secret to a temp file outside the workspace; set Gradle signing properties from env.
4. `./gradlew assembleRelease`; `apksigner verify --print-certs`; `aapt dump badging` and assert package id, version, min/target SDK, permissions.
5. Compute SHA-256; upload `app-release.apk` and `.sha256` to the Release; add release notes from the changelog.
6. Delete the keystore file; mask logs.

## Branch protection and review

While the owner is the only developer, `main` has no required checks and no required pull request (D-058). Force pushes and deletion stay blocked and history stays linear. `ci.yml` and `e2e.yml` still run on every push to `main` and report failures without blocking the deploy. Run lint, typecheck and the tests that cover a change before pushing. Restore the required checks before anyone else contributes or the first public release.

## Monitoring and cost

Public repositories get free Actions minutes. Keep the nightly runtime under about 20 minutes. If the repository becomes private, revisit the cost of Pages and minutes.

## Related Documents

[development-setup](development-setup.md) · [apk-build-and-signing](../07-platforms-and-distribution/apk-build-and-signing.md) · [github-pages-deployment](../07-platforms-and-distribution/github-pages-deployment.md)
