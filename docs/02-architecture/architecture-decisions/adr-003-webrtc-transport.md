# ADR-003: WebRTC data channels as the only transport

> **Status:** PROPOSED, gated by G2 · **Date:** 2026-12-20 · **Deciders:** owner (after PoC) · **Phases:** 2, 5

## Context

The transport must work between iOS Safari (PWA, no socket server, no Bluetooth, no raw UDP/TCP) and Android WebView/Chrome, on a hotspot or router, with no internet. Handoff 5.2 proposes WebRTC. The review confirms it is the **only** browser-available option, but with serious operational caveats (F-01 to F-05).

## Decision

Use **WebRTC `RTCDataChannel`** (reliable, ordered) between each client and the host, in a star topology. Use **no STUN or TURN servers** (`iceServers: []`) so that only host candidates on the local network are used. Signalling is out-of-band via QR ([ADR-006](adr-006-qr-signalling-compact-codec.md)).

This decision becomes DECIDED only if the Phase 2 matrix passes Gate G2 ([poc-plan](../../04-networking/poc-plan.md#gate-g2)).

## Alternatives considered

| Option | Verdict |
|---|---|
| WebSocket to a host-run server | Impossible: a PWA cannot listen; Capacitor could run a server on Android only, so iOS could not host; an https page cannot connect to `ws://` anyway (mixed content). |
| WebSocket to a central server | Needs internet and cost. |
| Web Bluetooth / Web NFC / Nearby | Not in Safari; limited elsewhere. |
| Local network discovery (mDNS/Bonjour) from web | Not exposed to web apps. |
| Capacitor native plugins for P2P (Multipeer Connectivity on iOS) | iOS would need a native app; cross-platform to Android not available. |
| QR/audio/NFC to carry the whole game | Too slow and too small. |

## Consequences (the caveats that shape the design)

1. **No automatic reconnection** once ICE or the channel fails; there is no signalling channel to renegotiate. Recovery is by a new QR exchange ([F-01](../../00-review/architecture-review.md)).
2. **Non-trickle ICE** is mandatory; candidates are embedded in the QR payload (F-02).
3. **mDNS-obfuscated host candidates** appear unless the page holds camera/microphone permission; pairing mode keeps the camera active (F-03, E-01, E-02).
4. **Hotspot behaviour is unproven**, particularly Android interface visibility and iPhone hotspot client limits (F-05, E-05, E-06).
5. **Backgrounding kills connections** on iOS; the host must stay in the foreground (F-06, E-08).
6. The platform's Local Network permission model is changing (E-03, E-04, E-12); retest on every OS major.

## Fallbacks if G2 is not met

See [roadmap](../../01-project-overview/roadmap.md#if-gate-g2-fails).

## Validation

Phase 2 PoC: all four host/client combinations, three hotspot-owner variants and a router, 20 consecutive pairings each, 60-minute soak, RTT measurement ([poc-plan](../../04-networking/poc-plan.md)).

## Related

[webrtc-architecture](../../04-networking/webrtc-architecture.md) · [ice-and-connectivity](../../04-networking/ice-and-connectivity.md) · R-01 · R-02 · R-03
