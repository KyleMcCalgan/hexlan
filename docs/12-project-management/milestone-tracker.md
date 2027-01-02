# Milestone Tracker

> **Maturity:** Planning baseline v0.1 · **Area:** Project management · **Phases:** all · **Last reviewed:** 2026-12-24

## Purpose

The live status of every milestone and gate. Agents update the row when a milestone's acceptance criteria are met; the owner confirms gates.

Status values: NOT STARTED, IN PROGRESS, BLOCKED, DONE (criteria met and recorded), WAIVED (with decision-log entry).

## Phase 0

| Milestone | Title | Status | Evidence / report |
|---|---|---|---|
| P0-M1 | Review and baseline the documentation | IN PROGRESS | Docs delivered; reference-game name redacted (D-031); full finding-by-finding owner review still pending |
| P0-M2 | Resolve blocking questions | IN PROGRESS | Q-01, Q-02, Q-04, Q-11, Q-17, Q-22 closed (D-031 to D-037); Q-03 numbers PROVISIONAL; Q-09 and Q-12 deferred to their milestones. [open-questions](open-questions.md) |
| P0-M3 | Test devices and accounts | IN PROGRESS | Devices named (D-034), OS versions pending. GitHub repo created (public, D-040). Pages, branch protection and verification registration not done |
| **G0** | Planning complete | IN PROGRESS | Not formally closed; Phase 1 started on the owner's instruction (D-038) |

## Phase 1

