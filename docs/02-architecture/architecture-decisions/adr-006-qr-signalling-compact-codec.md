# ADR-006: QR signalling with a compact binary codec

> **Status:** RECOMMENDED (extends handoff 5.3) · **Date:** 2026-12-20 · **Deciders:** owner, after Gate G2 · **Phases:** 2, 5

## Context

WebRTC needs the two peers to exchange session descriptions (SDP) before they can connect. With no server, the handoff uses QR codes. We measured real payloads (E-20, `evidence/measure_payloads.py`):

- A raw SDP for a data-channel-only offer with two host candidates is about **686 bytes**, which needs QR **version 21** (101 x 101 modules): hard to scan from a phone screen to another phone camera in poor light.
- Raw-deflate gets it to about **442 bytes**: QR version 16, still dense.
- Almost all of an SDP is boilerplate. The information that is actually needed is **94 bytes** for three IPv4 candidates: header, pairing id, ICE username fragment and password, the DTLS fingerprint (32 bytes), the candidate addresses and ports, and a checksum. That fits QR **version 6** (41 x 41 modules) at error-correction level M, which scans quickly and reliably.

## Decision

1. Encode signalling messages with a **compact binary codec** (magic, protocol version, flags, pairing id, seat hint, ufrag, pwd, DTLS fingerprint, candidates, CRC16) and **reconstruct a standard SDP** from the fixed template on receipt ([qr-payload-codec](../../04-networking/qr-payload-codec.md)).
2. Use **non-trickle ICE**: wait for gathering to finish and embed all host candidates (F-02).
3. Pairing is a two-scan exchange: host shows OFFER, client scans it and shows ANSWER, host scans it.
4. Fallbacks, in order: **deflated SDP** QR (≈ v16), **animated multi-part QR** if needed, then **manual text copy/paste** (also the development tool and an accessibility path).
5. Include the **protocol version** in the QR payload so that incompatible builds refuse before connecting, with a clear message. The **rules version** and app version are exchanged in the first data-channel messages (`HELLO`/`WELCOME`), keeping the QR at 94 bytes (F-07).
6. Each OFFER carries a fresh random 4-byte pairing id and is valid for 120 s; an ANSWER must echo it and the host accepts it once (F-23). The game session id is exchanged later, inside `HELLO`.

## Alternatives considered

| Option | Why not |
|---|---|
| Raw SDP in QR | v21 density, scan failures. |
| A single QR in each direction using a shared secret | Still needs both descriptions. |
| Trickle ICE over a second channel | There is no second channel before the first connects. |
| Audio or NFC pairing | Not portable to iOS web. |
| A temporary public signalling relay | Needs internet; violates offline-first. |
| Hardcode DTLS fingerprint | Not possible: it is generated per connection. |

## Consequences

- The codec is a **security- and compatibility-sensitive format**: versioned, fuzzed and round-trip tested.
- Reconstructing SDP means we constrain what the browser may negotiate (a single reliable ordered data channel, fixed attributes). Browser quirks are tested on real devices (the PoC compares browser-generated and reconstructed SDPs).
- IPv6 and mDNS candidates are carried when present (flag bits), but IPv4 is the primary path.
- Two scans per player; rejoin costs the same ([qr-connection-flow](../../04-networking/qr-connection-flow.md)).

## Validation

P2-M1 (codec and round-trip tests), P2-M2 (real scan success rates under varied lighting and brightness; target: v6 ≥ 95% first-try success in the PoC matrix).

## Related

[signalling](../../04-networking/signalling.md) · F-02 · F-04 · E-18 · E-20
