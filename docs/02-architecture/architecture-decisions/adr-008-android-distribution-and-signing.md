# ADR-008: Android distribution, signing and developer verification

> **Status:** RECOMMENDED · **Date:** 2026-12-20 · **Deciders:** owner (Q-04) · **Phases:** 1, 6

## Context

The handoff distributes a signed APK outside Play, with GitHub Releases as the likely channel. Google is introducing **developer verification** for apps installed on certified Android devices: effective in the first countries from late September 2026 and globally during 2027 (E-11, F-08). Sources differ on exact country lists and dates; verify before release. The programme includes a free limited-distribution account and a paid full account (US$25 one-off), and an "advanced flow" lets users install unverified apps with extra friction.

## Decision

1. **Plan for verification.** Register the package name and signing key with Google's developer verification before the first public release (RECOMMENDED: the free limited-distribution path suits a friends-and-family beta of up to 50 devices; the US$25 full account suits a public release). The owner chose the free limited-distribution route (D-036, Q-04 closed); eligibility and registration steps are unconfirmed and nothing is registered yet.
2. **Signing.** Create one release keystore, back it up in at least two offline places, and store the upload secrets in GitHub Actions secrets. Never commit them. Losing the key means users must uninstall to update.
3. **Channels:** GitHub Releases (signed APK plus SHA-256 checksum), and a documented sideload guide. F-Droid and Play are possible later and are out of scope.
4. **Update path:** the app checks (when online, optional) the latest release version; it displays a notice and links to the download. No silent self-update.
5. **Version codes** are monotonic integers derived from the semantic version by a script.
6. **Install instructions** mention "Install unknown apps", Play Protect warnings and the verification "advanced flow".

## Consequences

- A small cost and registration step is on the release critical path (R-06).
- Distribution to the general public may be restricted by region as the programme rolls out; keep a fallback of PWA install on Android.
- CI must produce the same APK reproducibly enough to verify checksums.

## Alternatives considered

| Option | Why not |
|---|---|
| Publish on Play Store | Fee, review, policy exposure, and the IP risk (F-10); not needed for an owner-and-friends game. |
| Ignore verification | May break installs on certified devices in covered regions. |
| PWA-only on Android | Loses the confirmed APK decision; keep as fallback. |

## Validation

Dry-run in P6-M2: install a verified-signed release on a clean Android 14+ device; document the user flow with screenshots.

## Related

[apk-build-and-signing](../../07-platforms-and-distribution/apk-build-and-signing.md) · [release-and-update-process](../../07-platforms-and-distribution/release-and-update-process.md) · E-11 · F-08
