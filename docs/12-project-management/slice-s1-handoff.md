# Slice S1 Handoff

> **Maturity:** Working note v0.1 · **Area:** Project management · **Phases:** S1 · **Last reviewed:** 2026-12-21

## Purpose

Where slice S1 stands and what a fresh session must know to carry on with S1-M5 to S1-M7 without re-deriving anything. The work list is in the [milestone-tracker](milestone-tracker.md); the decision is [D-051](decision-log.md).

## Goal (D-051)

Two people on two phones can create a lobby, join it, set the rules and options, start a game and play it to the end. The UI is a deliberately plain **placeholder** (every screen, button, modal and option works, built from simple unstyled components behind `GameSession`). **No pass-and-play, ever.** Visual design, art, motion and the 3D board come after the slice is proven on real devices.

## Done and merged (all on `main`)

| Milestone | What exists | Evidence level |
|---|---|---|
| S1-M1 | `GameConfig` (one Zod schema in the engine, presets, patch merge); one strict schema per protocol message with `encode` / `decode`; the pure host lobby machine and the host-side client-message handler. ADR-010: the protocol may import engine schemas. | unit, property, in-memory wire tests |
| S1-M2 | `Transport` interface; `MemoryNetwork` / `MemoryTransport`; compact QR codec v1, SDP parse and rebuild, text form, confirmation code; `PeerLink` (WebRTC); host and client pairing machines; `MemoryLinkHub` for tests. | unit tests; real-`RTCPeerConnection` loopback in one page (Chromium) |
| S1-M3 | `GameSession` interface, `HostSession`, `ClientSession`, `createLocalTable` (test harness), contract and connection tests. Lobby only. | unit, contract, in-memory tests |
| S1-M4 | Placeholder UI for the lobby: home, join, lobby, pairing sheet, rules. `src/app/session-deps.ts` (real `SessionDeps`), `src/stores/session-store.ts` (the UI's one source of the session), `src/platform/qr-scanner.ts` and `wake-lock.ts`, `QrCode` and `QrScanPanel` components, `HostSession.applyPreset`. D-054. | unit tests; two-browser Playwright flow over real `RTCPeerConnection` in Chromium by pasting text; 360 x 640 and axe checks. **Camera scanning has never run on a device** |

**No networking item is IMPLEMENTED:** nothing has run on a phone, hotspot or Wi-Fi (AGENTS.md rule 2).

## Still to do

- **S1-M5 rules engine:** setup, dice, production, building, longest road, robber, trading, development cards, victory, per-seat redaction, PRNG, board generation; unit and property tests. Rules are in `docs/03-game-engine/`. Q-12 `[CONFIRM]` rules use the proposed values in the rules reference (add anything new to open-questions). Game messages (`STATE`, `STATE_UPDATE`, `ACTION`, `ACTION_ACK`, `ACTION_REJECT`, `RESYNC_REQUEST`, `PAUSE`, `RESUME`, `PRESENCE`) currently carry `unknown` payloads: replace them with the engine's schemas. Host sessions then own the `GameState`; clients receive only `GameView`.
- **S1-M6 placeholder game UI:** board as a list or plain view, hand, build, trade, robber, discard, dev cards, victory modals, all through host-validated actions.
- **S1-M7 app and downloads:** finish the PWA release path, then the Capacitor Android shell and APK. **Needs the owner's decision on Capacitor 8 vs 9** ([ADR-005](../02-architecture/architecture-decisions/adr-005-capacitor-android.md), tracker P1-M4 notes) and a **JDK 21 plus Android SDK install** on the owner's machine.
- **S1-G:** two people test the downloaded app on real devices. The device matrix is in [real-device-testing](../09-testing-and-quality/real-device-testing.md).

## Known gaps to close along the way

- **Pairing UI gaps (S1-M4):** the joining phone's camera is not kept on while its answer QR is shown (qr-connection-flow asks for it, for candidate visibility, F-03); the host does not switch to the scanner by itself after 8 s (both the scan button and the paste box are on one screen); no pre-flight checks (Wi-Fi, battery); the camera permission prompt comes when the scan button is tapped. The `.wasm` scanner path, the native `BarcodeDetector` path and `getUserMedia` are untested on any device or in CI (no camera there). The name is remembered only until the app closes (no persistence yet).
- **WebKit pairing finding (S1-M4):** in Playwright's WebKit on Linux CI, two browser contexts paired by pasted text did not open the data channel within 30 s, while the single-page loopback passes and Chromium passes both. The cause was not investigated (R-02, mDNS-hidden candidates, is the likely suspect), so the two-context e2e tests run in Chromium only. A real iPhone Safari result is what decides.
- **Rejoin UI:** none yet; `ClientSession.rejoinRecord` is still unused by the UI.
- **In-game reconnect:** a dropped seat rejoins with a fresh QR exchange and its seat token ([session-and-identity](../04-networking/session-and-identity.md), [disconnection-and-reconnection](../04-networking/disconnection-and-reconnection.md)). The lobby frees a dropped seat; the in-game rejoin, pause and resume are not built. `ClientSession.rejoinRecord` is the data to store.
- **Deflated-SDP fallback** (fflate) and base45 text are not built; `PeerLink` refuses an SDP the compact codec cannot carry.
- **Saving:** only the host saves; persistence (IndexedDB) is not started. The host's autosave and resume lobby are Phase 5/6 items in the docs; decide in S1 whether the slice needs them (a game lost when the host app dies is acceptable for the first device test, and should be said so).
- **Camera permission** is needed for real IPs instead of mDNS names while pairing ([ice-and-connectivity](../04-networking/ice-and-connectivity.md)); the text fallback exists.

## Conventions that bit

- Branch per milestone, Conventional Commits, squash-merge when `verify` and `e2e` pass. Every commit ends with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`; PR bodies end with `🤖 Generated with [Claude Code](https://claude.com/claude-code)`.
- The reference game is **voldemort** everywhere. `npm run check:banned` also scans untracked files (delete stray `.vitest/` reporter output).
- Write files with LF line endings (`npm run check:docs`).
- fast-check 5: `await fc.assert(...)` inside an `async` test; `void` hides failures.
- Vitest sometimes fails every suite with "reading 'config'" even with `--no-cache`; `npx vitest run --pool=forks` once cleared it (S1-M4). It is a local flake, CI was never affected.
- Run `npm run lint && npm run typecheck && npm run test && npm run build && npm run check:banned && npm run check:docs && npm run format:check && npm run check:contrast` before a PR.
- Decisions: the next free decision id follows the last row of the decision log (it was 54 after D-053); ADRs live in `docs/02-architecture/architecture-decisions/` and the next one follows ADR-010. No new runtime dependency outside the stack doc without asking.
- Lint boundaries: `ui` imports `stores`, `session` and engine/protocol types only, never transport or persistence; `session` takes everything impure through `SessionDeps`.
