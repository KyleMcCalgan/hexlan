# QR Payload Codec

> **Maturity:** Planning baseline v0.1 · **Area:** Networking · **Phases:** 2 · **Last reviewed:** 2026-12-20

## Purpose

The exact binary format that carries a WebRTC offer or answer in one small QR code, and the fallbacks. This is a wire format: change it only with a version bump.

## Size budget (from `evidence/measure_payloads.py`)

| Form | Bytes | QR version (ECC M) | Modules per side |
|---|---|---|---|
| Raw SDP (2 host candidates) | 686 | 21 | 101 |
| Raw-deflate SDP | 442 | 16 | 81 |
| **Compact payload, 3 IPv4 candidates** | **94** | **6** | **41** |

At ECC L the compact payload fits version 5 (37 modules). Use **M** by default for robustness against glare and blur.

## Layout (version 1)

All multi-byte integers are big-endian. Total for 3 IPv4 candidates is 94 bytes.

| Offset | Size | Field | Notes |
|---|---|---|---|
| 0 | 1 | `magic` | `0xA7`; reject if different |
| 1 | 1 | `version` | codec/protocol version, currently `1` |
| 2 | 1 | `flags` | bit 0-1 `type` (0 OFFER, 1 ANSWER); bit 2 `hasExtCandidates`; bit 3 `rejoin`; bits 4-7 reserved (must be 0) |
| 3 | 4 | `pairingId` | fresh random value per OFFER; the ANSWER echoes it; identifies one pairing attempt (not the game; the game session id travels in `HELLO`) |
| 7 | 1 | `seatHint` | OFFER: seat index being offered (`0xFF` = any free seat). ANSWER: echoes |
| 8 | 1+4 | `ufrag` | length byte then bytes (browsers currently generate 4) |
| 13 | 1+24 | `pwd` | length byte then bytes (currently 24 characters) |
| 38 | 32 | `fingerprint` | DTLS certificate SHA-256 as raw bytes |
| 70 | 1 | `candCount` | 0 to 6 |
| 71 | 7 x n | `candidates` | each: `cflags` (1) + IPv4 (4) + port (2) |
| 71+7n | 2 | `crc16` | CRC-16/CCITT-FALSE over all previous bytes |

For n = 3: 71 + 21 + 2 = **94 bytes**. Matches the measurement.

`ufrag` and `pwd` use length prefixes because the specification permits longer values (ufrag 4 to 256, pwd 22 to 256 characters); the encoder refuses payloads over **120 bytes** (QR v7 at ECC M carries 122), so a browser that generates long credentials triggers the deflated-SDP fallback.

### Candidate flags (`cflags`)

| Bits | Meaning |
|---|---|
| 0-1 | type: 0 = host; others reserved (we only send host candidates) |
| 2 | family: 0 = IPv4 (4-byte address), 1 = IPv6 (16-byte address; entry becomes 19 bytes, only when `hasExtCandidates` is set) |
| 3 | mDNS: 1 = address field is a 16-byte UUID, the candidate is `<uuid>.local` (entry 19 bytes) |
| 4 | tcp: reserved (0 = udp) |
| 5-7 | reserved (0) |

IPv6 and mDNS entries are allowed but optional; the encoder prefers up to three IPv4 candidates, and adds one IPv6 address when there are at most two (D-126; 106 bytes with two IPv4, or 118 with Firefox's longer keys). Order of the candidate list is the preference order; candidate priorities are rebuilt from the order.

## Encoding rules

1. Build from the browser's `RTCSessionDescription.sdp` by parsing the **specific** lines `a=ice-ufrag`, `a=ice-pwd`, `a=fingerprint:sha-256`, and `a=candidate` (host, UDP). If the SDP contains anything we cannot represent (another media section, a non-sha-256 fingerprint, relay or srflx candidates, a data-channel configuration other than ours), **fall back** to the deflated-SDP form ([signalling](signalling.md)) and log a diagnostic.
2. Fingerprint hex pairs separated by colons become 32 raw bytes.
3. CRC covers everything before it; mismatch means `QR_UNREADABLE`.
4. The QR is built from raw bytes in **byte mode**. For the text form, base45 or base64url of the same bytes.

## Decoding rules

1. Reject if length is under 47 bytes (the smallest valid payload: 8 header + 2 + 2 credentials + 32 fingerprint + 1 count + 2 CRC; the original "74" ignored zero-candidate payloads), over 140, bad magic, bad CRC, unsupported `version`, reserved flag bits set, or length prefixes inconsistent with the total size. Never read past the buffer.
2. Decode into a typed object (`SignalOffer | SignalAnswer`) and pass it to the template builder.
3. The builder produces SDP exactly as in [webrtc-architecture](webrtc-architecture.md#reconstructing-a-standard-sdp): offer `a=setup:actpass`, answer `a=setup:active`.
4. The decoded `pairingId` and `type` are validated by the pairing state machine, not by the codec.

## Fallback format: deflated SDP

Header byte `0xA8`, version, flags, then raw-deflate (fflate) of the full SDP, and a CRC-16. Max about 440 bytes, QR v16 at ECC M.

## Versioning

`version` changes whenever the layout or SDP template changes. A device that sees a higher version than it supports shows "Update the app on this device"; a lower version it still supports is accepted if the decoder for it is retained (at most **N-1**). The protocol version ([message-protocol](message-protocol.md)) is the same number while the project is young.

## Implementation (S1-M2, part 1)

IMPLEMENTED in unit and property tests; not yet scanned from a real QR or used for a real connection.

- `src/protocol/signal/`: `encodeCompact` and `decodeCompact` (IPv4, IPv6 and mDNS candidates), `parseSdp` and `buildSdp` (the fixed template), the candidate filter, the text form, and `confirmationCode`.
- The text form is plain **base64url** of the same bytes (the magic byte makes it self-identifying). Base45 is not implemented; nothing needs it yet.
- The deflated-SDP fallback (`0xA8`, fflate) is **not implemented**. `parseSdp` returns `unsupported_sdp` where the fallback would apply, and `encodeCompact` returns `payload_too_large` over 120 bytes.
- The decoder's minimum length is **47 bytes**, not 74: the layout allows zero candidates, and a payload with one-character credentials and no candidates is 47 bytes. A standard three-candidate offer is still exactly 94 bytes.
- The frozen vector is `tests/fixtures/qr/compact-offer-v1.json`. The captures from real browsers (P2-M1) do not exist yet.
- `confirmationCode(offer, answer)` gives the two-digit confirmation code (Q-16 working default): CRC-16 of the pairing id and both fingerprints, modulo 100.

## Test vectors

The repository includes `tests/fixtures/qr/` with (a) hex of a sample payload and the SDP it must produce; (b) corrupted variants that must be rejected; (c) real captures from Chrome (Android), WebView (Android) and Safari (iOS) offers/answers made in P2-M1. Vectors are frozen once created.

## Testing and Validation

- Round-trip: SDP → payload → SDP equivalence on the fields we carry.
- Property and fuzz: random bytes never throw (only return errors) and never read out of bounds.
- Size test: a standard three-candidate payload is exactly 94 bytes.
- Browser acceptance: each browser accepts the reconstructed SDP (`setRemoteDescription`) and connects ([poc-plan](poc-plan.md) P2-M1, P2-M2).

## Related Documents

[signalling](signalling.md) · [ADR-006](../02-architecture/architecture-decisions/adr-006-qr-signalling-compact-codec.md) · [message-validation-and-session-integrity](../11-security-and-reliability/message-validation-and-session-integrity.md)
