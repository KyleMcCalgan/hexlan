# Architecture and Plan Review

> **Maturity:** Planning baseline v0.1 · **Area:** Review · **Phases:** 0 · **Last reviewed:** 2026-12-20
> **Reviewer role:** Senior software architect / technical project planner
> **Input:** [PROJECT_HANDOFF.md](../PROJECT_HANDOFF.md) (frozen original brief)

## Purpose

Critically evaluate the handoff: architecture, stack, networking, scope and roadmap. Identify technical inaccuracies, missing requirements, risks, contradictions and improvement opportunities. Every finding has an ID (`F-xx`) so that other documents, the [risk register](../12-project-management/risk-register.md) and the [decision log](../12-project-management/decision-log.md) can refer to it.

Status labels used throughout the docs are defined in [docs/README.md](../README.md#status-labels). Evidence behind each external claim is in [evidence-log.md](evidence-log.md) (`E-xx`).

## 1. Verdict

**Conditional GO.** Proceed through Phase 0, 1 and 2 only. Commit to the full build only after the networking proof of concept passes Gate G2 on physical devices.

The vision and the main structural choices are sound:

- One TypeScript codebase, a pure game engine, a host-authoritative model and no backend are all correct for this product.
- WebRTC data channels are not just a good option here, they are close to the **only** option. An iOS home-screen web app cannot listen on a socket, cannot use Bluetooth or Wi-Fi Direct, and cannot talk plain `ws://` from an HTTPS page. If an iPhone must be able to host, or even just join an Android-hosted game with no server, WebRTC with out-of-band signalling is the one transport that works in both runtimes.
- The PWA (iOS) plus Capacitor (Android) split is the cheapest legitimate distribution route. It avoids the US$99 per year Apple programme and the Play Store.

But the brief contains **four technical inaccuracies** and **one unproven assumption on which everything depends**:

| # | Issue | Severity |
|---|---|---|
| F-01 | "Reconnection attempts" cannot work automatically. Once a peer connection has fully failed there is no signalling channel left, so a rejoin needs a new QR exchange. | Critical |
| F-02 | The proposed signalling flow lists "ICE candidate exchange" as a separate step. With no signalling channel, candidates must be **fully gathered and embedded** before the QR is shown. | Critical |
| F-03 | Browsers hide local IPs behind mDNS names unless camera permission is granted. On a phone hotspot the mDNS names may not resolve. | Critical |
| F-04 | Raw SDP is too big for a comfortable QR code (about 690 B gives QR version 21, 101 x 101 modules). It needs a compact codec. | Critical |
| F-05 | Whether WebRTC host candidates work on phone-hotspot networks, especially when the hotspot owner is also a peer, is **undemonstrated** on iOS and Android. | Critical (gating) |

## 2. Can the offline PWA plus APK architecture reliably support Android and iOS multiplayer with either platform hosting?

**Answer: probably yes for a foreground game, but not yet proven, and "reliably" will have to be earned by design.** The table gives the documented evidence and the remaining unknowns for each combination. "Documented" means platform documentation or credible bug-tracker evidence exists. "Unproven" means only a physical-device test can settle it.

| Host | Client | Documented support | Main unknowns (all settled in Phase 2) | Confidence today |
|---|---|---|---|---|
| Android (APK) | Android (APK) | WebView is Chromium, so WebRTC data channels are supported. | Hotspot-owner AP-interface candidates. WebView mDNS behaviour. Camera permission wiring in the WebView. | Medium-high |
| Android (APK) | iPhone (PWA) | Safari supports data channels and (with capture permission) real host candidates. | Safari reaching an Android hotspot address. mDNS resolution across the hotspot. | Medium |
| iPhone (PWA) | Android (APK) | Same as above in the other direction. | iOS Personal Hotspot subnet (`bridge100`, 172.20.10.0/28) and whether WebKit gathers on it. Host suspension when the screen locks. | Medium-low |
| iPhone (PWA) | iPhone (PWA) | Both Safari. | Same as above, plus both ends being backgrounded by iOS. | Medium-low |

Things that would make the architecture fail, in order of likelihood:

1. **No usable host candidate** is produced on one platform's hotspot interface (F-03, F-05). Mitigation: camera-primed gathering, topology rule "hotspot owner need not be game host", and an Android-only native helper to inject candidates ([ice-and-connectivity.md](../04-networking/ice-and-connectivity.md)).
2. **Client isolation** on the shared network. Phone hotspots normally do not isolate clients, but some routers and OEM hotspots do. Mitigation: detect and explain ([platform-compatibility.md](../04-networking/platform-compatibility.md)).
3. **Background suspension** kills the host. iOS suspends web apps shortly after they leave the foreground (E-08). Mitigation: the host stays in the foreground, wake lock plus fallback, clear UI, pause-and-rejoin (F-06, F-01).
4. **Platform permission drift.** Android 17 gates local-network traffic for apps that target API 37 (E-12). Chrome plans to gate WebRTC behind its Local Network Access prompt (E-04). Mitigation: target SDK 36 for now, a watch item in the [risk register](../12-project-management/risk-register.md).

There is **no viable fallback transport** for iOS-hosted games if WebRTC fails there (F-05, see [ADR-003](../02-architecture/architecture-decisions/adr-003-webrtc-transport.md)). That is why Phase 2 is a hard gate with defined exit options.

## 3. Findings

Severity: **Critical** = invalidates part of the plan as written. **High** = likely to cause rework or failure if ignored. **Medium** = should be fixed before the affected phase. **Low** = polish.

### Critical

**F-01 Reconnection is not automatic.** (Handoff 4.3, 5.4, 7.3, 10 Phase 5)
WebRTC needs a signalling channel to renegotiate. After a connection has failed there is none, because the only channel was the QR exchange. "Reconnection attempts" can therefore mean only two things: the ICE layer recovers by itself from a transient network change (WebRTC does this for the `disconnected` state), or the players re-pair with a new QR exchange.
*Recommendation:* design rejoin as a first-class flow: seat token, host reserves the seat, game auto-pauses, a short "Rejoin" QR flow. Document honestly that a rejoin costs two scans. Investigate a faster rejoin using a persistent certificate (INVESTIGATING, see [FE-02](../12-project-management/future-enhancements.md) and R-13). See [disconnection-and-reconnection.md](../04-networking/disconnection-and-reconnection.md).

**F-02 ICE exchange is not a separate step.** (Handoff 5.2 steps 6 and 7)
Without a signalling server, trickle ICE is impossible. Both peers must wait for gathering to finish and embed every candidate in the single offer or answer. Also, iceServers must be empty (no STUN), otherwise gathering waits for STUN timeouts while offline.
*Recommendation:* non-trickle signalling with a bounded gathering window ([signalling.md](../04-networking/signalling.md), [ADR-006](../02-architecture/architecture-decisions/adr-006-qr-signalling-compact-codec.md)).

**F-03 Local IPs are hidden by default (mDNS).** (Handoff 5.3)
Chromium and WebKit replace private host IPs with random `.local` names unless the page has camera or microphone permission (E-01, E-02). The peer must then resolve the name with multicast DNS. That may be blocked or flaky on a phone hotspot, and Safari had no host candidates at all without capture permission in some versions. The brief lists "mDNS candidate handling" as something to investigate but does not connect it to the QR flow.
*Recommendation:* the QR scanner needs the camera anyway, so keep a **camera stream active in "pairing mode" while ICE gathers**. Capture it in the PoC as an explicit test (candidate type: IP vs mDNS) on every platform. See [ice-and-connectivity.md](../04-networking/ice-and-connectivity.md).

**F-04 QR payload size.** (Handoff 5.2, 5.3)
Measured with a representative offer (E-20): raw SDP about 690 B, which needs QR version 21 (101 modules per side) at ECC M. Deflated is about 440 B, which needs version 16. Prior work shows naive QR signalling needs several chunked codes (E-18). A compact binary codec of about 95 B fits QR version 6 (41 modules), which scans quickly even on a dim screen.
*Recommendation:* compact binary codec with SDP reconstruction, deflated SDP as the fallback, manual text paste for development ([qr-payload-codec.md](../04-networking/qr-payload-codec.md)).

**F-05 The core assumption is untested.** (Handoff 5.3, Phase 2)
The brief says so itself. Risks specific to hotspots: the hotspot-owning phone may not gather a candidate on its own access-point interface (an Android native-WebRTC report, E-06, is weak evidence but worth testing); iOS hotspots use a /28 subnet and typically allow about 5 clients (E-05); either phone might be the hotspot owner and either might be the game host, and the brief conflates the two.
*Recommendation:* the Phase 2 matrix is **host x client x hotspot owner** (including a third-party router with client isolation toggled), not only four host/client pairs. See [poc-plan.md](../04-networking/poc-plan.md).

### High

**F-06 Background and screen-lock behaviour.** iOS stops networking when a web app is suspended (E-08). The Screen Wake Lock API did not work in installed iOS web apps until iOS 18.4 (E-07). *Recommendation:* "host must stay foreground and plugged in" is a product rule; require iOS 18.4+ for hosting or ship a tested fallback keep-awake; show a clear in-game banner when the host app is backgrounded. See [app-lifecycle-and-keep-awake.md](../07-platforms-and-distribution/app-lifecycle-and-keep-awake.md).

**F-07 Version skew is the normal case.** The PWA updates itself while the APK updates only when someone installs a new file (Handoff 2.1, 2.2). Players will routinely have different builds. *Recommendation:* put the protocol version in the QR payload and in the first message, refuse incompatible pairs with a human-readable message, and never swap the service worker mid-game. See [message-protocol.md](../04-networking/message-protocol.md), [release-and-update-process.md](../07-platforms-and-distribution/release-and-update-process.md).

**F-08 Android developer verification.** From 2026, Android requires apps on certified devices to be registered by verified developers. It starts in a few countries in September 2026 and is global in 2027. Verified developers can still sideload; there is a free limited-distribution account (up to 50 devices) and a US$25 full account; users get an "advanced flow" for unverified apps (E-11). The brief's "direct APK distribution" is still possible but is no longer "just host a file". *Recommendation:* [ADR-008](../02-architecture/architecture-decisions/adr-008-android-distribution-and-signing.md).

**F-09 Local-network permission drift.** Apps that target Android 17 (API 37) need the `ACCESS_LOCAL_NETWORK` runtime permission for local traffic; apps targeting lower SDKs keep an implicit grant (E-12). Capacitor 8 targets API 36 (E-13), so this is not blocking today. Whether WebView WebRTC traffic counts is unknown. *Recommendation:* stay on target 36 until a Phase 2 test on an API 37 device passes; add the permission flow before raising the target.

**F-10 Intellectual property and naming.** The brief says "voldemort-style". Game mechanics are generally not protectable by copyright, but names, artwork, rulebook text and trade dress are, and the rights holder has a record of acting against clones (E-19). A public GitHub repo plus a downloadable APK is exactly the profile that gets noticed. *Recommendation:* original name, art, terminology and theme; no use of the reference game's name or assets in the app, store metadata, repo or icons; get proper legal advice before public release. This review is not legal advice. See [legal-and-ip.md](../01-project-overview/legal-and-ip.md), [ADR-009](../02-architecture/architecture-decisions/adr-009-original-ip-and-branding.md).

**F-11 Hidden information versus "broadcast the state".** Handoff 5.1 says the host "broadcasts state changes" while 6.11 and 9 require hidden information to stay hidden. Both are right only if the host sends **per-seat projections**. Also, the development-card deck order and RNG state are host-only secrets. *Recommendation:* [ADR-007](../02-architecture/architecture-decisions/adr-007-deterministic-engine-and-projections.md), [game-state.md](../03-game-engine/game-state.md).

**F-12 Host migration contradicts hidden information.** (Handoff 5.4) Clients never hold the secret state, so any peer cannot simply take over. Keep the engine state fully serialisable and the host identity indirect, but treat migration as DEFERRED and say plainly that a lost host means the game continues only from the host's save.

### Medium

| ID | Finding | Recommendation | Home |
|---|---|---|---|
| F-13 | Phase order builds the whole UI (Phase 4) before networking (Phase 5), so the UI is likely to be coupled to a local engine. | `GameSession` interface from day one: `LocalSession`, `HostSession`, `ClientSession`. Run Phase 2 in parallel with Phase 3. Add a go/no-go gate. | [session-abstraction.md](../02-architecture/session-abstraction.md), [phase-plan.md](../12-project-management/phase-plan.md) |
| F-14 | GitHub Pages serves under a sub-path, has no SPA fallback and no custom headers. | Vite `base`, state-based navigation (no URL routes), correct manifest `scope`/`start_url`. | [github-pages-deployment.md](../07-platforms-and-distribution/github-pages-deployment.md) |
| F-15 | A service worker inside Capacitor is unnecessary and risks stale assets. | Register the service worker only in the web build. | [android-and-capacitor.md](../07-platforms-and-distribution/android-and-capacitor.md) |
| F-16 | iOS storage: installed web apps have their own usage counter, but there are conflicting reports of eviction (E-09). | `navigator.storage.persist()`, export/import of saves, in-app "offline readiness" check. | [persistence-overview.md](../08-storage-and-data/persistence-overview.md) |
| F-17 | QR scanning: Safari's `BarcodeDetector` is disabled by default (E-14). A WASM decoder is needed, and its `.wasm` file must be bundled and precached, not loaded from a CDN. | Bundle `zxing-wasm`/`barcode-detector` polyfill; test offline. | [qr-connection-flow.md](../04-networking/qr-connection-flow.md) |
| F-18 | Android WebView denies camera access unless the manifest, the runtime request and the WebView permission callback are all in place (E-15). | To be proven in P2-M2. | [android-and-capacitor.md](../07-platforms-and-distribution/android-and-capacitor.md) |
| F-19 | Two-player mode has no ruleset. | Ship 3-4 players first; 2-player is "experimental" until simulation-validated. | [two-player-rules.md](../03-game-engine/two-player-rules.md) |
| F-20 | Missing libraries and tooling: schema validation, QR generation and decoding, serialisable PRNG, property-based tests, import-boundary lint. | Added to the stack. | [technology-stack.md](../02-architecture/technology-stack.md) |
| F-21 | Missing product requirements: disconnect policy, AFK handling, pause, undo, accessibility, localisation. | Added with IDs. | [requirements.md](../01-project-overview/requirements.md) |
| F-22 | Toolchain constraints not stated: Capacitor 8 needs Node 22+, JDK 21, Android Studio Otter+ (E-13); vite-plugin-pwa 1.3+ for Vite 8 (E-16). | Pin in CI and docs. | [development-setup.md](../10-development-and-workflow/development-setup.md) |
| F-23 | A QR can be photographed or replayed. | One-time offers with expiry, seat tokens. Out-of-band fingerprint exchange is a real strength: it authenticates the DTLS handshake. | [threat-model.md](../11-security-and-reliability/threat-model.md) |

### Low

| ID | Finding | Recommendation |
|---|---|---|
| F-24 | The 5-6 player expansion is implied by nothing but should be explicitly out of scope. | DEFERRED in [future-enhancements.md](../12-project-management/future-enhancements.md). |
| F-25 | No error-report path, since there is no backend. | Local diagnostics screen with copy/export. |
| F-26 | Documentation tree is fragmented in places (for example separate typography, colour and iconography files, three unit/integration/E2E testing files). | Merged; see [changes-from-handoff.md](changes-from-handoff.md). |

## 4. What the brief gets right (kept as DECIDED)

Offline-first; single codebase; host-authoritative; no accounts; local persistence; no paid infrastructure; engine independent of React and the network; PWA for iOS and APK for Android; both consuming the same source; seeded deterministic board generation; configurable rules via a schema; versioned typed protocol; documentation as source of truth; phase 2 as the highest risk; "real devices are mandatory".

## 5. Roadmap review

- **Keep** the six phases and the "do not build the UI before the networking is investigated" instruction.
- **Change** Phase 1 to include a *walking skeleton*: the Phase 2 PoC needs HTTPS hosting and an APK, so the pipeline must exist first.
- **Change** Phases 2 and 3 to run **in parallel** (different agents, no code dependency), joined at Gate G2.
- **Add** a `GameSession` abstraction and hot-seat/bot play in Phase 4 so the UI never depends on how a game is hosted.
- **Add** Gate G2 exit options (GO, GO with constraints, NO-GO and what then).
- **Add** a beta game night before release (Phase 6).

Details: [phase-plan.md](../12-project-management/phase-plan.md) and the per-phase files under [phases/](../12-project-management/phases/phase-0-requirements-and-investigation.md).

## 6. Stack review

| Item | Handoff | Review result |
|---|---|---|
| React, TypeScript, Vite, Tailwind, Zustand | PROPOSED | Keep. Pin current majors at Phase 1 (Vite 8 era). |
| vite-plugin-pwa | PROPOSED | Keep, version 1.3 or newer. Use `registerType: 'prompt'`. |
| Capacitor | DECIDED (2.2) | Keep. Capacitor 8: minSdk 24, target 36, Node 22, JDK 21. |
| WebRTC DataChannels | PROPOSED | Keep, gated by Phase 2. No alternative exists for iOS hosting. |
| IndexedDB | PROPOSED | Keep via the small `idb` wrapper. |
| Vitest, Playwright | PROPOSED | Keep. Add `fast-check`. Playwright WebKit is a proxy, not iOS Safari. |
| GitHub Pages and Actions | PROPOSED | Keep. Public repo needed for free Pages. |
| *(missing)* | | Add Zod (or Valibot) for protocol validation, a QR generator, a WASM QR decoder, a serialisable PRNG, Immer, ESLint boundary rules. |

## 7. Documentation structure review

The handoff's tree is good. Changes: the review set (`00-review`), ADRs actually written, a `poc-plan`, `qr-payload-codec`, `session-and-identity`, `session-abstraction`, `legal-and-ip`, `accessibility-and-i18n`, `performance-budgets`, and per-phase milestone files. Several small files were merged. A full mapping is in [changes-from-handoff.md](changes-from-handoff.md).

## 8. Decisions needed from the owner

Ranked by how soon they block work. All are tracked in [open-questions.md](../12-project-management/open-questions.md).

1. Product name and IP posture (Q-01). Blocks branding and any public release.
2. Visual direction (Q-09). Blocks Phase 4 design system.
3. Minimum OS versions for hosting (Q-03).
4. Which Android developer-verification route (Q-04).
5. Device lab purchase or loan for Phase 2 (Q-02, Q-17).
6. Two-player ambition for v1.0 (Q-05).
7. Public or private source repository (Q-11).

## Open Questions

See [open-questions.md](../12-project-management/open-questions.md). Nothing in this review is final until the owner confirms it; items marked RECOMMENDED are the working default.
