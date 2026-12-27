# Requirements Specification

> **Maturity:** Planning baseline v0.1 · **Area:** Overview · **Phases:** all · **Last reviewed:** 2026-12-20

## Purpose

The numbered, testable requirements. Milestones cite these IDs; acceptance criteria prove them.

## Scope

Functional and non-functional requirements for v1.0. Rules detail lives in [03-game-engine](../03-game-engine/engine-overview.md), protocol detail in [04-networking](../04-networking/networking-overview.md). This file says *what*, they say *how*.

**Columns.** *Pri*: MUST (release blocker), SHOULD (expected), COULD (nice to have). *Status*: DECIDED / RECOMMENDED / PROPOSED / OPEN. *Src*: H = handoff section, R = review. *Ph*: phase that delivers it.

## REQ-DIST: Distribution

| ID | Requirement | Pri | Status | Src | Ph |
|---|---|---|---|---|---|
| REQ-DIST-01 | The iPhone build is an installable PWA with manifest, icons, standalone display, theme colour and service worker. | MUST | DECIDED | H2.1 | 1 |
| REQ-DIST-02 | After first load online, the PWA launches and plays with no connectivity. | MUST | DECIDED | H2.1 | 1, 6 |
| REQ-DIST-03 | The Android build is a signed APK built by Capacitor from the same source. | MUST | DECIDED | H2.2 | 1, 6 |
| REQ-DIST-04 | The APK has a unique application ID, name, icon, splash screen, minimal permissions, semantic version and version code. | MUST | DECIDED | H2.2 | 6 |
| REQ-DIST-05 | A new PWA version is detected when online, announced in-app, and **never activated during an active game**. | MUST | RECOMMENDED | H2.1, F-07 | 1, 6 |
| REQ-DIST-06 | The service worker is registered only in the web build. | MUST | RECOMMENDED | F-15 | 1 |
| REQ-DIST-07 | The app shows an "offline ready" status (assets cached, storage persistent, version). | SHOULD | RECOMMENDED | F-16 | 1 |
| REQ-DIST-08 | iOS install instructions are shown in-app (no install prompt exists on iOS). | SHOULD | RECOMMENDED | E-10 | 1 |
| REQ-DIST-09 | The Android distribution path satisfies Android developer verification ([ADR-008](../02-architecture/architecture-decisions/adr-008-android-distribution-and-signing.md)). | MUST | RECOMMENDED | F-08 | 6 |
| REQ-DIST-10 | CI builds and deploys the PWA and builds the signed APK on a version tag; the release process is documented. | MUST | DECIDED | H10 | 1, 6 |

## REQ-NET: Networking

