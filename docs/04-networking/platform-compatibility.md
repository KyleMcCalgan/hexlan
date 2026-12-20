# Platform Compatibility (Networking)

> **Maturity:** Planning baseline v0.1 · **Area:** Networking · **Phases:** 2, 5, 6 · **Last reviewed:** 2026-12-20

## Purpose

Record, per platform, what the networking design needs and what is known or still to be verified. This is the working feasibility matrix; PoC results update it.

## Verdict status key

`PROVEN` (demonstrated on devices, with a date and evidence) · `EXPECTED` (supported by documentation or strong prior art) · `RISK` (known issue or low confidence) · `UNKNOWN` (never tested). **Today, nothing is PROVEN**: Phase 2 turns these into evidence.

## Capability matrix

| Capability | iOS Safari / PWA (iOS 17+) | Android Chrome / WebView (Android 7+, API 24+) | Source |
|---|---|---|---|
| `RTCPeerConnection` and `RTCDataChannel` | EXPECTED | EXPECTED | Mature APIs |
| Negotiated channel id 0 | UNKNOWN | UNKNOWN | PoC P2-M1 |
| Reconstructed compact SDP accepted | UNKNOWN | UNKNOWN | PoC P2-M1 |
| `getUserMedia` (camera) in standalone PWA | EXPECTED (iOS 13.4+) | EXPECTED in Chrome; WebView needs wiring (E-15) | PoC P2-M2 |
| Real host IPs after camera permission | EXPECTED (E-02) | EXPECTED (E-01) | PoC P2-M3 |
| Host candidates on a hotspot interface | RISK (E-05) | RISK (E-06) | PoC P2-M4 |
| QR decoding offline (WASM) | EXPECTED (E-14: native detector disabled) | EXPECTED (native `BarcodeDetector` or WASM) | PoC P2-M2 |
| Screen Wake Lock | EXPECTED from iOS 18.4 in standalone (E-07); earlier RISK | EXPECTED | PoC P2-M5 |
| Network alive while backgrounded | RISK (suspended, E-08) | RISK (varies; Doze, app standby) | PoC P2-M6 |
| Local-network permission prompt | UNKNOWN | Applies at targetSdk 37+ only (E-12) | PoC re-run per OS |
| Persistent storage | RISK (E-09) | EXPECTED in app | [persistence-overview](../08-storage-and-data/persistence-overview.md) |

## Host and client combinations (Gate G2 matrix)

| Host | Client | Priority | Why |
|---|---|---|---|
| Android | Android | Must | Baseline |
| Android | iOS | Must | Common household |
| iOS | Android | Must | Handoff requires any-host |
| iOS | iOS | Must | Handoff requires any-host |

For every combination run three **network variants**:

| Variant | Description |
|---|---|
| V1 | Home router, no isolation, no internet (WAN unplugged) |
| V2 | Hotspot owned by an Android phone (which may be host or client) |
| V3 | Hotspot owned by an iPhone (which may be host or client) |

and for V2 and V3 two **role variants**: hotspot owner is the **host**, hotspot owner is a **client**. Plus a negative control: a router or guest network with client isolation, expected to fail with a clear message.

That is 4 combinations × (1 + 2 + 2) variants = 20 test cells, each repeated 20 times ([poc-plan](poc-plan.md)). Each cell is recorded with device models, OS versions and browser versions.

## Minimum versions (OPEN Q-03; D-035: the floor is the OS on the owner's test devices, numbers PROVISIONAL; the defaults below are stand-ins)

| Platform | Minimum | Recommended |
|---|---|---|
| Android | API 24 (Android 7), Chromium WebView 100+ | Android 10+ for hosting |
| iOS | 17 (client) | 18.4 or later (host; wake lock in standalone) |

These bounds are the intersection of Capacitor 8's floor (API 24), WebRTC maturity, and the wake-lock fix. Revisit after the PoC.

## Known platform-specific mitigations

| Issue | Mitigation | Doc |
|---|---|---|
| mDNS-hidden IPs | Camera-active pairing mode | [webrtc-architecture](webrtc-architecture.md) |
| AP interface invisible | Test; fall back to Android native helper if needed; advise the other phone as hotspot owner | [ice-and-connectivity](ice-and-connectivity.md) |
| iOS background suspension | Host foreground banner; wake lock; fast rejoin | [app-lifecycle-and-keep-awake](../07-platforms-and-distribution/app-lifecycle-and-keep-awake.md) |
| WebView camera | Manifest + runtime permission + `onPermissionRequest` | [android-and-capacitor](../07-platforms-and-distribution/android-and-capacitor.md) |
| Safari no BarcodeDetector | WASM decoder bundled | [technology-stack](../02-architecture/technology-stack.md) |
| No automatic reconnect | Rejoin flow | [disconnection-and-reconnection](disconnection-and-reconnection.md) |

## Results log

PoC results are appended to `docs/04-networking/poc-results/` (one file per run: devices, versions, cell, attempts, successes, failure notes, screenshots/photos) and summarised here. **Empty until Phase 2.**

## Related Documents

[poc-plan](poc-plan.md) · [real-device-testing](../09-testing-and-quality/real-device-testing.md) · [evidence-log](../00-review/evidence-log.md)
