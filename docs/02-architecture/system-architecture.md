# System Architecture

> **Maturity:** Planning baseline v0.1 · **Area:** Architecture · **Phases:** all · **Last reviewed:** 2026-12-20

## Purpose

The canonical description of how the system is divided, how the parts talk, and which rules keep them apart. Other architecture docs elaborate on one aspect each.

## Scope

Runtime structure of the shipped app. Repository layout is in [application-structure](application-structure.md); data paths in [data-flow](data-flow.md).

## Overview

The handoff defines five layers: presentation, game engine, networking, persistence, platform. DECIDED. The review adds a sixth, the **session layer**, between the UI and the other layers, plus a **protocol** module shared by both ends of the network (RECOMMENDED).

```mermaid
flowchart TB
    subgraph UI["Presentation (React, Tailwind, Zustand)"]
        Screens
        BoardView["Board renderer (SVG)"]
        Stores
    end
    subgraph Session["Session layer"]
        GS["GameSession (interface)"]
        LS[LocalSession]
        HS[HostSession]
        CS[ClientSession]
    end
    subgraph Core["Pure logic (no DOM, no I/O)"]
        Engine["Engine (rules, board, RNG, projections)"]
        Protocol["Protocol (schemas, versions, QR codec)"]
    end
    subgraph Infra["Infrastructure"]
        Transport["Transport (WebRTC / in-memory)"]
        Persistence["Persistence (IndexedDB)"]
        Platform["Platform adapters (Web / Capacitor)"]
    end
    Screens --> Stores --> GS
    BoardView --> Stores
    GS --- LS & HS & CS
    LS --> Engine
    HS --> Engine
    HS --> Protocol
    CS --> Protocol
    HS --> Transport
    CS --> Transport
    HS --> Persistence
    Transport --> Protocol
    Screens --> Platform
    Persistence --> Platform
```

## Layers

| Layer | Responsibility | Must not |
|---|---|---|
| **Presentation** | Screens, navigation, board drawing, animation, settings. Reads state from stores, sends *intents* to a `GameSession`. | Contain rule validation or touch WebRTC. |
| **Session** | Hides *where the game runs*. `LocalSession` runs the engine in-process (hot-seat, bots). `HostSession` runs the engine and serves clients. `ClientSession` forwards actions and mirrors views. | Render anything. |
| **Engine** | All rules and state transitions; board generation; projections; PRNG. | Use DOM, `Date`, `Math.random`, storage, network, or any platform API. |
| **Protocol** | Message types, Zod schemas, version negotiation, QR compact codec. Shared by host and client. | Depend on React or WebRTC. |
| **Transport** | A `Transport` interface (`open`, `send`, `onMessage`, `onState`, `close`) with WebRTC and in-memory implementations; plus the pairing (signalling) driver. | Know about game rules. |
| **Persistence** | Repositories over IndexedDB for settings, profiles, saves, rejoin records. | Be called by the engine. |
| **Platform** | Adapters: wake lock, storage persistence, app lifecycle, file export/import, haptics, version info, install hints, camera permission helper. | Leak into the engine or protocol. |

## Authority and trust

- Exactly one `HostSession` per game runs `engine.applyAction`. DECIDED.
- Clients are untrusted. The host checks sender identity, sequence, phase and legality on every message ([message-validation-and-session-integrity](../11-security-and-reliability/message-validation-and-session-integrity.md)).
- The host's `GameState` includes secrets (deck order, RNG state, all hands). Clients receive a `GameView` projected for their seat ([game-state](../03-game-engine/game-state.md), [ADR-007](architecture-decisions/adr-007-deterministic-engine-and-projections.md)).

## Build targets

| Target | Command (planned) | Differences |
|---|---|---|
| Web / PWA | `build:web` | Service worker on, manifest, `base` set for GitHub Pages, hash-free state navigation. |
| Android | `build:android` | Service worker **off**, assets bundled into the APK, Capacitor bridge, Android permissions. |

Both build from the same `src/`. Differences are only in `src/platform/` and build flags ([platform-abstraction](platform-abstraction.md), [ADR-001](architecture-decisions/adr-001-shared-codebase.md)).

## Runtime topologies

| Mode | Engine runs on | Transport |
|---|---|---|
| Hot-seat / practice | The one device (`LocalSession`) | none |
| Multiplayer host | Host device | WebRTC to each client |
| Multiplayer client | Host device only (client has **no engine authority**) | WebRTC to host |

A client does run the engine's *pure helper functions* locally (legal-move hints, placement previews) against its own projection, but the result is advisory. The host decides.

## Constraints and Limitations

- One star topology: host in the centre. No mesh.
- Up to 3 client connections plus the host (4 seats). iOS hotspot device limits apply ([platform-compatibility](../04-networking/platform-compatibility.md)).
- The host is a single point of failure by design (G-4). Recovery is from the host's save.

## Testing and Validation

Each layer is testable alone: engine with Vitest and property tests; protocol and codec with round-trip tests; session with the in-memory transport; WebRTC only on real devices. See [testing-strategy](../09-testing-and-quality/testing-strategy.md).

## Related Documents

[application-structure](application-structure.md) · [session-abstraction](session-abstraction.md) · [networking-overview](../04-networking/networking-overview.md) · [engine-overview](../03-game-engine/engine-overview.md)
