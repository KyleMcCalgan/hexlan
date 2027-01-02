# Slice S1 Handoff

> **Maturity:** Working note v0.1 · **Area:** Project management · **Phases:** S1 · **Last reviewed:** 2026-12-23

## Purpose

Where slice S1 stands and what a fresh session must know to carry on without re-deriving anything. The work list is in the [milestone-tracker](milestone-tracker.md); the decision is [D-051](decision-log.md).

## Where we stopped (2026-12-23)

The game is playable from pairing to the winner screen and live at https://kylemccalgan.github.io/hexlan/. Work is paused: the owner playtests and comes back with changes to features, ease of use and looks. Everything is merged into `main`. `PROTOCOL_VERSION` is 11 and `RULES_VERSION` is 3, so all phones need the same version.

The latest round (D-080 to D-084) is for two people who play together often: harbours at fixed places, rules for two as the default, own harbour rates, a remembered player with a leaderboard, saving, resuming and rejoining, and a map editor with own supplies ([map-editor](../06-application-features/map-editor.md)). None of it has a recorded device test. Talked about and left for later: codes to share maps outside a game, ships, special tiles.

Since D-087 the game can be played upright as well as sideways ([layout-and-navigation](../05-interface-and-design/layout-and-navigation.md#game-screen-layout-portrait-360-x-640-minimum)). Checked in browsers only. To try on phones: whether the thumb reaches everything, tapping accuracy, the notch and the home bar, swiping up near End turn, speed on a map of 60 tiles, and turning the phone in the middle of a move.

The owner's first list of playtest notes is built (D-090 to D-095, 2026-12-23): own colours, the black tiles, a volume slider, ticking when time is short, the flat board in the style of the game, and a splash screen. Checked in browsers only; what to try on phones stands with each item in [playtest-feedback](playtest-feedback.md).

Replays (PF-07, D-096 to D-098, 2026-12-23) finish that list: every finished game is kept on every player's phone and can be watched move by move with all cards open ([replays](../06-application-features/replays.md)). It brought `PROTOCOL_VERSION` 8 and save format 2; unfinished games from before still open. Checked in tests and browsers only. **Next** is the owner's next list of notes. A game against the computer is built and live since 2026-12-25; the owner's playtest and BOT-M8 are next (D-104 to D-108, [playing-against-the-computer](../06-application-features/playing-against-the-computer.md)); it waits for the owner's word. The feature trailer has a first full cut and is paused ([trailer-production](../13-assets-and-branding/trailer-production.md#status-and-next-steps)).

The second round (PF-08 to PF-11, D-099 to D-103, 2026-12-24): the rulebook, a home screen of three cards, development cards with rendered scenes, and one way to leave every kind of page, which the phone's back button follows ([layout-and-navigation](../05-interface-and-design/layout-and-navigation.md#back-button)). Neither the protocol nor the saves changed. The scenes of the cards are made with Blender 5.1 (`tools/card-pictures/scenes.py`). Checked in tests and browsers only; what to try on phones is in [playtest-feedback](playtest-feedback.md#pf-08-to-pf-11-second-round). The rulebook describes what the engine does; where rules docs say otherwise, see Q-32.

The third round (PF-13 to PF-19, D-109 and D-110, 2026-12-25): development cards bought with one tap, no news strip upright, the player's own numbers beside their points, the board dimmed while tiles pay out, a log of pictures, the longest route through a tapped road, and a page with statistics during the game. The statistics brought `PROTOCOL_VERSION` 9, so all phones need the same version; the saves did not change. Checked in tests and browsers only; what to try on phones is in [playtest-feedback](playtest-feedback.md#pf-13-to-pf-19-third-round).

Badges (PF-12, D-111, 2026-12-27): 28 badges in four grades, a page for them, three beside the name in the lobby, a strip on the winner screen and a scene for Starlight ([badges](../06-application-features/badges.md)). They brought `PROTOCOL_VERSION` 10 and save format 3; unfinished games from before still open but count for no badge. Checked in tests and browsers only; what to try on phones is in [playtest-feedback](playtest-feedback.md#pf-12-achievements).

The fourth round (PF-20 to PF-24, D-112 to D-116, release 0.6.0, 2026-12-27): several bank trades at once, the flat board as the default, a new About page with release notes and no design preview any more, three more pages after a game (trading, best moments, time taken) and a new README. The turn times brought `PROTOCOL_VERSION` 11 and save format 4, so all phones need the same version; unfinished games from before still open. Checked in tests and browsers only; what to try on phones is in [playtest-feedback](playtest-feedback.md#pf-20-to-pf-24-fourth-round).

Emotes (PF-25, D-117, release 0.7.0, 2026-12-27): seven emotes and earned badges to send during a game and after it, with sounds, a switch for all of them and one per player ([emotes](../06-application-features/emotes.md)). They brought `PROTOCOL_VERSION` 12, so all phones need the same version; the save format did not change. Checked in tests and browsers only; what to try on phones is in [playtest-feedback](playtest-feedback.md#pf-25-emotes).

The start sound and the calmer menu (PF-26, PF-27, D-119, release 0.7.1, 2026-12-27): a sound when a new game begins, the game menu in three parts, and no board as text any more. Neither the protocol nor the saves changed. Checked in tests and browsers only. The pictures for a video channel are made ([video-channel](../13-assets-and-branding/video-channel.md)); the film is not.

The same tiles apart and the friendly robber for two (PF-28, D-120, release 0.7.2, 2026-12-27): both are defaults the host can switch off. They brought `PROTOCOL_VERSION` 13, so all phones need the same version; saves and replays did not change. Checked in tests, in simulated games and in browsers only.

Online play (D-121, ADR-014, release 0.8.0, 2026-12-27): friends who are apart play through a free relay with a room code ([playing-online](../06-application-features/playing-online.md)). Neither the protocol nor the saves changed. Checked in tests, in browsers and against the relay online; a game on two phones on different networks is outstanding.

Equal numbers apart (D-122, release 0.8.1, 2026-12-27): the default is now that equal numbers never touch, and terrain falls at random again. This corrects D-120. Only defaults changed. Checked in tests and browsers only.

The hidden game (PF-29, D-123, ADR-015, release 0.9.0, 2026-12-28): the dice on the title roll, a seven opens a small flying game, and it has a secret badge ([secret-game](../06-application-features/secret-game.md)). Neither the protocol nor the saves changed. Checked in tests and browsers only; what to try on phones is in [playtest-feedback](playtest-feedback.md#pf-29-a-hidden-game).

First test on an iPhone (PF-30, D-124, release 0.9.1, 2026-12-30): joining in one room no longer fails when the host is slow to scan, online play recovers faster after a locked screen, and the home cards look right in older Safari. Neither the protocol nor the saves changed. Checked in tests and browsers only; what to try again on the iPhone is in [playtest-feedback](playtest-feedback.md#pf-30-first-test-on-an-iphone).

The daily island and the Play window in two groups (PF-31, D-127, release 0.10.0, 2026-12-31): one short game a day against the computer, the same for everybody, with counted tries and two streaks ([daily-island](../06-application-features/daily-island.md)). Neither the protocol nor the saves changed. Checked in tests, simulated games and browsers only.

Shapes for the daily island (PF-32, PF-33, D-128, release 0.11.0, 2026-12-31): eleven maps dealt like a deck, days rich in one resource and poor in another, and a Play window that does not scroll on a tablet. Neither the protocol nor the saves changed. Checked in tests, simulated games and browsers only.

Fog and the robber in the hand (PF-34 to PF-37, D-129, D-130, release 0.12.0, 2027-01-01): hidden tiles and numbers as an option, in the map editor and on some daily islands from 2027-01-05 ([fog](../03-game-engine/fog.md)); the robber is seen while it is being tried and lands with a thud. **Protocol 14: everybody has to update.** Saves and rules did not change. Checked in tests, simulated games and browsers only.

Fog on single tiles of a map (PF-38, D-131, release 0.13.0, 2027-01-02): a tool in the map editor; the switches in the rules are for the whole board. **Protocol 15: everybody has to update.** Saves and rules did not change. Checked in tests and browsers only.

Seas (D-132, D-133, release 0.14.0, 2027-01-02): ships, the pirate, gold and a first scenario, with the published rules for two and a simple opponent ([playing-seas](../06-application-features/playing-seas.md)). **Protocol 16: everybody has to update.** Saves and Classic did not change. Checked in tests, random games and browsers only.

**Since 2027-01-02 the work is on the two expansions: read [expansions-handoff](expansions-handoff.md).**

**When work on the ordinary game resumes:** start with the owner's playtest notes in [playtest-feedback](playtest-feedback.md); new notes go there too. Record each round as one decision-log row, as D-074 and D-075 do, and update the "As built" part of the feature's doc. After that, still open: recorded device tests, the Android APK (see "Still to do").

**What the owner has asked for so far, and what should stay true:** few taps and no confirmation questions while playing; things happen by themselves where they can; every screen looks like the rest of the game and is easy on a phone, sideways and upright; thorough statistics at the end.

## Goal (D-051)

Two people on two phones can create a lobby, join it, set the rules and options, start a game and play it to the end. The UI is a deliberately plain **placeholder** (every screen, button, modal and option works, built from simple unstyled components behind `GameSession`). **No pass-and-play, ever.** Visual design, art, motion and the 3D board were meant to come after the slice was proven on real devices; the owner had them built earlier (D-063).

## Done and merged (all on `main`)

| Milestone | What exists | Evidence level |
|---|---|---|
| S1-M1 | `GameConfig` (one Zod schema in the engine, presets, patch merge); one strict schema per protocol message with `encode` / `decode`; the pure host lobby machine and the host-side client-message handler. ADR-010: the protocol may import engine schemas. | unit, property, in-memory wire tests |
| S1-M2 | `Transport` interface; `MemoryNetwork` / `MemoryTransport`; compact QR codec v1, SDP parse and rebuild, text form, confirmation code; `PeerLink` (WebRTC); host and client pairing machines; `MemoryLinkHub` for tests. | unit tests; real-`RTCPeerConnection` loopback in one page (Chromium) |
| S1-M3 | `GameSession` interface, `HostSession`, `ClientSession`, `createLocalTable` (test harness), contract and connection tests. Lobby only. | unit, contract, in-memory tests |
| S1-M4 | Placeholder UI for the lobby: home, join, lobby, pairing sheet, rules. `src/app/session-deps.ts` (real `SessionDeps`), `src/stores/session-store.ts` (the UI's one source of the session), `src/platform/qr-scanner.ts` and `wake-lock.ts`, `QrCode` and `QrScanPanel` components, `HostSession.applyPreset`. D-054. | unit tests; two-browser Playwright flow over real `RTCPeerConnection` in Chromium by pasting text; 360 x 640 and axe checks. **Camera scanning has never run on a device** |

| S1-M5 | The rules engine in `src/engine` (D-055), the engine schemas in the protocol (D-056), game handling in `HostSession` / `ClientSession` (`act`, `game`, `events`, `pausedSeats`, pause and rejoin). | 368 tests: unit per rule section, property tests with invariants after every action of random games, a fuzz test, a leak test for views and events, session tests over the in-memory network, a message-size budget test |

| S1-M6 | The placeholder game UI: `src/ui/game/*`, `GameScreen`, `GameHints` on the sessions, a Rejoin entry on Home and Join, and a Reconnect button for the host. D-057. | unit tests for the geometry and the rejoin record, a property test that the hints equal the engine's legal actions, three Chromium e2e tests (two players play the opening on the board, roll and end turns; the pause panel; 390 px fit and an axe scan) |

**Interface rebuild from the mockups (from 2026-12-22, D-063, D-064), in seven stages; the owner tries each on a phone before the next.** Rules and changes: [ui-mockup-review](../05-interface-and-design/ui-mockup-review.md).

| Stage | Content | Status |
|---|---|---|
| 1 | 3D board with the live game inside the landscape game screen; shared buttons, dialog and pictures | Built, tried by the owner on a laptop and a phone; first feedback done (D-065) |
| 2 | Placement with preview, tick and cross, directly on the board without opening Build first (D-066) | Built, in the owner's playtest. Free roads cannot be finished early: the owner wants both placed (D-072) |
| 3 | Dice, lit tiles, cards flying to the players, gain and loss badges, messages, rolling a seven (D-067) | Built, in the owner's playtest |
| 4 | Trading: offers to players, answers, incoming offer beside the board, bank and harbours (D-069) | Built, in the owner's playtest |
| 5 | Development cards: the hand, buying, playing each kind, what everybody sees (D-071) | Built, in the owner's playtest |
| 6 | Scoreboard, player and tile cards, award banner, menu, paused, connection lost, winner screen and statistics (D-073). The protocol changed: every phone needs the same new app | Built; feedback done twice (D-074, D-075), in the owner's playtest |
| 7 | Home, lobby, rules, add a player, join and versions (D-068) | Built, in the owner's playtest. Camera scanning still has no recorded device result |

**No networking item is IMPLEMENTED.** On 2026-12-22 the owner reported that a laptop and a phone on the same network paired and played (after PRs #22 to #24). Later that day the owner played a whole game to the winner screen on the live site, between a laptop and a second player. Devices and browsers are not recorded and no hotspot test has been run, so no status changes (AGENTS.md rule 2).

## Still to do

- **Playtest feedback** from the owner (see the top of this file).
- **S1-M7 app and downloads:** the PWA is live; still to do is the Capacitor Android shell and APK. **Needs the owner's decision on Capacitor 8 vs 9** ([ADR-005](../02-architecture/architecture-decisions/adr-005-capacitor-android.md), tracker P1-M4 notes) and a **JDK 21 plus Android SDK install** on the owner's machine.
- **S1-G:** two people test the downloaded app on real devices. The device matrix is in [real-device-testing](../09-testing-and-quality/real-device-testing.md).

## Known gaps to close along the way

- **Pairing UI gaps (S1-M4):** both sides hold the camera from making their code until pairing is over (F-03, D-125); the host does not switch to the scanner by itself after 8 s (both the scan button and the paste box are on one screen); no pre-flight checks (Wi-Fi, battery); the camera permission prompt comes when the scan button is tapped. The `.wasm` scanner path, the native `BarcodeDetector` path and `getUserMedia` are untested on any device or in CI (no camera there).
- **WebKit pairing finding (S1-M4):** in Playwright's WebKit on Linux CI, two browser contexts paired by pasted text did not open the data channel within 30 s, while the single-page loopback passes and Chromium passes both. The cause was not investigated (R-02, mDNS-hidden candidates, is the likely suspect), so the two-context e2e tests run in Chromium only. A real iPhone Safari result is what decides.
- **In-game reconnect:** the session layer pauses on a dropped seat and takes it back with a fresh pairing and its seat token (built and tested in memory, S1-M5). The UI has the Reconnect button (host) and a Rejoin entry (client) since S1-M6. Since D-082 the seat survives a closed app, and Reconnect holds the camera while the code is made, as the lobby does. No recorded device test yet. A phone that has lost all storage can come back too, and gets its score back (D-083, [session-and-identity](../04-networking/session-and-identity.md#a-phone-that-has-lost-its-data-d-083)).
- **Deflated-SDP fallback** (fflate) and base45 text are not built; `PeerLink` refuses an SDP the compact codec cannot carry.
- **Saving (D-082):** the host saves by itself and can resume; see [game-recovery](../08-storage-and-data/game-recovery.md#as-built-d-082). Missing: export and import, a warning when saving fails or the browser may delete the data, and carrying unfinished games over an update that changes the rules (they are refused).
- **Camera permission** is needed for real IPs instead of mDNS names while pairing ([ice-and-connectivity](../04-networking/ice-and-connectivity.md)); the text fallback exists.

## Conventions that bit

- During the interface rebuild the owner asked for commits straight to `main`, so that the live site can be tried at once; run all checks before the push and watch CI, Deploy Pages and E2E after it. Work on two computers at once goes through a branch and a squash-merged PR. Conventional Commits. Commits end with a `Co-Authored-By` line for the Claude model that wrote them; PR bodies end with `🤖 Generated with [Claude Code](https://claude.com/claude-code)`.
- The reference game is **voldemort** everywhere. `npm run check:banned` also scans untracked files (delete stray `.vitest/` reporter output).
- Write files with LF line endings (`npm run check:docs`).
- fast-check 5: `await fc.assert(...)` inside an `async` test; `void` hides failures.
- Vitest fails every suite with "reading 'config'" when it is started from a folder spelled with a small drive letter (`c:\...`, as some editors do): Windows then loads it twice. Start it from `C:\...`. CI was never affected.
- Run `npm run lint && npm run typecheck && npm run test && npm run build && npm run check:banned && npm run check:docs && npm run format:check && npm run check:contrast` before a PR.
- Decisions: the next free decision id follows the last row of the decision log; ADRs live in `docs/02-architecture/architecture-decisions/` and the next one follows the last file there. No new runtime dependency outside the stack doc without asking.
- Playwright's WebKit on Windows draws no 3D CSS (`preserve-3d` is flattened), so it cannot show whether Safari would. The dice are drawn with flat shapes for that reason (D-067).
- Lint boundaries: `ui` imports `stores`, `session` and engine/protocol types only, never transport or persistence; `session` takes everything impure through `SessionDeps`.
