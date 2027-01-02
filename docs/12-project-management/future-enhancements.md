# Future Enhancements

> **Maturity:** Planning baseline v0.1 · **Area:** Project management · **Phases:** post-v1.0 · **Last reviewed:** 2026-12-20

## Purpose

Ideas that are deliberately **not** in v1.0, why, and what would need to change. Nothing here is committed. An item moves into the roadmap only through a decision-log entry and a requirement id.

## Candidates

| ID | Idea | Why deferred | What it needs | Related |
|---|---|---|---|---|
| FE-01 | **Host migration** (another device takes over when the host leaves) | Complex; needs full state at all clients, which conflicts with hidden information (F-12) | Encrypted state escrow or a trusted-host handoff; design ADR | [host-lifecycle](../04-networking/host-lifecycle.md) |
| FE-02 | **Faster rejoin** (one scan instead of two; pre-issued rejoin codes) | Needs PoC evidence about what is possible without a server | Investigation after G2 | R-13 |
| FE-03 | **More than four players, further expansions.** Two expansions are being built ([phase 7](phases/phase-7-expansions.md)). Also later: a map editor for the sea, and **own rules for two** in them without neutral colours: one roll, the maps for three, a lower limit on safe cards, and a cure for the player with more knights who lets an attack succeed on purpose because only the other one loses a city | Scope; IP-sensitive; rules complexity | Rules config extension; board generator support; IP review | [configurable-rules](../03-game-engine/configurable-rules.md) |
| FE-04 | **Stronger bots** for solo play | PROMOTED (D-104), planned | | [playing-against-the-computer](../06-application-features/playing-against-the-computer.md) |
| FE-05 | **Online play** through a relay server | PROMOTED (D-121), planned | | [playing-online](../06-application-features/playing-online.md) |
| FE-06 | **Native iOS app** | Cost and distribution (US$99 per year); only if G2 fails or PWA limits bite | New ADR, Apple account | [technology-stack](../02-architecture/technology-stack.md) |
| FE-07 | **Native Android helpers** (candidate injection, local network APIs) | Only if the WebView limits connectivity | Capacitor plugin; new ADR | [roadmap](../01-project-overview/roadmap.md#if-gate-g2-fails) |
| FE-08 | **Additional languages** | v1.0 is English | Translation workflow; QA | Q-18 |
| FE-09 | **Dark theme and more themes** | Design effort | Tokens exist | Q-10 |
| FE-10 | **Interactive tutorial** | Scope | Scripted scenarios on `LocalSession` | Q-08 |
| FE-11 | **Spectators** (read-only seat) | Scope; projection needs a "public" view | Public projection exists; UI and lobby | [game-state](../03-game-engine/game-state.md) |
| FE-12 | **Statistics and achievements** (local) | Built (D-110, D-111) | | [badges](../06-application-features/badges.md) |
| FE-13 | **Chat**. Emotes are built (D-117, [emotes](../06-application-features/emotes.md)) | Moderation, scope, validation surface | Protocol messages, UI | [message-protocol](../04-networking/message-protocol.md) |
| FE-14 | **Replay viewer** | Built (D-096 to D-098) | | [replays](../06-application-features/replays.md) |
| FE-15 | **Play Store release** | Cost and policy; APK only for v1.0 | Developer account, policy compliance | ADR-008 |
| FE-16 | **Auto-update check** in the APK | Network contact; privacy | Optional setting; GitHub Releases API | Q-21 |
| FE-17 | **Alternative local transports** (Bluetooth, Wi-Fi Direct via native plugin) | Platform-specific; WebRTC is the shared path | Native plugins; iOS limits | |
| FE-18 | **Tablet and landscape-optimised layouts** | Phone-first for v1.0 | Responsive design work | [layout-and-navigation](../05-interface-and-design/layout-and-navigation.md) |

## Rules for adding ideas

What the owner notices or wishes for while playing goes in [playtest-feedback](playtest-feedback.md), not here.

Add a row with a new `FE-nn` id and the reason it is deferred. Never delete a row; mark it PROMOTED with the decision id.

## Related Documents

[roadmap](../01-project-overview/roadmap.md) · [goals-and-non-goals](../01-project-overview/goals-and-non-goals.md) · [decision-log](decision-log.md)