| ID | Requirement | Pri | Status | Src | Ph |
|---|---|---|---|---|---|
| REQ-NET-01 | Players connect device-to-device over a local network (hotspot or Wi-Fi) with no internet. | MUST | DECIDED | H1.2 | 2, 5 |
| REQ-NET-02 | Any supported device (Android or iOS) can host; all four host/client combinations work. | MUST | DECIDED | H1.2 | 2, 5 |
| REQ-NET-03 | The host is authoritative; it validates every action; clients are never trusted. | MUST | DECIDED | H5.1 | 3, 5 |
| REQ-NET-04 | Transport is WebRTC data channels with no STUN/TURN. | MUST | PROPOSED | H5.2 | 2 |
| REQ-NET-05 | Signalling uses QR codes with non-trickle ICE and a compact binary codec; a text-paste fallback exists for development and accessibility. | MUST | RECOMMENDED | F-02, F-04 | 2 |
| REQ-NET-06 | The QR scanner works offline on iOS Safari and Android WebView (WASM decoder bundled). | MUST | RECOMMENDED | F-17 | 2 |
| REQ-NET-07 | Pairing mode keeps camera capture active while ICE candidates are gathered. | MUST | INVESTIGATING | F-03 | 2 |
| REQ-NET-08 | Protocol messages are typed, versioned, schema-validated and size-limited (16 KiB). | MUST | RECOMMENDED | H5.5 | 5 |
| REQ-NET-09 | Incompatible protocol or rules versions are refused at pairing with a human-readable reason. | MUST | RECOMMENDED | F-07 | 2, 5 |
| REQ-NET-10 | The host sends **per-seat projections**; hidden information is never sent to other seats. | MUST | RECOMMENDED | F-11 | 3, 5 |
| REQ-NET-11 | Duplicate, stale or malformed messages cannot change game state. | MUST | DECIDED | H9 | 5 |
| REQ-NET-12 | Transient network loss recovers automatically; a failed connection is repaired through the **rejoin flow** (new QR exchange, same seat). | MUST | RECOMMENDED | F-01 | 5 |
| REQ-NET-13 | The host app-level heartbeat detects a lost client within 15 s and a lost host is shown to clients within 15 s. | MUST | RECOMMENDED | H4.3 | 5 |
| REQ-NET-14 | The game auto-pauses when a seat is disconnected (configurable later) and resumes when it rejoins. | MUST | RECOMMENDED | F-21 | 5 |
| REQ-NET-15 | Stale client state never overwrites host state. | MUST | DECIDED | H7.3 | 5 |
| REQ-NET-16 | The app detects and explains no-connectivity causes: no candidates, client isolation, version mismatch, expired QR. | SHOULD | RECOMMENDED | F-05 | 2, 5 |
| REQ-NET-18 | Players who are apart can play through a relay on the internet, with a room code, at no cost. Playing in one room needs nothing of it. | COULD | DECIDED | D-121 | after S1 |
| REQ-NET-17 | A diagnostics screen shows candidate types, connection state and RTT, and can export a text report. | SHOULD | RECOMMENDED | F-25 | 2 |

## REQ-ENG: Game engine and rules

| ID | Requirement | Pri | Status | Src | Ph |
|---|---|---|---|---|---|
| REQ-ENG-01 | The engine is pure TypeScript with no DOM, network, platform or clock access. | MUST | DECIDED | H3.1 | 3 |
| REQ-ENG-02 | `applyAction(state, action, actor)` returns a new state and events, or a structured rejection. | MUST | DECIDED | H4.2 | 3 |
| REQ-ENG-03 | Board generation is deterministic from (seed, config) and satisfies the validity rules. | MUST | DECIDED | H6.3 | 3 |
| REQ-ENG-04 | Dice, shuffles and theft use one serialisable PRNG stored in state; replaying the action log from the same seed reproduces the final state exactly. | MUST | RECOMMENDED | F-11 | 3 |
| REQ-ENG-05 | Standard rules per [rules-reference](../03-game-engine/rules-reference.md): setup, production, robber, building, trading, development cards, Longest Road, Largest Army, victory. | MUST | PROPOSED | H6 | 3 |
| REQ-ENG-06 | Piece limits, bank supply and resource-shortage rules are enforced. | MUST | RECOMMENDED | H6.6 | 3 |
| REQ-ENG-07 | Configurable rules via an extensible, versioned schema (victory target, player count, starting resources, discard limit, friendly robber, trade restrictions). | MUST | DECIDED | H6.13 | 3 |
| REQ-ENG-08 | A legal-actions query supports UI hints and bots. | SHOULD | RECOMMENDED | | 3 |
| REQ-ENG-09 | A simulation harness plays thousands of bot games and checks invariants. | MUST | RECOMMENDED | | 3 |
| REQ-ENG-10 | Two-player rules are chosen by simulation and playtest; until then 2-player is flagged experimental. | SHOULD | OPEN | H6.14 | 3, 6 |
| REQ-ENG-11 | Game history is an append-only event log usable for the activity feed, replay and recovery. | SHOULD | RECOMMENDED | H6.12 | 3 |

## REQ-BOT: Playing against the computer

Decided in D-104 and D-105; the plan is [playing-against-the-computer](../06-application-features/playing-against-the-computer.md).

