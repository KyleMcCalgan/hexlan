# Goals and Non-Goals

> **Maturity:** Planning baseline v0.1 · **Area:** Overview · **Phases:** all · **Last reviewed:** 2026-12-20

## Purpose

Fix what the product is for and, as importantly, what it is deliberately not.

## Goals

| ID | Goal | Status | What it means in practice |
|---|---|---|---|
| G-1 | **Offline-first** | DECIDED | A complete game in one room needs no internet. The only reasons to go online are updates and online play, an optional extra ([ADR-014](../02-architecture/architecture-decisions/adr-014-online-play-through-a-relay.md)). |
| G-2 | **Cross-platform** | DECIDED | Android and iPhone players play together. Any supported device can host. |
| G-3 | **Single codebase** | DECIDED | One React + TypeScript app. Differences live in platform adapters. |
| G-4 | **Host-authoritative** | DECIDED | The host validates everything; clients are untrusted renderers. |
| G-5 | **No mandatory accounts** | DECIDED | Open the app, play. A display name is stored locally. |
| G-6 | **Local persistence** | DECIDED | Settings and saved games live on the device. |
| G-7 | **Low operating cost** | DECIDED | No paid servers. GitHub Pages and Releases, and a relay on a free plan that cannot cost anything (ADR-014). |
| G-8 | **Modular** | DECIDED | Engine, network, UI, storage, platform are separable and testable. |
| G-9 | **Maintainable** | DECIDED | Every significant decision documented; docs are the source of truth. |
| G-10 | **Polished** | DECIDED | Feels like a finished board game, not a web demo. |
| G-11 | **Honest about limits** | RECOMMENDED | When the network, the OS or a device cannot do something, the app says what and what to do. |
| G-12 | **Legally clean** | RECOMMENDED | Original name, art and wording ([legal-and-ip](legal-and-ip.md)). |

## Non-goals (initial release)

DECIDED from handoff section 16 unless noted.

- Matchmaking and online leaderboards. (Playing with friends over the internet was a non-goal until D-121.)
- User accounts, cloud sync, social features, player profiles beyond a local name.
- In-app purchases, advertising, analytics or telemetry (RECOMMENDED: none at all; see [privacy](../11-security-and-reliability/privacy.md)).
- Paid hosting, or a server that runs games or stores data.
- Native iOS app or App Store / Play Store distribution (RECOMMENDED: not planned; direct APK only).
- Host migration (DEFERRED; see [architecture-review F-12](../00-review/architecture-review.md)).
- Computer players in a game with other people (DEFERRED). A game of one person against the computer **is planned** since D-104 ([playing-against-the-computer](../06-application-features/playing-against-the-computer.md)).
- 5 to 6 players (DEFERRED). Two expansions with scenarios **are being built** since D-132 ([phase 7](../12-project-management/phases/phase-7-expansions.md)).
- Spectators (DEFERRED).
- Voice or text chat. Players are in the same room.

## Trade-offs accepted

| Choice | Cost we accept |
|---|---|
| Pairing by QR codes | Joining costs two scans per player; rejoining after a hard drop costs two scans again. |
| Host must stay foreground | The host phone should be plugged in, awake and in view. A lost host ends the live session; the game resumes from the host's save. |
| PWA on iOS | No background execution, no push, install through Share sheet instructions. |
| Direct APK | Users must allow installs from a source, and Android developer verification applies ([ADR-008](../02-architecture/architecture-decisions/adr-008-android-distribution-and-signing.md)). |
| No server | No remote support, no crash telemetry; diagnostics are local and copyable. |

## Success

Defined in [acceptance-criteria](../09-testing-and-quality/acceptance-criteria.md), derived from handoff section 15.

## Related Documents

[overview](overview.md) · [requirements](requirements.md) · [future-enhancements](../12-project-management/future-enhancements.md)
