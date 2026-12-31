# WebRTC Architecture

> **Maturity:** Planning baseline v0.1 · **Area:** Networking · **Phases:** 2, 5 · **Last reviewed:** 2026-12-20

## Purpose

Specify exactly how `RTCPeerConnection` and `RTCDataChannel` are configured and used, so that pairing is reproducible and the compact codec can rebuild a valid SDP.

## Topology

```mermaid
flowchart LR
    H(("Host")) --- C1(("Client 1"))
    H --- C2(("Client 2"))
    H --- C3(("Client 3"))
```

One `RTCPeerConnection` per client on the host (up to 3), each with one data channel. Clients hold exactly one connection. Clients never talk to each other; the host relays nothing between them except through game messages it creates.

## Peer connection configuration

```ts
new RTCPeerConnection({
  iceServers: [],                 // no STUN/TURN: only local candidates
  iceCandidatePoolSize: 0,
  bundlePolicy: 'max-bundle',
  // iceTransportPolicy: 'all' (default)
});
```

Rationale: with no internet, STUN requests would time out and delay gathering; with `iceServers: []` gathering ends quickly with host candidates only. TURN is meaningless on a LAN.

## Data channel

```ts
pc.createDataChannel('game', { negotiated: true, id: 0, ordered: true });  // reliable
```

- **Negotiated** channel with fixed `id 0`: both sides create it themselves, so the SDP carries only the `m=application` section and the compact codec's template is stable. (PoC must confirm Safari and WebView both accept this in every direction; fallback is an in-band channel and a template with `a=sctp-port`.)
- **Reliable, ordered**: we want TCP-like semantics; game messages are small and infrequent.
- Binary type `arraybuffer`; messages are UTF-8 JSON strings in v1 (a binary format is a later optimisation).
- Max application message: **16 KiB**, well below SCTP's negotiated max (`a=max-message-size`, E-17). The sender refuses to send larger.
- Back-pressure: use `bufferedAmountLowThreshold`; the session layer queues messages while `bufferedAmount` is high (rarely).

## Handshake and connection states

```mermaid
stateDiagram-v2
    [*] --> New
    New --> Gathering: createOffer / createAnswer + setLocalDescription
    Gathering --> Ready: iceGatheringState = complete (or 2 s after first candidate)
    Ready --> Connecting: remote description set
    Connecting --> Connected: ICE connected, DTLS done, channel open
    Connecting --> Failed: 15 s timeout or ICE failed
    Connected --> Disconnected: ICE disconnected (transient)
    Disconnected --> Connected: ICE recovers (automatic)
    Disconnected --> Failed: still down after 10 s
    Failed --> [*]
    Connected --> Closed: GOODBYE / channel close
```

The transport reports a simplified state to the session layer: `connecting | open | unstable | closed`. **There is no "reconnecting" state at the transport layer**: only ICE's own transient recovery (`disconnected → connected`) is automatic; `failed` is terminal (F-01).

**Exception while joining (D-124):** until the channel has opened once, `failed` and `disconnected` do not end the link of the joining side. Its browser starts checking when it gets the OFFER and gives up after 15 s, while a person is still carrying the ANSWER to the host. The link offers the host's candidates again with a new foundation (the browser ignores one it knows), which starts the checks again, for at most 120 s.

ICE restart (`restartIce()`) needs a signalling channel, which does not exist after a failure; do **not** attempt it. Document-only exception: while the channel is still open but ICE reports `disconnected`, the app-level heartbeat decides health, not ICE.

## Gathering strategy (non-trickle)

