# Release and Update Process

> **Maturity:** Planning baseline v0.1 · **Area:** Platforms · **Phases:** 1, 6 · **Last reviewed:** 2026-12-27

## Purpose

Define how versions are numbered, released, announced and kept compatible across a PWA that updates itself and an APK that does not (F-07).

## Version identifiers

| Identifier | Meaning | Where |
|---|---|---|
| App version | Semantic `MAJOR.MINOR.PATCH` | `package.json`, About screen, release tag `vX.Y.Z` |
| Build number | CI run number / Android `versionCode` | About |
| `PROTOCOL_VERSION` | Wire compatibility | QR payload, `HELLO` |
| `RULES_VERSION` | Rule semantics (affects outcomes) | `HELLO`, saves |
| Save format version | Storage compatibility | Saves, settings |

## Compatibility policy

1. Two devices can play together **only if `PROTOCOL_VERSION` and `RULES_VERSION` match exactly**. The app version may differ.
2. Within a minor series, `PROTOCOL_VERSION` and `RULES_VERSION` do not change. A change to either requires at least a **minor** bump and release notes saying "all players must update".
3. The pairing screen names the device that is behind ("This phone has version 1.1; the host has 1.2. Update this phone."), because the QR carries the protocol version and the handshake carries the rest.
4. Saves are readable by newer app versions through migrations; **never** by older ones.
5. The previous protocol version is not supported in parallel (v1.0 decision; reconsider if the user base grows).

## Version numbers and release notes (as built, D-114)

Versions count from 0.1.0 (2026-12-22). They are **0.x while the app is in playtests**; 1.0.0 is the first release after them.

| Change | New number |
|---|---|
| `PROTOCOL_VERSION` or `RULES_VERSION` changes | At least the next minor (0.6.0 to 0.7.0), marked in the notes: everyone has to update |
| A round of new features without that | The next minor, not marked |
| Only fixes | The next patch (0.6.0 to 0.6.1) |

**One exception:** 0.7.2 has a new `PROTOCOL_VERSION` (13), and the owner chose a patch number for it (D-120). The app marks it as "everyone has to update" all the same, because the sign follows from the protocol and not from the number.

The notes are part of the app, so they can be read offline; nothing is fetched. To add a release:

1. Set `version` in `package.json` and in both places of `package-lock.json` (`npm version <number> --no-git-tag-version` does all three).
2. Put the release on top of `RELEASES` in `src/ui/about/releases.ts`: number, day it goes live, today's `PROTOCOL_VERSION` and `RULES_VERSION`, a picture, and three to six notes. The sign that everyone has to update is not written by hand: it follows from the two versions and those of the release before.
3. Write the title and the lines in `src/i18n/about-en.ts` under `<version>.title` and `<version>.<id>`: what a player can do now, in plain words. Only what is really in the build, no hype, no words from the code, no reference-game names.

`tests/ui/releases.test.ts` fails when the newest note and the package disagree, when the protocol or the rules have changed without a new release, or when a text is missing or empty.

## Release flow

```mermaid
flowchart TD
    A[Work merged to main] --> B[Release branch or tag candidate vX.Y.Z-rc]
    B --> C[Full device test pass - real-device-testing checklist]
    C --> D{Pass?}
    D -- no --> A
    D -- yes --> E[Tag vX.Y.Z]
    E --> F[CI: build web, deploy Pages]
    E --> G[CI: build signed APK, create GitHub Release, upload APK + checksum]
    F --> H[Post-deploy checks]
    G --> H
    H --> I[Announce: release notes]
```

Release notes list: user-visible changes, compatibility ("all players must update" flag), known issues, install guide link. No reference-game names.

## Update experience

| Platform | Mechanism | User sees |
|---|---|---|
| Web/PWA (iOS, Android web) | Service worker prompt mode ([service-worker-and-offline](service-worker-and-offline.md)) | "Update available" chip; update after the game |
| Android APK | Manual install of a new APK over the old one (same key, higher `versionCode`) | Optional **update check**: if online, the app fetches the latest release version from the GitHub Releases API (one small unauthenticated request) and shows "Version 1.3 is available" with a link; no data is sent beyond the request |

The update check is **opt-in** in settings (privacy: it contacts GitHub) and off by default (RECOMMENDED); the CSP allows `connect-src` to the API host only when enabled in the Android build.

## Hotfix and rollback

- Hotfix: branch from the tag, patch, tag `vX.Y.(Z+1)`, same flow with an abbreviated test pass (minimum: pairing on one cross-platform pair, play a few turns).
- Rollback of the web build: redeploy the previous tag ([github-pages-deployment](github-pages-deployment.md)). APKs cannot be force-downgraded; publish a higher version containing the revert.
- A bad `PROTOCOL_VERSION` bump is the worst case (nobody can play together until all update); hence the rule of bumping only in minor releases with a clear announcement.

## Post-release checklist (web)

- [ ] Fresh install on iPhone from the URL; airplane-mode launch
- [ ] Update from the previous version on a device that has the old one installed
- [ ] Pairing between the new web build and the new APK
- [ ] About screen shows the right versions

## Related Documents

[apk-build-and-signing](apk-build-and-signing.md) · [ci-cd](../10-development-and-workflow/ci-cd.md) · [data-migration](../08-storage-and-data/data-migration.md)
