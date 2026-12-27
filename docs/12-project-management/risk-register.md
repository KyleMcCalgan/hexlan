# Risk Register

> **Maturity:** Planning baseline v0.1 · **Area:** Project management · **Phases:** all · **Last reviewed:** 2026-12-20

## Purpose

Track risks with an early signal, a mitigation, a contingency and an owner. Reviewed at every gate and whenever a milestone surprises us.

Scales: Likelihood and Impact are L / M / H. Score: H×H highest. Status: OPEN, MITIGATING, REALISED, CLOSED.

## Register

| ID | Risk | L | I | Early signal | Mitigation | Contingency | Phase | Status |
|---|---|---|---|---|---|---|---|---|
| R-01 | **WebRTC fails or is unreliable between certain device/role/network combinations** (esp. iOS as host, hotspots, client isolation). F-05 | H | H | PoC cells below 95% | Phase 2 gate with a full matrix; fall back network variants; honest UI guidance; keep data channel config minimal | Roadmap exit options (constraints, native helper, scope cut) | 2 | OPEN |
| R-02 | **ICE candidate obfuscation (mDNS)** hides local addresses unless camera is active; behaviour differs across browsers and OS versions (F-03; E-01, E-02) | H | H | Candidates are `.local` names; connections fail across subnets/hotspots | Camera-active pairing mode; IPv4-only compact codec; test per OS | Text/manual candidate entry; require camera pairing | 2 | OPEN |
| R-03 | **Background suspension and lifecycle** break connections or lose the host (F-06; E-07, E-08) | H | M | Connection drops when screen locks or app switches | Wake lock, auto-pause, host-resume from save, honest messaging | Keep-awake guidance; recommend host stays foreground | 2, 5 | OPEN |
| R-04 | **QR scanning unreliable** (WASM load, camera, low light, small screens) (F-17, F-18; E-14, E-15) | M | H | Scan failures over 5%; long scan times | Compact v6 payload, bundled WASM, text fallback, scanning tips | Manual text pairing as primary path | 2 | OPEN |
| R-05 | **Version skew** between players' installed apps produces confusing failures (F-07) | M | M | Handshake version rejects in testing | Exact protocol/rules version match with clear "update" messages; version in About | Offer a "compatibility mode" only if cheap | 5, 6 | OPEN |
| R-06 | **Android developer verification** blocks installation of the APK on certified devices (F-08; E-11) | M | H | Install blocked on test phone; policy changes | Choose route early (Q-04); register; document sideload and verification steps | Distribute as PWA on Android as well | 6 | OPEN |
| R-07 | **Rules bugs** (longest road, robber, trading, edge cases) | H | M | Simulation invariant failures; playtest disputes | Spec traceability, property tests, simulation of 10,000 games, golden tests, owner confirmations (Q-12) | Patch quickly; versioned rules to avoid mixed rules | 3 | OPEN |
| R-08 | **Scope creep / agent drift** (multiple agents diverge from the architecture) | M | M | Boundary lint failures; PRs touching many areas | AGENTS.md, lint boundaries, milestone-scoped PRs, completion reports, ADRs | Freeze scope; refactor week | all | OPEN |
| R-09 | **Intellectual property / trademark exposure** (name, art, text, trade dress) (F-10; E-19) | M | H | Similarity in reviews; name conflicts | Original name, art and wording (standard mechanic terms are used by owner decision D-052, so the terms are cheap to change: catalogue strings; "Monopoly" is the first to swap); banned-terms check; asset register; name clearance (Q-01); IP checklist | Rename/replace assets before release; not legal advice, seek counsel for wide distribution | 0, 4, 6 | OPEN |
| R-10 | **iOS PWA storage eviction** loses saves or settings (F-16; E-09) | M | M | Missing data after weeks unused | Persistent storage request, export/import, host autosave, warnings | Prompt users to export; short retention guidance | 1, 4, 5 | OPEN |
| R-11 | **Test device availability** limits evidence quality | M | H | Fewer than 2 platforms available | Borrow devices; record exact models; label UNVERIFIED cells | Delay G2 until devices are available | 0, 2 | OPEN |
| R-12 | **Abuse by a modified or hostile client** (flooding, malformed data, secret probing) | L | M | Adversarial test failures | Validation pipeline, rate limits, seat tokens, strict schemas | Disconnect and lock lobby | 5 | OPEN |
| R-13 | **Rejoin UX burden**: a rejoin costs two scans, which may frustrate players (F-01) | H | M | Beta feedback; slow recoveries | Fast rejoin flow, auto-pause, clear copy, optional "save and resume later" | Investigate faster rejoin (PROPOSED: pre-scanned rejoin codes) | 5, 6 | OPEN |
| R-14 | **Performance on low-end phones** (3D board since D-063, large state, animations) | M | M | Frame rate < 45 fps on reference devices | Budgets, profiling, reduce reflow, limit animation, memoisation | Lighter 3D quality, or the flat SVG board as the default | 4, 6 | OPEN |
| R-15 | **Supply-chain or toolchain breakage** (npm packages, Vite/Capacitor major updates, Android SDK) | M | M | CI failures after updates; audit alerts | Lockfile, pinned versions, scheduled dependency review, minimal dependencies | Pin and defer upgrades | all | OPEN |
| R-16 | **Platform permission drift** (Local Network permissions for WebRTC on browsers/OS; Android 17) (F-09; E-03, E-04, E-12) | M | H | New prompts or silent blocks after OS updates | Stay at targetSdk 36; retest on each OS major; document prompts | Adapt UX; text fallback; constraints | 2, 6 | OPEN |
| R-17 | **Two-player balance** poor or controversial | M | L | Simulation win rates outside 50% ±3% | Choose option by simulation; ship as experimental | Remove 2-player from v1.0 | 3, 6 | OPEN |
| R-18 | **Documentation drift** from implementation | H | M | Docs contradicted by code or tests | Doc updates required by PR template; consistency checks; sync milestone P6-M5 | Freeze and re-baseline docs | all | OPEN |
| R-19 | **Hidden information leak** through state, events or logs (F-11) | M | H | Secrecy test failures; devtools shows other hands | Per-seat projection allow-list, redacted events, exhaustive tests, network capture review | Patch and bump rules/protocol version | 3, 5 | OPEN |
| R-20 | **Save corruption or loss** on kill/crash | M | H | Kill tests fail; corrupt saves | Double-slot writes, checksums, validation, export | Fall back to previous slot; recover from log | 4, 5 | OPEN |
| R-21 | **Computer opponent is no fun**, too weak or seems to cheat | M | M | Owner notes strange moves; win shares in simulation outside the goals | Fairness test, simulation, weights apart from logic, playtests ([playing-against-the-computer](../06-application-features/playing-against-the-computer.md)) | Release only the opponent that is good enough | after S1 | OPEN |
| R-22 | **The free relay changes or runs out**, or strangers use it up | M | M | Online play refuses to connect; allowance used up in the Cloudflare dashboard | No payment method on the account, limits in the relay, plain message in the app ([playing-online](../06-application-features/playing-online.md)) | Play locally; move the small relay elsewhere | after S1 | OPEN |

## Top risks to watch

1. R-01/R-02 (networking), which are the project's existential risk and are why Phase 2 is a gate.
2. R-06 and R-09 (distribution and IP), which are external and can be partly reduced by early decisions.
3. R-13 and R-03 (rejoin and lifecycle), which will define how good the multiplayer feels.

## Review log

| Date | Gate/event | Changes |
|---|---|---|
| 2026-12-20 | Planning baseline | Initial register |

## Related Documents

[open-questions](open-questions.md) · [phase-plan](phase-plan.md) · [architecture-review](../00-review/architecture-review.md)
