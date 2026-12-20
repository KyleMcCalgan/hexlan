# Phase 2: Networking Proof of Concept

> **Maturity:** Planning baseline v0.1 · **Area:** Project management · **Phases:** 2 · **Last reviewed:** 2026-12-20

## Purpose

Establish, on physical devices, whether the offline QR-signalled WebRTC design works for Android and iOS in either role. This phase decides whether the project continues as specified (**Gate G2**).

## Objective

Produce evidence, not a feature. The PoC app is throwaway-quality UI over production-quality `protocol`, `transport` and codec code. The test procedure, matrix and reporting are in [poc-plan](../../04-networking/poc-plan.md); this file defines the milestones.

## Prerequisites

G1 passed; at least one iPhone and one Android phone, preferably two of each; a router allowing client-to-client traffic; ability to create hotspots on both platforms ([real-device-testing](../../09-testing-and-quality/real-device-testing.md)). Phase 2 may run in parallel with Phase 3.

## Milestones

### P2-M1 Codec and PeerLink
**Objective:** A tested compact signalling codec and a minimal peer connection wrapper.
**Tasks**
- P2-M1-T1 Implement `qr-payload` encode/decode per [qr-payload-codec](../../04-networking/qr-payload-codec.md) with CRC, versioning, 120 B cap; property tests with `fast-check`.
- P2-M1-T2 Implement the SDP builder that reconstructs a valid remote description from the compact payload (derived values and fixed attributes); unit-test against captured real SDP from both platforms.
- P2-M1-T3 Implement `PeerLink` ([webrtc-architecture](../../04-networking/webrtc-architecture.md)): non-trickle gathering with 5 s cap, negotiated channel id 0, timeouts, state events, diagnostics; no `restartIce`.
- P2-M1-T4 Loopback test (two `RTCPeerConnection`s in one page) in CI via Playwright.
**Deliverables:** `protocol`/`transport` modules and tests.
**Acceptance criteria:** Round-trip property tests pass; compact payload for 3 IPv4 candidates is 94 bytes; loopback pairing passes in Chromium and WebKit.
**Risks:** R-01, R-02.

### P2-M2 Camera and WASM QR scanning
**Objective:** QR display and scanning work on real phones in the browser and in the APK.
**Tasks**
- P2-M2-T1 QR display component (`uqr` or equivalent) with adaptive size and ECC; brightness hints.
- P2-M2-T2 Scanner using `barcode-detector` with the bundled, precached zxing-wasm; camera lifecycle control (start/stop, torch where available).
- P2-M2-T3 Android WebView camera wiring: manifest, runtime permission, `onPermissionRequest` grant ([android-and-capacitor](../../07-platforms-and-distribution/android-and-capacitor.md)).
- P2-M2-T4 Measure scan time, success rate at v5/v6 and v16 on at least two phones each; test the manual text fallback.
- P2-M2-T5 Verify the scanner works fully offline (airplane mode).
**Deliverables:** Scan/display modules; measurements in the PoC report.
**Acceptance criteria:** v6 codes scan in under 2 s median on every test device; WASM loads offline on iOS and Android; permission denial path works.
**Risks:** R-04.

### P2-M3 Same-platform pairing
**Objective:** First real pairings: iOS↔iOS and Android↔Android on a normal Wi-Fi router.
**Tasks**
- P2-M3-T1 PoC screens: Host (show OFFER, scan ANSWER), Join (scan OFFER, show ANSWER), result display with candidate types and timings.
- P2-M3-T2 "Pairing mode" camera-active behaviour for mDNS avoidance (F-03) and verification of candidate types captured.
- P2-M3-T3 Run 20 pairings per same-platform combination; record every attempt in the real-device record template.
**Deliverables:** Run records.
**Acceptance criteria:** Success rate reported honestly with failure codes; any failures categorised (scan, ICE, DTLS, timeout).
**Risks:** R-01, R-02, R-16.

### P2-M4 Cross-platform, hotspot matrix and pairing code
**Objective:** Fill the 4 × 5 matrix in [poc-plan](../../04-networking/poc-plan.md).
**Tasks**
- P2-M4-T1 Run Android-host/iOS-client and iOS-host/Android-client on the router (V1).
- P2-M4-T2 Run both hotspot variants on both platforms (Android hotspot owner host/client, iPhone hotspot owner host/client).
- P2-M4-T3 Implement and test the **pairing code** (short numeric check shown on both screens) for confirming the right device (Q-16).
- P2-M4-T4 Negative control: client isolation enabled must fail cleanly with a useful message.
- P2-M4-T5 Update [platform-compatibility](../../04-networking/platform-compatibility.md) with measured results.
**Deliverables:** Completed matrix; compatibility doc.
**Acceptance criteria:** Each of the 20 cells has a result (PASS ≥ 95% of 20 or recorded failure mode).
**Risks:** R-01, R-02, R-03.

### P2-M5 Messaging and soak
**Objective:** Reliable message exchange and a stability soak.
**Tasks**
- P2-M5-T1 Implement `HELLO/WELCOME`, `PING/PONG`, presence states and an echo/stress channel per [message-protocol](../../04-networking/message-protocol.md).
- P2-M5-T2 Host with ≥ 3 clients (use two real phones plus browser peers if needed, clearly labelled) for 60 minutes; sample RTT and memory.
- P2-M5-T3 Measure message sizes and a simulated 16 KiB worst-case STATE.
**Deliverables:** Soak report with RTT percentiles and memory growth.
**Acceptance criteria:** p95 RTT < 150 ms; memory growth < 50 MB; no message loss on the reliable channel.
**Risks:** R-14.

### P2-M6 Lifecycle characterisation and gate review
**Objective:** Learn what backgrounding does and decide G2.
**Tasks**
- P2-M6-T1 Matrix of lifecycle events (lock screen, app switch for 5/30/120 s, airplane toggle, Wi-Fi toggle, kill) per platform and role; record detection time and recovery option.
- P2-M6-T2 Screen wake-lock behaviour on both platforms, including installed iOS web app.
- P2-M6-T3 Decide minimum OS versions (Q-03) from evidence.
- P2-M6-T4 Write the G2 report with a recommendation: GO, GO with constraints, or one of the exit options in [roadmap](../../01-project-overview/roadmap.md#if-gate-g2-fails).
- P2-M6-T5 Update ADR-003 and the risk register with outcomes.
**Deliverables:** `gates/g2-report.md`; updated docs.
**Acceptance criteria:** G2 checklist complete; owner decision recorded in the [decision-log](../decision-log.md).
**Risks:** R-03.

## Gate G2 (go / no-go)

[Criteria](../../04-networking/poc-plan.md#gate-g2) and [checklist](../../09-testing-and-quality/acceptance-criteria.md#g2-networking-feasibility-phase-2-gono-go). **Do not start P4-M2 or later interface work against real networking until G2 is decided.** Phase 4 itself may start on `LocalSession` if G2 passes or passes with constraints.

## Related Documents

[poc-plan](../../04-networking/poc-plan.md) · [ice-and-connectivity](../../04-networking/ice-and-connectivity.md) · [ADR-003](../../02-architecture/architecture-decisions/adr-003-webrtc-transport.md)
