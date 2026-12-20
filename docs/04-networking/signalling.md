# Signalling

> **Maturity:** Planning baseline v0.1 · **Area:** Networking · **Phases:** 2, 5 · **Last reviewed:** 2026-12-20

## Purpose

Describe how session descriptions travel between two devices with no server, and the fallbacks when a QR cannot be scanned.

## Channels, in order of preference

| # | Channel | Payload | Typical use | Status |
|---|---|---|---|---|
| 1 | **Compact QR** (single code) | 94 B binary → QR v6 | Default for all pairings | RECOMMENDED |
| 2 | **Deflated-SDP QR** (single code) | about 440 B → QR v16 | If the compact path fails (an unexpected SDP shape, many candidates) | RECOMMENDED fallback |
| 3 | **Animated QR** (multi-frame) | chunked, any size | Only if 2 also fails in the field | OPEN (not planned) |
| 4 | **Manual text paste** | same text as 1 (base45 or base64url) | Development, accessibility, a dead camera, same device pair via any messenger | RECOMMENDED |

All four carry the same logical message (`OFFER` or `ANSWER`), identified by the header ([qr-payload-codec](qr-payload-codec.md)). The receiver accepts any form; the sender shows the compact form by default and offers "Having trouble?" to switch.

## Text encoding for channel 4

Base45 (the QR alphanumeric-friendly encoding) for text that could later be re-encoded into an alphanumeric-mode QR, or base64url when pasting in chat apps. Header byte distinguishes encodings. Text is copied via the clipboard or shown for reading out; it contains no secret beyond a short-lived connection offer, but it is **one-time and expires** in 120 s ([session-and-identity](session-and-identity.md)).

## Message types

| Type | Sender | Content |
|---|---|---|
| `OFFER` | Host | ufrag, pwd, DTLS fingerprint, candidates, pairing id, seat hint (for rejoin), protocol version |
| `ANSWER` | Client | same fields; pairing id echoed from the OFFER |

An ANSWER whose pairing id does not match the pending OFFER is rejected immediately (wrong or old code) with the message "this code is not from this pairing, or it has expired".

## Sequence

See [qr-connection-flow](qr-connection-flow.md) for the full UX and error handling.

```mermaid
sequenceDiagram
    participant H as Host
    participant C as Client
    H->>H: PeerLink.createOffer() (camera on)
    H-->>C: QR(OFFER)
    C->>C: decode, validate magic/version/crc/TTL
    C->>C: PeerLink.acceptOffer() -> ANSWER
    C-->>H: QR(ANSWER)
    H->>H: decode, match pairing id, acceptAnswer()
    Note over H,C: ICE + DTLS + data channel open
    C->>H: HELLO
    H->>C: WELCOME or REJECT
```

## Reliability and ergonomics

- **Scanner:** continuous decoding at about 10 to 15 frames per second on a downscaled frame; QR v6 at ECC M scans from a typical phone screen at 15 to 30 cm in most lighting (to be measured).
- **QR display:** maximum screen brightness is encouraged (UI prompt), quiet zone of 4 modules, black-on-white, size at least 70% of the screen width; the screen stays awake while a code is shown.
- **Decode failure feedback:** after 5 s with no valid code the scanner shows tips (hold steady, brightness, distance) and a **Paste text instead** button.
- **Checksum:** CRC-16 detects misreads before any crypto or network work.
- **Version check** before anything else: refuse early with "Update the app on this device".

## Security considerations

- A QR is a **bearer connection offer**. Possession of an OFFER lets another device answer it, but the host only accepts an ANSWER that it **scans itself**, by camera, within the TTL, once. So a photographed OFFER is useless unless the photographer can show an ANSWER to the host's camera (they would be in the room, and the host sees who is joining in the lobby).
- An ANSWER observed by a bystander is bound to a consumed OFFER and useless afterwards.
- The DTLS fingerprint binds the channel to the OFFER/ANSWER content (F-23, [message-validation-and-session-integrity](../11-security-and-reliability/message-validation-and-session-integrity.md)).
- Do not log full payloads in diagnostics exports; log lengths, versions and a hash.

## Non-goals

No server relay, no cloud clipboard, no deep links that open the app from a QR (a QR scanned by the OS camera will not trigger the app; it contains binary, not a URL). A URL-form QR may be added later to make "scan from the system camera" possible (FUTURE).

## Testing and Validation

- Codec round-trip and fuzz tests (P2-M1).
- Scan reliability matrix: screen brightness levels, ambient light, distance, devices (P2-M2).
- Fallback paths: each of 2 and 4 completes a real connection (P2-M3).

## Related Documents

[qr-payload-codec](qr-payload-codec.md) · [qr-connection-flow](qr-connection-flow.md) · [webrtc-architecture](webrtc-architecture.md) · [ADR-006](../02-architecture/architecture-decisions/adr-006-qr-signalling-compact-codec.md)
