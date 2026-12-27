# Project Overview

> **Maturity:** Planning baseline v0.1 · **Area:** Overview · **Phases:** all · **Last reviewed:** 2026-12-20

## Purpose

One-page orientation for anyone (human or agent) starting work. Everything here is explained in depth elsewhere; follow the links.

## Overview

**Hexlan** (working codename, [Q-01](../12-project-management/open-questions.md)) is a polished digital adaptation of a hex-island resource-trading and building board game, for **2 to 4 players in the same physical room**, playable **without internet**. DECIDED.

It is distributed as:

- **iPhone:** installable PWA from a website (GitHub Pages). DECIDED.
- **Android:** downloadable signed APK built by Capacitor from the same source. DECIDED.

Neither route uses an app store. There is **no game server**, and in one room no server at all: one phone is the **host** and runs the authoritative game; the others connect directly to it. DECIDED.

## Roles (never conflate these)

| Role | Meaning |
|---|---|
| **Hotspot owner** | The phone providing the Wi-Fi network (or nobody, if a router is used). A network role. |
| **Host** | The device running the authoritative game session. Any supported device. A game role. Usually, but not necessarily, the hotspot owner. |
| **Client** | Any other device in the game. |
| **Seat** | One player slot (colour, name, hand). A client occupies a seat; reconnecting means reclaiming the same seat. |

## A typical session

```mermaid
sequenceDiagram
    autonumber
    participant H as Host phone
    participant C1 as Client 1
    participant C2 as Client 2
    Note over H,C2: Everyone has the app installed. Nobody needs internet now.
    H->>H: Create game (lobby opens, camera "pairing mode")
    H->>C1: Show offer QR (scan)
    C1->>H: Show answer QR (scan)
    Note over H,C1: Data channel opens, handshake, C1 appears in the lobby
    H->>C2: Repeat offer/answer QR exchange
    C2->>H: ...
    H->>C1: Everyone ready, host starts game
    H->>C2: Per-seat game views (hidden info filtered)
    C1->>H: Action (e.g. build road)
    H->>H: Validate with engine
    H->>C1: Accepted + new view
    H->>C2: New view
```

## Architecture on a page

```mermaid
flowchart TB
    subgraph Device["Every device (identical code)"]
        UI["UI (React)"] --> Session["GameSession interface"]
        Session --> Local["LocalSession (hot-seat, bots)"]
        Session --> HostS["HostSession"]
        Session --> ClientS["ClientSession"]
        HostS --> Engine["Game engine (pure TS)"]
        Local --> Engine
        HostS --> Transport["Transport (WebRTC data channels)"]
        ClientS --> Transport
        HostS --> Store["Persistence (IndexedDB)"]
        UI --> Platform["Platform adapters (PWA / Capacitor)"]
    end
    Transport <-->|"LAN / hotspot, no internet"| Peers["Other devices"]
```

Only the host's `HostSession` ever runs `applyAction`. A client's `ClientSession` sends actions and renders what it receives. Details: [system-architecture](../02-architecture/system-architecture.md).

## Principles

The ten principles of the handoff (offline-first, cross-platform, single codebase, host-authoritative, no accounts, local persistence, low cost, modular, documented, polished) are all DECIDED. Rationale and consequences: [goals-and-non-goals](goals-and-non-goals.md).

## Constraints that shape everything

1. **iOS web apps cannot listen on sockets or use Bluetooth.** WebRTC is the only workable transport ([ADR-003](../02-architecture/architecture-decisions/adr-003-webrtc-transport.md)).
2. **No signalling server**, so QR codes carry the connection set-up ([ADR-006](../02-architecture/architecture-decisions/adr-006-qr-signalling-compact-codec.md)).
3. **Phones sleep and background apps.** The host must stay in the foreground ([app-lifecycle-and-keep-awake](../07-platforms-and-distribution/app-lifecycle-and-keep-awake.md)).
4. **Hidden information** (hands, deck) must never leave the host unfiltered ([game-state](../03-game-engine/game-state.md)).
5. **Names and art must be original** ([legal-and-ip](legal-and-ip.md)).

## Related Documents

[requirements](requirements.md) · [feature-inventory](feature-inventory.md) · [roadmap](roadmap.md) · [architecture-review](../00-review/architecture-review.md)
