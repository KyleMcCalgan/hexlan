# Networking Proof-of-Concept Plan (Phase 2)

> **Maturity:** Planning baseline v0.1 · **Area:** Networking · **Phases:** 2 · **Last reviewed:** 2026-12-20

## Purpose

Prove or disprove, on **physical phones and no internet**, that the offline QR + WebRTC design works for every host and client combination. The entire project's feasibility hangs on this; it runs *before* any UI work (Gate G2).

## Scope

A throw-away test harness that shares the real `protocol/` and `transport/` code. The harness UI is deliberately ugly. It is not the game.

## Questions to answer

| # | Question | Evidence needed |
|---|---|---|
| Q1 | Do iOS Safari (PWA) and Android (WebView APK) establish data channels offline with reconstructed SDP from the compact codec, in all four host/client combinations? | Success counts per cell |
| Q2 | Does the camera-active pairing mode yield usable host candidates (not only `.local`) on each browser? | Candidate dumps |
| Q3 | Does it work on each hotspot arrangement, including hotspot owner as client? | Cell results |
| Q4 | How reliable is single-QR v6 scanning phone-to-phone? | Scan time and failure rate |
| Q5 | How long does pairing take end to end? | Timings |
| Q6 | What do latency and message loss look like over a 60-minute session with 3 clients? | RTT p50/p95/p99, errors |
| Q7 | What happens on screen lock, app switch, airplane toggle, hotspot toggle? | Behaviour table |
| Q8 | Does the wake lock hold on the host in iOS standalone PWA, and on Android APK? | Observed durations |
| Q9 | Is an Android native helper needed? | Which cells need it |
| Q10 | Which OS and browser versions form the minimum supported matrix? | Version table |

## Milestones (also in [phase-2](../12-project-management/phases/phase-2-networking-poc.md))

| Milestone | Content |
|---|---|
| P2-M1 | Codec and `PeerLink` implemented with unit tests; browser SDP capture fixtures (Chrome, WebView, Safari) |
| P2-M2 | Camera + WASM QR scanner/generator working offline in PWA and APK; scan reliability test |
| P2-M3 | Two-device pairing, Android↔Android and iOS↔iOS (host + client) |
| P2-M4 | Cross-platform pairing, Android↔iOS both ways; hotspot matrix (V1 to V3, owner as host and as client); pairing-code decision |
| P2-M5 | Messaging layer: heartbeat, echo, throughput; 60-minute soak with 3 clients (one host, three clients; 4 devices) |
| P2-M6 | Lifecycle tests (lock, background, kill, airplane, hotspot toggle); wake lock; fallback and helper decision; written results and **Gate G2 review** |

## Test devices (minimum)

| Role | Needed |
|---|---|
| Android phones | 2 different brands/OS versions (e.g. Android 10 to 14); ideally 1 low-end |
| iPhones | 2 (one on iOS 17.x, one on 18.4+ or 26) |
| Network | A home router that can be disconnected from the internet; a router or guest network with client isolation for the negative control |
| Extras | A fourth device for the 3-client soak; a charger and stand for the host |

Hardware inventory is OPEN (Q-02, Q-17).

## Test matrix

20 cells = 4 host/client combinations × 5 network variants (V1; V2 owner host; V2 owner client; V3 owner host; V3 owner client). Each cell: **20 consecutive pairings**, new QR exchange each time, no app restart in between, recorded in a table:

`cell, attempt, scan_offer_ms, scan_answer_ms, connect_ms, candidates_types, result, failure_code, notes`

Plus extended tests on at least the best two cells and the worst two cells: 60-minute soak; lifecycle tests.

## Gate G2

**GO** requires all of:

1. For **each** of the four host/client combinations, in at least one network variant, **≥ 95% of 20 consecutive pairings** succeed within 60 s (the user-facing pairing time includes scanning).
2. A documented, user-explainable instruction exists for each combination to succeed (for example "use an Android hotspot"). Variants that fail are listed as unsupported with a clear in-app message.
3. 60-minute soak with a host and **≥ 3 clients**: no unexpected disconnections that heartbeats did not recover from automatically; p95 message round-trip < **150 ms**; no memory growth above 50 MB.
4. Lifecycle behaviour is characterised: the time a locked or backgrounded client or host survives, and the rejoin works in every case where the connection broke.
5. The negative control (client isolation) fails cleanly with the right diagnostic.

**GO with constraints:** criterion 1 is met only for some combinations or networks. The app ships with explicit constraints (for example "iPhone can join but cannot host") and the requirements (REQ-NET-02) are amended by a recorded decision.

**NO-GO:** criterion 1 is not met for any cross-platform combination. Choose from the exits in [roadmap](../01-project-overview/roadmap.md#if-gate-g2-fails).

## Risks of the PoC itself

| Risk | Mitigation |
|---|---|
| Too few devices | Borrow; minimum two phones per platform is a hard precondition; record exactly what was tested |
| Results depend on one router/hotspot model | Test at least two distinct networks; record models |
| OS update mid-PoC | Record versions; re-run affected cells |
| Camera pairing is clumsy, hiding networking results | P2-M1 text-paste path lets networking be tested independent of QR scanning |

## Deliverables

- Harness code in `src/` (as production modules where possible) and a `poc/` entry page.
- Results in `docs/04-networking/poc-results/` and an updated [platform-compatibility](platform-compatibility.md).
- A decision recorded in [decision-log](../12-project-management/decision-log.md): ADR-003 status → DECIDED, DECIDED-with-constraints, or SUPERSEDED.

## Related Documents

[platform-compatibility](platform-compatibility.md) · [networking-testing](../09-testing-and-quality/networking-testing.md) · [real-device-testing](../09-testing-and-quality/real-device-testing.md) · [ADR-003](../02-architecture/architecture-decisions/adr-003-webrtc-transport.md)
