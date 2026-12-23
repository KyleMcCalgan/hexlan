# Future Enhancements

> **Maturity:** Planning baseline v0.1 · **Area:** Project management · **Phases:** post-v1.0 · **Last reviewed:** 2026-12-20

## Purpose

Ideas that are deliberately **not** in v1.0, why, and what would need to change. Nothing here is committed. An item moves into the roadmap only through a decision-log entry and a requirement id.

## Candidates

| ID | Idea | Why deferred | What it needs | Related |
|---|---|---|---|---|
| FE-01 | **Host migration** (another device takes over when the host leaves) | Complex; needs full state at all clients, which conflicts with hidden information (F-12) | Encrypted state escrow or a trusted-host handoff; design ADR | [host-lifecycle](../04-networking/host-lifecycle.md) |
| FE-02 | **Faster rejoin** (one scan instead of two; pre-issued rejoin codes) | Needs PoC evidence about what is possible without a server | Investigation after G2 | R-13 |
| FE-03 | **Extra expansions or scenarios** (5-6 players, seafarer-like variants) | Scope; IP-sensitive; rules complexity | Rules config extension; board generator support; IP review | [configurable-rules](../03-game-engine/configurable-rules.md) |
| FE-04 | **Stronger bots** for solo play | v1.0 bots exist only for testing | Heuristic evaluation, difficulty levels, UI | [simulation-and-bots](../03-game-engine/simulation-and-bots.md) |
| FE-05 | **Online play** through a relay server | Contradicts G-1 and G-7 | Server, cost, privacy review, new ADR | |
| FE-06 | **Native iOS app** | Cost and distribution (US$99 per year); only if G2 fails or PWA limits bite | New ADR, Apple account | [technology-stack](../02-architecture/technology-stack.md) |
| FE-07 | **Native Android helpers** (candidate injection, local network APIs) | Only if the WebView limits connectivity | Capacitor plugin; new ADR | [roadmap](../01-project-overview/roadmap.md#if-gate-g2-fails) |
| FE-08 | **Additional languages** | v1.0 is English | Translation workflow; QA | Q-18 |
| FE-09 | **Dark theme and more themes** | Design effort | Tokens exist | Q-10 |
| FE-10 | **Interactive tutorial** | Scope | Scripted scenarios on `LocalSession` | Q-08 |
| FE-11 | **Spectators** (read-only seat) | Scope; projection needs a "public" view | Public projection exists; UI and lobby | [game-state](../03-game-engine/game-state.md) |
| FE-12 | **Statistics and achievements** (local) | Scope | Persistence schema | [persistence-overview](../08-storage-and-data/persistence-overview.md) |
| FE-13 | **Chat and emotes** | Moderation, scope, validation surface | Protocol messages, UI | [message-protocol](../04-networking/message-protocol.md) |
| FE-14 | **Replay viewer** (asked for by the owner: now [PF-07](playtest-feedback.md#pf-07-replays)) | Event log exists, no UI | UI and storage | [game-history-and-summary](../06-application-features/game-history-and-summary.md) |
| FE-15 | **Play Store release** | Cost and policy; APK only for v1.0 | Developer account, policy compliance | ADR-008 |
| FE-16 | **Auto-update check** in the APK | Network contact; privacy | Optional setting; GitHub Releases API | Q-21 |
| FE-17 | **Alternative local transports** (Bluetooth, Wi-Fi Direct via native plugin) | Platform-specific; WebRTC is the shared path | Native plugins; iOS limits | |
| FE-18 | **Tablet and landscape-optimised layouts** | Phone-first for v1.0 | Responsive design work | [layout-and-navigation](../05-interface-and-design/layout-and-navigation.md) |

## Rules for adding ideas

What the owner notices or wishes for while playing goes in [playtest-feedback](playtest-feedback.md), not here.

Add a row with a new `FE-nn` id and the reason it is deferred. Never delete a row; mark it PROMOTED with the decision id.

## Related Documents

[roadmap](../01-project-overview/roadmap.md) · [goals-and-non-goals](../01-project-overview/goals-and-non-goals.md) · [decision-log](decision-log.md)