| ID | Requirement | Pri | Status | Src | Ph |
|---|---|---|---|---|---|
| REQ-BOT-01 | One person can play a game for two against the computer, on one phone, without internet or a second device. | MUST | DECIDED | D-104 | after S1 |
| REQ-BOT-02 | There are two opponents, Relaxed and Sharp, that play noticeably differently. | MUST | DECIDED | D-104 | after S1 |
| REQ-BOT-03 | An opponent gets only what a person in its seat could see, never the game's seed, and the dice are not bent. | MUST | DECIDED | ADR-012 | after S1 |
| REQ-BOT-04 | The computer trades only with the bank and harbours; 15 points win. | MUST | DECIDED | D-104 | after S1 |
| REQ-BOT-05 | An opponent that fails never stops the game and never acts for the person. | MUST | DECIDED | ADR-012 | after S1 |
| REQ-BOT-06 | A computer game is saved and resumed like any other, without waiting for anybody, and leaves a record and a replay. | MUST | DECIDED | D-104 | after S1 |
| REQ-BOT-07 | One decision takes at most 50 ms on a phone in 99 of 100 cases. | SHOULD | PROPOSED | | after S1 |

## REQ-UI: Interface and experience

| ID | Requirement | Pri | Status | Src | Ph |
|---|---|---|---|---|---|
| REQ-UI-01 | Main menu: create, join, resume, settings, rules, about. | MUST | DECIDED | H6.1 | 4 |
| REQ-UI-02 | Lobby: host, players, names, freely chosen colours (D-090), ready, connection status, host controls, settings, start. | MUST | DECIDED | H6.2 | 4, 5 |
| REQ-UI-03 | Pan and pinch-zoom board; touch targets at least 44 CSS px; legal-placement previews; invalid-action feedback. | MUST | DECIDED | H8.2, 8.3 | 4 |
| REQ-UI-04 | Every game screen is fully usable at 360 x 640 CSS px. Menus and pairing are portrait; the game has a layout for both ways of holding the phone (D-087). | MUST | RECOMMENDED | H8.2 | 4 |
| REQ-UI-05 | Public and private information are visibly distinct; opponents' hands show counts only. | MUST | DECIDED | H6.11 | 4 |
| REQ-UI-06 | Dice, resource gain, building, robber and victory have clear visual feedback. | MUST | DECIDED | H6.5 | 4, 6 |
| REQ-UI-07 | Recent-actions log, dice history and a game-end summary. | SHOULD | PROPOSED | H6.12 | 4 |
| REQ-UI-08 | In-app rules reference reachable during a game. | SHOULD | RECOMMENDED | H11.1 | 4 |
| REQ-UI-09 | Confirmation for destructive or costly actions (end turn with unspent options is *not* confirmed; cities and development cards are). | SHOULD | PROPOSED | H8.3 | 4 |
| REQ-UI-10 | Player colours are distinguishable without colour vision (shape or pattern as well). | MUST | RECOMMENDED | F-21 | 4 |
| REQ-UI-11 | All user-visible strings go through the i18n layer; English only at launch. | SHOULD | RECOMMENDED | F-21 | 4 |
| REQ-UI-12 | Optional sound effects with a volume slider that goes down to silent, and a soft tick when a player's time is short; no music in v1.0. | COULD | DECIDED (D-077, D-092, D-093) | H11.1 | 6 |
| REQ-UI-13 | A first-run tutorial or guided hints. | COULD | OPEN | H11.1 | 6 |
| REQ-UI-14 | Respect `prefers-reduced-motion`; all animation can be shortened or disabled. | SHOULD | RECOMMENDED | | 4 |
| REQ-UI-15 | Finished games can be watched again move by move, with everybody's cards open; the list can be browsed, named, kept and deleted. | COULD | DECIDED (D-089, D-098) | Owner | |

## REQ-PERS: Persistence

