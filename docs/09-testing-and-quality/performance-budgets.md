# Performance Budgets

> **Maturity:** Planning baseline v0.1 · **Area:** Quality · **Phases:** 1, 4, 6 · **Last reviewed:** 2027-01-02

## Purpose

Concrete limits so performance is checked, not assumed. All numbers are **starting values**; calibrate on the reference devices in Phase 1 and 4 and then enforce in CI.

## Reference devices (D-037)

Decided: the owner's **Samsung Galaxy S22** and **iPhone 13**. The S22 is a 2022 flagship and the iPhone 13 is a 2021 model, so budgets calibrated on them can be optimistic for low-end phones; re-check on a cheaper Android before G4. The original proposal was: a **mid-range Android** (about 2021, 4 to 6 GB RAM, Chromium WebView up to date) and an **older iPhone** that still meets the minimum iOS (about iPhone XR / SE 2 class). The budgets must hold on these.

## Measured

After the first design pass: JS 77 KB gzip against a 250 KB budget, CSS 4.6 KB against 30 KB, fonts 102 KB against 150 KB at the time; since D-060 about 64 KB (Bagel Fat One 24 KB, Nunito 39 KB), precache 376 KiB (17 entries) against 3 MB. Cold-start and device timings are measured in P1-M5. Bundle-size checks in CI are not yet enforced.

With the 3D board and the landscape game screen (2026-12-22, `build:web`): first-load JS 163 KB gzip, CSS 7.2 KB, 3D board chunk 178 KB gzip (loaded when a game starts), 13 models 159 KB, precache 2,454 KiB (32 entries). All within budget; nothing measured on a phone.

With the playtest round of 2026-12-23 (D-090 to D-095, `build:web`): precache 3,037 KiB of 3,072. Before it was 3,033: the pictures of the flat board (122 KB) came in, but the two 512 px icons (155 KB) are no longer stored: only the phone's installer uses them, and it is online then. The budget did not have to be raised.

With replays (D-096 to D-098, `build:web`): first-load JS 243 KB gzip of 250 (248 before), CSS 21 KB, precache 3,057 KiB of 3,072. The replay screens and the map editor are fetched when they are opened first (`src/ui/screens/on-demand.tsx`); they are stored for offline use like the rest. The 192 px icon and Apple's are no longer precached, for the same reason as the 512 px ones. Dragging the bar through a game of 2,904 moves on a desktop computer: half of the frames within 33 ms with the 3D board drawn without a graphics card, 17 ms with the flat one.

With the second round (D-099 to D-103, 2026-12-24, `build:web`): first-load JS 246 KB gzip of 250, CSS 25 KB of 30, precache 3,604 KiB of 10,240. New in it are the development cards (8 pictures, about 300 KiB), the islands of the home screen (4 pictures, 165 KiB) and the rulebook (about 61 KiB, fetched when it is opened first). What loads first is now the tighter limit.

With badges (D-111, 2026-12-27, `build:web`): first-load JS 246 KB gzip of 250, CSS 26 KB of 30, precache 3,853 KiB of 10,240, sounds 99.9 KB of 100 (full: a new sound needs a shorter one elsewhere). The pictures and texts of the badges are a chunk of 36 KB with 4 KB of CSS, fetched when there is a badge to show. To make room, the rulebook, the maps, the versions, the statistics, the event log and the summary are now fetched when they are opened first.

With the fourth round (D-112 to D-116, 2026-12-27, `build:web`): first-load JS 247.7 KB gzip of 250, CSS 26 KB of 30, precache 3,881 KiB of 10,240. The About page and the pages after a game are fetched when they are opened. The next feature that touches the first load has to make room first.

With emotes (D-117, 2026-12-27, `build:web`): first-load JS 248.0 KB gzip of 250, CSS 26 KB of 30, precache 3,983 KiB of 10,240, sounds 159 KB of 160 (full). The drawings, the panel and their texts are a chunk of 6 KB with 4 KB of CSS, fetched when a game with other people begins.

With the hidden game (D-123, 2026-12-28, `build:web`): first-load JS 246.7 KB gzip of 250 (246.3 before), CSS 26 KB of 30, precache 4,055 KiB of 10,240, no new sounds. Only the dice of the home screen load first; the game is a chunk of 11 KB with 1 KB of CSS, fetched with the first roll. In Chromium with a graphics card and a processor slowed down four times it drew 60 pictures a second. In WebKit on a computer without one it drew about 20; nothing is measured on a phone.