1. Create the offer (or answer) and `setLocalDescription`.
2. Collect `icecandidate` events; finish on `iceGatheringState === 'complete'` **or** 2 seconds after the first candidate, whichever first, with a 5 s hard cap.
3. Read `pc.localDescription` and extract `ice-ufrag`, `ice-pwd`, `fingerprint` and all candidates.
4. Filter: keep IPv4 host candidates on private ranges (10/8, 172.16/12, 192.168/16, 169.254/16 with low priority) first; leave out public IPv4 when there is a private one; add one IPv6 address when there are at most two IPv4 (D-126, [rules](ice-and-connectivity.md#candidate-filtering-rules)); drop loopback and VPN-like interface addresses when identifiable; cap at **3** candidates to keep the QR at version 6.
5. Encode.

## Pairing mode (camera active)

While gathering, the page holds an active `getUserMedia({video})` stream (the same stream that will scan the other device's QR). With the capture permission granted, Chromium and WebKit expose real host IPs instead of mDNS `.local` names (E-01, E-02; F-03). The stream stays open until pairing succeeds or is cancelled (built since D-125; before, it was closed once the code was made).

If camera permission is denied, the app enters the **text fallback**: candidates may be mDNS names; connection may still work on LANs where mDNS resolves, but this is not guaranteed; the UI says so ([ice-and-connectivity](ice-and-connectivity.md)).

## Reconstructing a standard SDP

The receiver rebuilds a full SDP from the compact payload and a fixed template, then `setRemoteDescription`. The template (offer shown):

```text
v=0
o=- {pairingId} 2 IN IP4 127.0.0.1
s=-
t=0 0
a=group:BUNDLE 0
a=msid-semantic: WMS
m=application 9 UDP/DTLS/SCTP webrtc-datachannel
c=IN IP4 0.0.0.0
a=ice-ufrag:{ufrag}
a=ice-pwd:{pwd}
a=ice-options:trickle   (omitted: non-trickle)
a=fingerprint:sha-256 {AA:BB:...}
a=setup:{actpass|active}
a=mid:0
a=sctp-port:5000
a=max-message-size:262144
a=candidate:{n} 1 udp {priority} {ip} {port} typ host generation 0
```

Notes: priorities are recomputed from candidate order using the standard formula; foundations are the candidate index. The PoC compares reconstructed SDPs against browser-generated ones on each target browser to catch attribute differences, and records the browser-specific quirks in the evidence log. The reconstructed SDP is **never** transmitted; both sides rebuild locally.

## Security properties

- DTLS is always on (mandatory in WebRTC). The DTLS fingerprint in the QR authenticates the peer: the data channel only opens if the remote certificate matches the fingerprint carried in the scanned QR. A third device cannot impersonate the host unless it copies the QR.
- Data is encrypted; there are no other trust anchors needed on a LAN.
- Optional: verify a short pairing code (derived from both fingerprints) on both screens ([session-and-identity](session-and-identity.md)); decided in P2.

## Implementation notes

- Wrap in a `PeerLink` class with a small, testable surface: `createOffer()`, `acceptOffer(payload)`, `acceptAnswer(payload)`, `send()`, events. All browser APIs are injected for tests (a fake `RTCPeerConnection`).
- Always close and drop old connections: leaks are a real risk on a long-running host.
- The host keeps **at most 3 live links** plus **one pairing-in-progress**.

## Transport interface (S1-M2, part 1)

`src/transport/transport.ts` defines the `Transport` the session layer uses: `send(text)`, `close()`, `onMessage`, `onState`, and a state of `connecting | open | unstable | closed` (no reconnecting state). Every implementation refuses messages over 16 KiB (UTF-8 bytes) and sends on a link that is not open, through the shared `checkSend`. `MemoryNetwork` and `MemoryTransport` are the in-memory implementation: virtual time, latency, deterministic loss and a close that reaches the other side. 

### PeerLink (S1-M2, part 2)

`src/transport/webrtc/peer-link.ts` is the WebRTC `Transport`. The browser APIs come in through small interfaces (`PeerConnectionLike`, `DataChannelLike`, `Timers`), so it is unit-tested with fakes. It follows this document: no ICE servers, `max-bundle`, a negotiated reliable ordered channel with id 0, non-trickle gathering (finish when complete, 2 s after the first candidate, or 5 s at most), a 15 s connect timeout, and ICE `disconnected` shown as `unstable` and closed after 10 s. `failed` is terminal once the channel has been open (see the exception while joining); no `restartIce()`. A link with no usable candidate, or an SDP outside the compact codec, is refused with an error (the deflated-SDP fallback is not built).

Evidence level: unit tests with fakes, and `tests/e2e/webrtc.spec.ts`, which runs two real `RTCPeerConnection`s **in one page on one machine** through the codec and the text form (offer, answer, channel open, a 16 KiB message, close). That is desktop evidence only. **No phone, hotspot or Wi-Fi result exists**, so networking stays PROPOSED/RECOMMENDED (AGENTS.md rule 2).

`src/transport/pairing/` holds the pairing state machines: the host's offer is valid for 120 s and answers once, the answer must echo the pairing id and seat hint, and both screens get the same two-digit confirmation code.

## Related Documents

[signalling](signalling.md) · [qr-payload-codec](qr-payload-codec.md) · [ice-and-connectivity](ice-and-connectivity.md) · [ADR-003](../02-architecture/architecture-decisions/adr-003-webrtc-transport.md)