| Milestone | Title | Status | Evidence / report |
|---|---|---|---|
| P1-M1 | Toolchain, versions and lint boundaries | DONE | `npm run lint, typecheck, test, build, format:check, check:banned` pass on a clean clone (Node 24.22.3); boundary fixtures fail as intended (`tests/lint/boundaries.test.ts`); versions in [technology-stack](../02-architecture/technology-stack.md#pinned-versions-verified-2026-12-20-p1-m1) |
| P1-M2 | Continuous integration | IN PROGRESS | T1, T3, T4 done: CI green on `main`, `main` protected (required checks `verify` and `e2e`), Pages enabled by the owner and a push to `main` deployed https://kylemccalgan.github.io/hexlan/ (run on commit f1b79fb). T2 (debug APK job and APK artifact) moves to P1-M4 (D-041) |
| P1-M3 | Web PWA shell and offline | DONE | `tests/e2e/pwa.spec.ts`: 19 passed and 1 skipped (Chromium-only CDP check) on Chromium and WebKit in CI; Chrome reports no installability errors; offline cold start; two-build update flow; live site verified. Deviation: Lighthouse has no PWA audits any more, CDP check used instead (D-042). Manual airplane-mode checks on devices are P1-M5 |
| P1-M4 | Capacitor Android shell | NOT STARTED | **Parked** at the owner's request (D-043); Gate G1 stays open until the Android items are done |
| P1-M5 | Walking skeleton on real devices | NOT STARTED | |
| **G1** | Foundation | NOT STARTED | |

**Notes for P1-M4 (owner decision needed before it starts):** Capacitor 9.2.0 now exists next to the documented 8.7.1; its CLI needs Node 24+ and it may change the target SDK (D-020 says 36). This machine also lacks JDK 21 (has JDK 25) and the Android SDK.

**Prototype (not a milestone):** [board-3d-prototype](../05-interface-and-design/board-3d-prototype.md): standalone 3D board exploration, Blender-made models are in and wired (new look and ports: D-062); a real-device frame-rate test and the ADR are still open (D-047).

## Slice S1: two-device playable slice (D-051)

The order of work after D-051. Goal: two people on two phones can create a lobby, set rules, start a game and play it to the end, using a plain placeholder UI that is replaced later. Pass-and-play is never built. Each milestone lists the phase it draws on; their gates (G2 networking, G3 engine) still apply, and networking claims stay unproven until a physical-device result exists (AGENTS.md rule 2).

| Milestone | Title | Draws on | Status |
|---|---|---|---|
| S1-M1 | Protocol, config and lobby engine: versioned Zod messages, `GameConfig` (players 2 to 4, rule options), lobby state machine (create, join, seats, colours, ready, leave, kick, start), host-authoritative, with in-memory transport tests | P2-M1, P3-M1, P3-M2 | DONE (unit, property and in-memory wire tests only; no device result, no real transport yet) |
| S1-M2 | Transport and pairing: `Transport` interface, in-memory implementation, WebRTC data channel, QR and pairing-code signalling, reconnect | P2-M1 to P2-M5 | IN PROGRESS: Transport interface, in-memory transport, signalling codec, `PeerLink` and pairing state machines done (unit tests, and a real-`RTCPeerConnection` loopback in one page that passes in Chromium; the Windows WebKit build has no WebRTC so it skips there). QR display and camera scanning came with S1-M4, reconnecting with S1-M5 and S1-M6. Still to do: **device-matrix results** |
| S1-M3 | Sessions: `HostSession` and `ClientSession` (only the host saves), `LocalSession` as a test harness only, one shared contract test suite | session-abstraction | DONE for the lobby (contract, unit and in-memory tests; no game yet, no device result). Game messages join in S1-M5 |
| S1-M4 | Placeholder UI shell: every screen, button, modal and option for home, host, join, lobby and rules, in plain unstyled components behind the `GameSession` interface | P4 (reduced) | DONE for the lobby (merged, #18): home, join (scan or paste, answer QR and text, confirmation code), lobby (seats, rename, colour, ready, kick, add player, start with blocker reasons), rules and options (presets and every `GameConfig` option, read-only for clients), real `SessionDeps` in `src/app`, QR generator and camera scanner. Evidence: unit tests, a two-browser Playwright flow with real `RTCPeerConnection` (Chromium), 360 x 640 fit and axe scan. **Not run on a phone or camera.** Game screens join in S1-M6 |
| S1-M5 | Game rules in the engine: setup, dice, production, building, longest road, robber, trading, development cards, victory, redaction of hidden information; unit and property tests | P3-M3 to P3-M8 | DONE (merged, #19): engine, engine schemas in the protocol, host-owned game, per-seat views and events, pause and rejoin in the sessions. Unit, property and in-memory tests only; no device result |
| S1-M6 | Placeholder game UI: board list view, hand, build, trade, robber, discard, dev cards and victory modals, all driven by host-validated actions | P4 (reduced) | DONE (merged, #20; the screens were then replaced by S1-UI): plain game screens for every action (setup, roll, build, robber, discard, steal, development cards, bank and player trading, awards, pause and reconnect, end of game), driven by host-validated actions. Chromium e2e and unit tests only; no device has seen it |
| S1-UI | Interface rebuild from the owner's mockups in seven stages (D-063, D-064; stage list in [slice-s1-handoff](slice-s1-handoff.md)) | P4 (part) | ALL SEVEN BUILT, plus two rounds of owner feedback after stage 6 (D-074, D-075); the owner is playtesting. Stages 1 (3D board and landscape game screen), 2 (placing and building with a preview, D-066), 3 (dice, resources and rolling a seven, D-067), 4 (trading, D-069), 5 (development cards, D-071), 6 (information, pause, end of the game and its statistics, D-073) and 7 (home, lobby, rules, pairing and join, D-068; e2e at 360 x 640 and, for pairing, 640 x 360). Evidence: unit tests, Chromium e2e at 844 x 390 and 640 x 360 with axe, including a game played to a win. Since D-087 also upright, e2e at 390 x 844 and 360 x 640. **No recorded phone test yet** |
| S1-M7 | App and downloads: finish the PWA release path, then the Capacitor Android shell and APK on GitHub Releases (this resumes parked P1-M4; owner decision on Capacitor 8 or 9 needed first) | P1-M4, P1-M5 | IN PROGRESS: the PWA is live and every push to `main` deploys it. The Android shell and APK are NOT STARTED |
| **S1-G** | Two people test the downloaded app on real devices | | NOT STARTED |

The visual overhaul planned for after S1-G was done early, as S1-UI. Final rendered art is still open.

**Phases 2 to 5 below:** much of their work was done inside slice S1 (protocol and pairing in S1-M1 and S1-M2, the engine in S1-M5, the interface in S1-UI, sessions in S1-M3). Their rows stay as they are until somebody checks each one against its own acceptance criteria; NOT STARTED there does not mean that no code exists.

## Phase 2

| Milestone | Title | Status | Evidence / report |
|---|---|---|---|
| P2-M1 | Codec and PeerLink | NOT STARTED | |
| P2-M2 | Camera and WASM QR scanning | NOT STARTED | |
| P2-M3 | Same-platform pairing | NOT STARTED | |
| P2-M4 | Cross-platform, hotspot matrix and pairing code | NOT STARTED | |
| P2-M5 | Messaging and soak | NOT STARTED | |
| P2-M6 | Lifecycle characterisation and gate review | NOT STARTED | |
| **G2** | Networking feasibility (go / no-go) | NOT STARTED | |

## Phase 3

| Milestone | Title | Status | Evidence / report |
|---|---|---|---|
| P3-M1 | Topology, ids and configuration | NOT STARTED | |
| P3-M2 | State, PRNG and board generation | NOT STARTED | |
| P3-M3 | Setup, dice and production | NOT STARTED | |
| P3-M4 | Building and longest road | NOT STARTED | |
| P3-M5 | Robber | NOT STARTED | |
| P3-M6 | Trading | NOT STARTED | |
| P3-M7 | Development cards, army, victory, redaction, replay and size | NOT STARTED | |
| P3-M8 | Simulation, bots and gate review | NOT STARTED | |
| **G3** | Engine | NOT STARTED | |

## Phase 4

| Milestone | Title | Status | Evidence / report |
|---|---|---|---|
| P4-M1 | Shell, navigation and theme | IN PROGRESS | Started early (D-043). T1 tokens and fonts: done (`check:contrast` passes). T2 screens: Home, Version and Design preview exist; lobby, game, settings, help do not. T3 base components: Button, Panel, ResourceChip, PlayerBadge, Stepper; Sheet, Dialog, Toast, Tabs not yet. T4 i18n catalogue: done. Axe is clean on the three screens. A static sample board exists for the look only (the interactive renderer is P4-M3) |
| P4-M2 | Session interface and LocalSession | NOT STARTED | |
| P4-M3 | Board renderer | NOT STARTED | |
| P4-M4 | Setup and turn UI | NOT STARTED | |
| P4-M5 | Building and robber UI | NOT STARTED | |
| P4-M6 | Trading UI | NOT STARTED | |
| P4-M7 | Development cards, HUD and log | NOT STARTED | |
| P4-M8 | Settings, saves and help | NOT STARTED | |
| P4-M9 | Accessibility, i18n pass and gate review | NOT STARTED | |
| **G4** | Interface | NOT STARTED | |

## Phase 5

| Milestone | Title | Status | Evidence / report |
|---|---|---|---|
| P5-M1 | Host/Client sessions and real lobby | NOT STARTED | |
| P5-M2 | State synchronisation, size and timing | NOT STARTED | |
| P5-M3 | Identity and rejoin | NOT STARTED | |
| P5-M4 | Validation hardening and adversarial tests | NOT STARTED | |
| P5-M5 | Disconnection and lifecycle on devices | NOT STARTED | |
| P5-M6 | Persistence, resume and mixed-device game | NOT STARTED | |
| **G5** | Multiplayer integration | NOT STARTED | |

## Phase 6

| Milestone | Title | Status | Evidence / report |
|---|---|---|---|
| P6-M1 | Brand and assets | NOT STARTED | |
| P6-M2 | Release engineering and verification dry run | NOT STARTED | |
| P6-M3 | Performance and accessibility audit | NOT STARTED | |
| P6-M4 | Playtest, beta night and two-player decision | NOT STARTED | |
| P6-M5 | Documentation sync | NOT STARTED | |
| P6-M6 | Release | NOT STARTED | |
| **G6** | Release | NOT STARTED | |

## Playing against the computer (D-104)

The plan and the criteria are in [playing-against-the-computer](../06-application-features/playing-against-the-computer.md).

| Milestone | Title | Status | Evidence / report |
|---|---|---|---|
| BOT-M0 | Decisions and documents | DONE | 2026-12-25: ADR-012 (approved by the owner in advance, follows the plan), D-106, REQ-BOT-01 to 07, boundaries in AGENTS.md and application-structure, session-abstraction and simulation-and-bots brought in line; `check:docs` and `check:banned` pass |
| BOT-M1 | Module and simulation | DONE | 2026-12-25: `src/bot`, `tools/sim`, `tests/bot`. 10,000 games simple against simple with invariants checked: 0 broken, 0 refused, 0 forced. Same report with 5 and 8 processes, and a test that repeats a run. 12 rule sets x 100 games: no failure (some reach the turn limit, see [simulation-and-bots](../03-game-engine/simulation-and-bots.md)). The fairness test fails when the seed is left in the view or in the events |
| BOT-M2 | Shared knowledge | DONE | 2026-12-25: `src/bot/know/` (income, places, time, reach, goals, awards, trades and turn plans, unseen cards, ways to the last points). Unit tests on hand-made positions and property tests against the real engine. Time to a goal against 4,000 simulated runs in 60 positions: worst error 6.3%, mean 1.5% (limit 15%) |
| BOT-M3 | The sharp opponent | DONE: 71% instead of 85% accepted by the owner ([D-107](decision-log.md)) | 2026-12-25: built and tested (one test for each row of the decision table). **71.2% (±2.0) of 2,000 games against the simple player, seed 900001; the target is 85%.** The rest is met: no forced, missing, failed or refused move there, in 12 rule sets x 200 games and in 1,000 games against itself (invariants checked); 99% of decisions within 3.7 ms on one process (limit 5). What was tried: [simulation-and-bots](../03-game-engine/simulation-and-bots.md) |
| BOT-M4 | The relaxed opponent | DONE | 2026-12-25: `src/bot/relaxed/`, a test for each row of its column in the decision table, and tests that it robs the best tile rarely, cuts off less than `sharp` and finishes its games. Seed 900001, 2,000 games each, invariants checked: `sharp` wins 79.0% (±1.8) against it (goal 75% to 85%); it wins 33.9% (±2.1) against the simple player (goal one in three, so only just). No forced, missing, failed or refused move, in 12 rule sets either |
| BOT-M5 | In the session | DONE, the owner has yet to play it (D-108) | 2026-12-25: all 11 steps. Tests with a false clock: whole games against both, leaving and resuming in every phase, hidden and visible, an opponent that fails on purpose while both owe cards (both seating orders), rules changed before Start, an older save, limits of saves. One browser test. First download +1.7 KB; opponent 12.5 KB in a file of its own, precached. No format changed. No phone was used |
| BOT-M6 | Screens | BUILT, waits for the owner to play it | 2026-12-25: opponent window, lobby, rules, game screen, pace, leaving, play again, resume card. Five browser tests (start in three taps, play, leave, resume; rules and switching in the lobby; keyboard and accessibility at three sizes; win and play again; offline). First download 247.3 KB of 250 KB compressed. No phone was used |
| BOT-M7 | Around the game | BUILT, except the trailer | 2026-12-25: leaderboard heading, replays counted apart, rulebook page, README; tests for the counting |
| BOT-M8 | Tuning and release | NOT STARTED | |

## Playing online (D-121)

The plan and the criteria are in [playing-online](../06-application-features/playing-online.md).

| Milestone | Title | Status | Evidence / report |
|---|---|---|---|
| ON-M0 | Decisions and documents | DONE | 2026-12-27: goals, AGENTS.md, requirements, privacy, threat model. The owner has made the Cloudflare account |
| ON-M1 | Relay and transport | DONE | 2026-12-27: `relay/`, `src/transport/relay/`; `npm run check` tests the real relay on this computer |
| ON-M2 | Joining and coming back | DONE | 2026-12-27: `tests/session/online.test.ts`, three players and a break after each of the 12 opening moves; breaks later in a game are not tested one by one |
| ON-M3 | Screens | BUILT, waits for the owner to see it | 2026-12-27: `tests/e2e/online.spec.ts` in Chromium, 360 x 640 and 844 x 390 |
| ON-M4 | Online, and a game on two networks | IN PROGRESS | 2026-12-27: the relay is online and answers over the internet, tested from one computer; released with 0.8.0. A game on two phones on different networks is outstanding |
| ON-M5 | Copy to another device (Q-37) | DEFERRED | The owner, 2026-12-27: not needed now |

## Expansions (D-132)

Criteria and contents are in [phase-7](phases/phase-7-expansions.md), the exact state in [expansions-handoff](expansions-handoff.md).

| Step | Title | Status | Evidence / report |
|---|---|---|---|
| 7.1 | Foundations | BUILT, not released | 2027-01-02: recorded Classic games replay the same; ADR-016 |
| 7.2 | Seas core | BUILT, waits for the owner to play it | 2027-01-02, release 0.14.0 (D-133): First Voyage, rules for two, board and screens, simple opponent, four chapters in the rulebook. 1,781 unit tests, some 4,100 random games, Chromium and WebKit, where the tests that connect two phones cannot run; no phone was used |
| 7.3 | More seas | IN PROGRESS | 2027-01-02: rules of scenarios 2, 3, 4, 5 and 9 on the branch `seas-scenarios` |
| 7.4 | Castles | NOT STARTED | Design decided (`castles-rules.md` on that branch) |
| 7.5, 7.6 | Both together; big scenarios | NOT STARTED | |

## Feature trailer

Stages, results and next steps are in [trailer-production](../13-assets-and-branding/trailer-production.md). **Paused by the owner on 2026-12-24.**

| Stage | Title | Status | Evidence / report |
|---|---|---|---|
| 0 | Proof | DONE | A 5-second piece, seen by the owner |
| 1 | Making | DONE | 43 recorded clips, ten scenes, music "Cat Walk" |
| 2 | Edit | DONE | First full cut of 60 seconds, delivered 2026-12-24 |
| 3 | Review | NOT STARTED | Waits for the owner's notes |
| 4 | Finish | NOT STARTED | 30-second version, approval, and the conditions for publishing |

## Update rules

1. Change status only with evidence (PR link, test run, device record).
2. Do not mark a milestone DONE if any acceptance criterion is UNVERIFIED.
3. Record WAIVED items in the [decision-log](decision-log.md).
4. Keep this file and the phase files in step; the phase files define criteria, this file records status.

## Related Documents

[phase-plan](phase-plan.md) · [acceptance-criteria](../09-testing-and-quality/acceptance-criteria.md) · [agent-workflow](../10-development-and-workflow/agent-workflow.md)