With Seas (step 7.2, 2027-01-02, `build:web`): **first-load JS 231 KB gzip of 250**, CSS 28 KB of 30, 3D board 200 KB of 200 (full), precache 4,296 KiB of 10,240. Before the change it was 281 KB with Seas, and the live 0.13.0 already had 264: over budget, which nobody had noticed because nothing checks it. The game screen (`src/ui/screens/game-page.tsx`, about 50 KB) is now fetched apart: when the Play window, the lobby or the join screen opens, or when there is a game to go on with. So it is there before the board is needed, and it is stored for offline use like the rest.

**Size limits raised on 2027-01-02 (D-134):** the owner does not mind an app that is some 5 MB bigger. The limits "of 250", "of 200" and so on above are the old ones. Size should no longer shape a feature; the new limits only catch a mistake, such as a library pulled in twice. Screens that are opened rarely are still best fetched on demand, because what loads first decides how fast the very first visit is.

## Budgets

### Size and load

| Metric | Budget | Notes |
|---|---|---|
| JS (gzip), initial route | ≤ 500 KB (250 until D-134) | React, state, engine, UI; split the QR decoder and rarely used screens |
| 3D board chunk (gzip, lazy) | ≤ 400 KB (200 until D-134) | three.js and our renderer; loaded when a game starts, precached |
| 3D models | ≤ 1 MB total | Separate files, precached |
| QR decoder WASM | ≤ 450 KB (lazy, cached) | Loaded when pairing starts; precached |
| CSS (gzip) | ≤ 60 KB | |
| Fonts | ≤ 150 KB total (subsetted, woff2) | |
| Total precache | ≤ 15 MB (15,360 KiB) | Was 3 MB until D-102 and 10 MB until D-134. Includes icons, sounds (≤ 1 MB), flat board pictures (≤ 1 MB), help images; not the 512 px icons |
| APK size | ≤ 20 MB | |
| Cold start to interactive (installed, mid-range Android) | ≤ 2.5 s | |
| Cold start (older iPhone) | ≤ 3.5 s | |
| Warm start | ≤ 1 s | |

### Runtime

| Metric | Budget |
|---|---|
| Frame time during board pan/zoom | ≤ 16 ms (60 fps) on mid-range; no frame over 50 ms |
| Tap to visual response | ≤ 100 ms |
| Board first render | ≤ 100 ms |
| Memory (JS heap + DOM) in a long game | ≤ 150 MB; no growth over 50 MB across a 60-minute soak |
| Idle CPU on a client waiting | near zero (heartbeats and timers only) |
| Battery (host, screen on, 3 clients) | measured and documented; target ≤ 15% per hour when plugged out |

### Engine

| Operation | Budget (laptop) | Budget (mid-range phone) |
|---|---|---|
| `applyAction` p99 | ≤ 1 ms | ≤ 5 ms |
| `projectFor` | ≤ 1 ms | ≤ 5 ms |
| Board generation | ≤ 5 ms | ≤ 25 ms |
| Longest-road recomputation (all seats) | ≤ 2 ms | ≤ 10 ms |
| 10,000 random-bot games | ≤ 10 min on 2 cores | n/a |

### Networking

| Metric | Budget |
|---|---|
| Pairing, end to end per player (two scans) | ≤ 30 s typical, ≤ 60 s worst case |
| Message round trip (host↔client, LAN) p95 | ≤ 150 ms; typical ≤ 40 ms |
| `STATE_UPDATE` size | typical ≤ 4 KB; max ≤ 12 KiB (limit 16 KiB) |
| `STATE` snapshot size | typical ≤ 10 KB; max ≤ 16 KiB |
| Messages per client | ≤ 10/s normal; hard limit 30/s |
| Heartbeat overhead | ≤ 1 KB/min |
| Detection of lost peer | ≤ 15 s |

## Enforcement

- **CI:** bundle-size check (size-limit or a custom script) fails the build over budget; precache size reported; Lighthouse CI for load metrics on a throttled profile (a rough proxy for mid-range phones).
- **Benchmarks:** engine benchmarks run in CI nightly and log results; a regression over 30% creates an issue.
- **Devices:** manual measurements at P4-M9 and P6-M3 recorded in a report.
- **Message sizes:** simulated games assert max sizes ([game-state-synchronisation](../04-networking/game-state-synchronisation.md)).

## When over budget

1. Measure first (profile). 2. Fix the biggest contributor. 3. If a budget is wrong, change it in this document with a reason in the decision log. No silent budget creep.

## Related Documents

[testing-strategy](testing-strategy.md) · [board-rendering](../05-interface-and-design/board-rendering.md) · [technology-stack](../02-architecture/technology-stack.md)
