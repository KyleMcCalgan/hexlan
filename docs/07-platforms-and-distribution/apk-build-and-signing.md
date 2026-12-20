# APK Build and Signing

> **Maturity:** Planning baseline v0.1 · **Area:** Platforms · **Phases:** 1, 6 · **Last reviewed:** 2026-12-20

## Purpose

How the Android APK is built reproducibly, signed safely and verified, and the developer-verification considerations (F-08, E-11).

## Pipeline

```mermaid
flowchart LR
    A[npm ci] --> B[build:android - Vite, VITE_TARGET=android]
    B --> C[npx cap sync android]
    C --> D[Gradle assembleRelease]
    D --> E[apksigner sign + verify]
    E --> F[SHA-256 checksum]
    F --> G[GitHub Release asset]
```

Local commands (planned): `npm run build:android`, `npx cap sync android`, `cd android && ./gradlew assembleDebug` or `assembleRelease`. CI does the same on tag pushes ([ci-cd](../10-development-and-workflow/ci-cd.md)).

## Versioning

- `versionName` = the semantic version of the app (`1.2.3`), single source of truth in `package.json`.
- `versionCode` = `major * 10000 + minor * 100 + patch` (monotonic integer; pre-releases add a build counter in the CI via an environment override). A script `tools/version.mjs` writes both into Gradle properties and into the web build's `appVersion` constant.
- The **protocol** and **rules** versions are separate integers ([message-protocol](../04-networking/message-protocol.md)); they change rarely.

## Signing

| Item | Decision |
|---|---|
| Key | One release keystore (RSA 4096 or EC), generated once, **never committed** |
| Storage | Encrypted offline backups in at least two places (password manager attachment and an offline drive) |
| CI secrets | Base64 keystore, store password, key alias, key password in GitHub Actions secrets; used only on tag builds from the default branch |
| Scheme | APK Signature Scheme v2 and v3 via Gradle `signingConfigs` / `apksigner` |
| Debug builds | Debug keystore; **never distributed publicly** |
| Key loss | Users must uninstall and reinstall; saved data is lost (export is the safeguard). Document in the incident runbook |
| Rotation | Possible with key rotation in APK Signature Scheme v3; out of scope until needed |

## Developer verification (ADR-008)

Google is phasing in verification for apps installed on certified devices: starting in selected countries from late September 2026 and expected globally in 2027 (E-11; details and dates are in flux). Plan:

1. Register the package name and signing key in the verification console (the owner chose the free limited-distribution route, D-036; the paid full account stays the fallback).
2. Keep the registered identity stable: **same package id and signing key forever**.
3. Test the install flow on a device with verification enforced in P6-M2; document what users see for unverified and verified apps.
4. Keep a PWA-on-Android path as the fallback.

## Release checklist (APK)

- [ ] Version bumped and tagged
- [ ] `assembleRelease` succeeded in CI; APK signed and `apksigner verify` passed
- [ ] `aapt dump badging`: package id, versionName/Code, minSdk 24, targetSdk 36, permissions as expected (no extras)
- [ ] Installed over the previous release on a real device (update path works, data preserved)
- [ ] Fresh install works on min and latest Android in the matrix
- [ ] SHA-256 checksum published
- [ ] Release notes written (no reference-game names)
- [ ] Installation guide updated

## Security notes

- Do not print secrets in CI logs; use masked secrets; restrict the signing job to tags.
- Pin third-party GitHub Actions by commit SHA.
- Generate an SBOM or dependency licence report as a release artefact ([licensing-and-attribution](../13-assets-and-branding/licensing-and-attribution.md)).
- Users verify the file with the published checksum; the signing certificate fingerprint is published in the README.

## Testing and Validation

CI builds a debug APK on every PR and uploads it as an artefact; release builds only on tags; a smoke script runs `aapt` checks on the artefact.

## Related Documents

[ADR-008](../02-architecture/architecture-decisions/adr-008-android-distribution-and-signing.md) · [android-and-capacitor](android-and-capacitor.md) · [release-and-update-process](release-and-update-process.md)
