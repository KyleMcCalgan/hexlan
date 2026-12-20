# Networking Overview

> **Maturity:** Planning baseline v0.1 · **Area:** Networking · **Phases:** 2, 5 · **Last reviewed:** 2026-12-20

## Purpose

One page explaining how devices find and talk to each other with no server, what is proven and what is not, and where each topic is documented.

## Scope

Everything between "player taps Host or Join" and "game messages flow". Game rules are not covered ([engine-overview](../03-game-engine/engine-overview.md)).

## The problem

- Both a PWA on iOS Safari and an Android WebView must be able to host **and** join.
- Web apps cannot listen for connections, cannot use Bluetooth or local discovery on iOS, and cannot reach a signalling server offline.
- The only browser API that creates a direct peer connection is **WebRTC**. It needs a one-time exchange of session descriptions, which we do with **QR codes**.

## Summary of the design

| Concern | Decision | Status | Doc |
|---|---|---|---|
| Transport | WebRTC data channel, reliable and ordered, negotiated channel id 0 | PROPOSED, gated by G2 | [webrtc-architecture](webrtc-architecture.md), [ADR-003](../02-architecture/architecture-decisions/adr-003-webrtc-transport.md) |
| Topology | Star: one host, up to 3 clients | DECIDED | [host-lifecycle](host-lifecycle.md) |
| Signalling | QR codes, two scans per client, non-trickle ICE, no STUN/TURN | RECOMMENDED | [signalling](signalling.md), [qr-connection-flow](qr-connection-flow.md) |
| QR payload | 94-byte compact binary codec, SDP rebuilt from a template | RECOMMENDED | [qr-payload-codec](qr-payload-codec.md) |
| Candidates | Host candidates only; camera "pairing mode" to avoid mDNS obfuscation | INVESTIGATING | [ice-and-connectivity](ice-and-connectivity.md) |
| Messages | Typed JSON, versioned, Zod-validated, 16 KiB max | RECOMMENDED | [message-protocol](message-protocol.md) |
| Identity | 128-bit seat token for rejoin | RECOMMENDED | [session-and-identity](session-and-identity.md) |
| Authority | Host validates; per-seat projections | DECIDED | [game-state-synchronisation](game-state-synchronisation.md) |
| Failure | Auto only for transient loss; otherwise rejoin by QR | RECOMMENDED | [disconnection-and-reconnection](disconnection-and-reconnection.md) |
| Proof | Phase 2 PoC on physical devices | REQUIRED | [poc-plan](poc-plan.md) |

## Layers

```mermaid
flowchart TB
    subgraph App
        S["Session layer (HostSession / ClientSession)"]
    end
    subgraph Protocol["protocol/ (pure TS)"]
        M["Message schemas, versioning, validation"]
        Q["QR codec"]
    end
    subgraph Transport["transport/"]
        T["Transport interface"]
        P["Pairing driver (offer/answer, camera, QR display)"]
        W["WebRTC adapter"]
        MEM["In-memory adapter (tests)"]
    end
    S --> M
    S --> T
    P --> Q
    P --> W
    T --- W
    T --- MEM
    W --> NET(("LAN / hotspot"))
```

## What is *not* assumed

Nothing in this design depends on: internet, DNS, STUN/TURN, mDNS discovery, Bluetooth, a specific hotspot owner, or Android being the host. Where an assumption could not be avoided it is listed in [ice-and-connectivity](ice-and-connectivity.md) and tested in [poc-plan](poc-plan.md).

## Constraints and Limitations

1. Connection set-up needs line-of-sight between two screens/cameras.
2. A broken connection cannot heal itself (no signalling channel); recovery needs a new pairing (F-01).
3. Routers with **client/AP isolation** block device-to-device traffic regardless of what we do (F-05); the app detects and explains this.
4. The OS can suspend or kill the host in the background (F-06).
5. All numbers (timeouts, budgets) are starting values to be tuned in Phase 2.

## Related Documents

[platform-compatibility](platform-compatibility.md) · [architecture-review](../00-review/architecture-review.md) · [networking-testing](../09-testing-and-quality/networking-testing.md)