| ID | Requirement | Pri | Status | Src | Ph |
|---|---|---|---|---|---|
| REQ-PERS-01 | Settings, display name and preferences persist in IndexedDB. | MUST | DECIDED | H4.4 | 1, 4 |
| REQ-PERS-02 | The host autosaves after every accepted action with crash-safe double-slot writes. | MUST | RECOMMENDED | H7.1 | 5 |
| REQ-PERS-03 | Multiple saved games; list, resume, rename, delete. | SHOULD | RECOMMENDED | H11.1 | 4, 5 |
| REQ-PERS-04 | A restored host can establish new connections; the app never promises seamless connection recovery. | MUST | DECIDED | H7.2 | 5 |
| REQ-PERS-05 | Saves carry format, protocol and rules versions and a state hash; unsupported versions are handled by [data-migration](../08-storage-and-data/data-migration.md). | MUST | RECOMMENDED | H7.1 | 5 |
| REQ-PERS-06 | Saves can be exported and imported as files. | SHOULD | RECOMMENDED | F-16 | 5 |
| REQ-PERS-07 | The app requests persistent storage and warns when it is not granted. | SHOULD | RECOMMENDED | F-16 | 1 |
| REQ-PERS-08 | Clients keep a rejoin record (session, seat token, host label) per session. | MUST | RECOMMENDED | H7.3 | 5 |
| REQ-PERS-09 | Every finished game is kept as a replay on every player's phone, up to a number the player chooses; it stays watchable after a change of the rules. | COULD | DECIDED (D-089, D-096, D-097) | Owner | |

## REQ-SEC: Security and privacy

| ID | Requirement | Pri | Status | Src | Ph |
|---|---|---|---|---|---|
| REQ-SEC-01 | All inbound messages are validated for structure, size, sender identity, sequence and phase before reaching the engine. | MUST | DECIDED | H9 | 5 |
| REQ-SEC-02 | Seat tokens are random 128-bit values; offers are one-time and expire. | MUST | RECOMMENDED | F-23 | 2, 5 |
| REQ-SEC-03 | Clients never receive deck order, RNG state or other seats' hands while a game is played; after the end they get all moves for the replay (D-096). | MUST | RECOMMENDED | F-11 | 3 |
| REQ-SEC-04 | No analytics, telemetry or third-party calls. No personal data other than a local display name. | MUST | RECOMMENDED | G-5 | all |
| REQ-SEC-05 | Content Security Policy that blocks remote scripts. | SHOULD | RECOMMENDED | | 1 |

## REQ-QUAL: Quality

| ID | Requirement | Pri | Status | Src | Ph |
|---|---|---|---|---|---|
| REQ-QUAL-01 | Engine and protocol code coverage targets in [testing-strategy](../09-testing-and-quality/testing-strategy.md); rules tests include listed edge cases. | MUST | RECOMMENDED | H15 | 3 |
| REQ-QUAL-02 | All four host/client combinations demonstrated on physical devices before Phase 3 integration. | MUST | DECIDED | H10 | 2 |
| REQ-QUAL-03 | A complete mixed-device game with no internet is played before release. | MUST | DECIDED | H15 | 5, 6 |
| REQ-QUAL-04 | Performance budgets in [performance-budgets](../09-testing-and-quality/performance-budgets.md) are met on the reference devices. | SHOULD | RECOMMENDED | H8 | 6 |
| REQ-QUAL-05 | The docs reflect the shipped implementation at release. | MUST | DECIDED | H15 | 6 |

## REQ-LEGAL

| ID | Requirement | Pri | Status | Src | Ph |
|---|---|---|---|---|---|
| REQ-LEGAL-01 | No reference-game names, art, text or icons anywhere in the product or repo. | MUST | RECOMMENDED | F-10 | all |
| REQ-LEGAL-02 | Every asset and library has a recorded licence; attributions are shown in-app. | MUST | RECOMMENDED | H8.4 | 4, 6 |
| REQ-LEGAL-03 | Legal review of naming and art before public release. | SHOULD | OPEN | F-10 | 6 |

## Dependencies

[goals-and-non-goals](goals-and-non-goals.md) · [feature-inventory](feature-inventory.md) · [acceptance-criteria](../09-testing-and-quality/acceptance-criteria.md)

## Open Questions

[Q-03 minimum OS](../12-project-management/open-questions.md) · [Q-05 two-player](../12-project-management/open-questions.md) · [Q-07 sound](../12-project-management/open-questions.md) · [Q-08 tutorial](../12-project-management/open-questions.md)
