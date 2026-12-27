# Open Questions

> **Maturity:** Planning baseline v0.1 · **Area:** Project management · **Phases:** all · **Last reviewed:** 2026-12-20

## Purpose

Every unresolved question in one place, with a **working default** so work is never blocked, the owner who must answer, and the latest point at which an answer is needed. Answers move to the [decision-log](decision-log.md) and are removed here (kept in the Closed table).

## How to use

- Agents proceed on the working default and mark any dependent work **PROVISIONAL** in the PR.
- The owner answers in chat or by editing the Status column; an agent then records the decision (D-nnn), updates affected docs and closes the question.
- "Needed by" is a milestone id; passing it without an answer means the default becomes the decision unless the owner objects.

## Blocking questions (needed before or early in the project)

| ID | Question | Why it matters | Working default | Needed by | Owner | Status |
|---|---|---|---|---|---|---|
| Q-03 | **Minimum supported OS versions**, for clients and for hosting. | Wake lock, WebRTC behaviour, QR scanning, install | Owner decided (D-035): the floor is the OS version on the S22, iPad and iPhone 13. Versions unknown, so use Android API 24 / iOS 17 (clients) / iOS 18.4+ (hosting) as stand-ins and mark work PROVISIONAL | P1-M5 (record versions), P2-M6 (confirm from evidence) | Owner + evidence | OPEN (numbers PROVISIONAL) |
| Q-12 | **Confirm the rules marked [CONFIRM]** in [rules-reference](../03-game-engine/rules-reference.md) (e.g. exact Longest Road tie-breaks, dev card timing edge cases, bank shortage details, discard rounding). | Engine correctness and tests | The proposed values in the rules reference | P3-M3 | Owner | OPEN |
| Q-32 | **Engine or docs, where they differ?** Found while writing the rulebook (D-099): discards apply at once and in any order (rules-reference 4.1 says in seat order); an offer is dropped when the accepting player has spent the cards (trading-rules says confirming fails); the Robber steals by itself from a single victim (robber-rules asks); Friendly Robber counts visible points only and is lifted when it would protect every tile (not written down) | Rules docs, rulebook | The engine is right and the rulebook describes it; the rules docs are corrected after the answer | Next playtest round | Owner | OPEN |
| Q-23 | **Final product name** and trademark clearance (raised after Q-01 kept the codename). | Branding, `appId`, Pages URL and PWA scope, store-like listings, R-09 | Stay on "Hexlan"; treat the repo name, `appId` and URL as disposable; no promotion of the URL beyond the owner's circle | P6-M1, or before the Pages URL is shared widely | Owner | OPEN |
| Q-24 | **Licence for our own code and art** (raised after Q-22 chose "none yet"). | Whether others may reuse the public code; contributions | No licence file, `UNLICENSED` in `package.json`; no promotion as open source | Before accepting outside contributions or announcing the repo | Owner | OPEN |
| Q-25 | **Is this a private game or a public project?** The owner described a private game for themself and their partner and was comfortable imitating a mockup closely, but the repository and the Pages site are public (D-031) and the project rules forbid reproducing the reference game's identity (AGENTS.md rule 5). | Decides whether close imitation is even on the table. It would need a private repo and a non-public site first, a change to D-031, and a legal check | Stay public with original identity (D-049) | Before any asset that resembles the reference game | Owner | OPEN |

## Product and rules questions

| ID | Question | Why it matters | Working default | Needed by | Owner | Status |
|---|---|---|---|---|---|---|
| Q-05 | **Two-player rules** which adaptation set (Options A–E) to ship, and whether to ship as experimental. | REQ-ENG-10; game balance | Ship 2-player as **experimental**; choose option by simulation (first-player win rate 50% ±3%). The **defaults are chosen by the owner** (D-080): 15 points, discard limit 9, 30 s per turn, bank 4:1, trading between players on. Buildings alone give at most 13 points, so 15 needs an award or point cards; watch the length of games in the playtest. Balance and the experimental label stay open, see [two-player-rules](../03-game-engine/two-player-rules.md#status) | P3-M8, final at P6-M4 | Owner | OPEN |
| Q-34 | **Games nobody can win:** with 15 points for two, both players can run out of roads, places and cards. Should the game notice and end, and who wins then? | Found in 1 of 600 simulated games with a very simple player; people can reach it too. Ending such a game would be a new rule | No new rule: the player leaves the game. The simulation counts how often it happens. The owner would like a special achievement for it ([PF-12](playtest-feedback.md#pf-12-achievements)) | BOT-M8 | Owner | OPEN |
| Q-13 | Allow **trades between non-active seats**? Allow **counter-offers**? | Trading UX/engine | No trades between non-active players; counter-offers allowed as a new offer | P3-M6 | Owner | OPEN |
| Q-26 | Can the **text form of the pairing code be short** (the owner asked for 4 digits)? | Pairing UX | No: the code is the connection (fingerprint 32 bytes, user name, password, address); 4 digits is 13 bits. It stays a long text, with Copy, Share and Paste buttons and a live check. A short code would need a rendezvous server, which breaks the offline design. Alternatives to discuss: a one-tap "send to the other phone" through the OS share sheet, or a second QR in the other direction replacing the paste step | S1-G | Owner | OPEN |
| Q-14 | Add a **hard board-fairness rule** (no adjacent 6/8, optionally no equal neighbours)? | Generation cost and feel | Adjacent 6/8 forbidden (accepted ≈13.7% of tries); equal neighbours allowed as a soft preference | P3-M2 | Owner | OPEN |
| Q-15 | **Seat order default** (host chooses, random, join order). | Lobby UI, fairness | Join order with a host-triggered shuffle option, shown before start | P5-M1 | Owner | OPEN |
| Q-19 | Offer **undo of the last setup placement** before the next player acts? | Mis-tap protection during setup | Tap-confirm on placement and no undo after confirm; revisit after playtest | P4-M4 | Owner | OPEN |
| Q-08 | Build the **interactive tutorial** for v1.0? | Scope | Static help pages + rules summary; interactive tutorial is COULD | P4-M8 | Owner | OPEN |

### Q-12: working defaults the engine uses (S1-M5)

The engine follows the proposed values in [rules-reference](../03-game-engine/rules-reference.md) until the owner confirms them. The ones that were a judgement call: bank shortage (one entitled seat takes what is left, two or more get nothing of that resource); Longest Road ties exactly as [scoring-and-victory](../03-game-engine/scoring-and-victory.md) rule 4; the win is also checked when a turn starts; Road Building with no legal spot still uses the card (nothing placed); Year of Plenty is refused when the bank lacks a requested card, except that with exactly one card left in the whole bank the seat takes it; Monopoly with nothing to take still counts as the turn's card; a trade whose cards changed is dropped (not an error); one robber victim is robbed automatically; fixed-hand mode skips the second-round setup cards.

## Design, platform and process questions

| ID | Question | Why it matters | Working default | Needed by | Owner | Status |
|---|---|---|---|---|---|---|
| Q-16 | Show a short **pairing code** on both screens to confirm the right device? | Pairing safety and UX | Yes, 4 digits (was 2 until the first phone test) derived from the pairing id and the fingerprint | P2-M4 | Owner | OPEN |
| Q-18 | **Second language** after English (which)? | i18n effort and QA | English only for v1.0; i18n structure ready | After G6 | Owner | OPEN |
| Q-21 | **Automatic update check** for the APK (GitHub Releases) in-app, or manual only? | Network contact, privacy, effort | Manual: the About page links to the release page; optional check is COULD | P6-M2 | Owner | OPEN |
| Q-37 | **One player on several devices:** copy with a one-time code, a backup online, or a login? | The owner would like the same data on many devices | Copy with a one-time code, no login, nothing stored online ([playing-online](../06-application-features/playing-online.md#players-and-their-devices)) | Not now | Owner | DEFERRED (owner, 2026-12-27) |

## Closed questions

| ID | Question | Resolution | Decision |
|---|---|---|---|
| Q-01 | Product name | Keep "Hexlan" as the codename for now. Final name moved to Q-23. | [D-032](decision-log.md) |
| Q-02 | Test devices | Galaxy S22, iPad 10th generation, borrowed iPhone 13. OS versions unknown (tracked in Q-03). Gap against [poc-plan](../04-networking/poc-plan.md) (two Android phones, two iPhones): raise before Phase 2 starts. | [D-034](decision-log.md) |
| Q-04 | Android verification route | Free limited-distribution account. Eligibility unconfirmed; nothing registered. | [D-036](decision-log.md) |
| Q-11 | Repository visibility | Public. The reference game is called "voldemort" in all repo content. | [D-031](decision-log.md) |
| Q-17 | Reference devices | Galaxy S22 and iPhone 13. | [D-037](decision-log.md) |
| Q-22 | Licence for our own code and art | None chosen yet. Choice moved to Q-24. | [D-033](decision-log.md) |
| Q-09 | Visual direction | Approved as the starting point; details stay adjustable. | [D-044](decision-log.md) |
| Q-10 | Dark theme in v1.0 | Light only for now; tokens allow a later dark theme. | [D-045](decision-log.md) |
| Q-20 | Generative tools for art or audio | Allowed with review: terms recorded per asset, owner approval each time. | [D-046](decision-log.md) |
| Q-07 | Sound in v1.0 | Fourteen short original effects, on by default, with a switch; no music. | [D-077](decision-log.md) |
| Q-27 | Own colours: one for a player or separate ones | One colour for everything a player builds. | [D-088](decision-log.md) |
| Q-28 | Own colours that are hard to tell apart | Too similar to another player's is refused, judged by a formula; first come, first served. | [D-088](decision-log.md) |
| Q-29 | Length of the splash screen | About 1.5 seconds; a tap skips it. | [D-088](decision-log.md) |
| Q-30 | Hidden cards in replays | Everybody's cards and points are shown from the first move on. | [D-089](decision-log.md) |
| Q-31 | Replays: build the saving before the screen? | Yes, saving first, then the screens, both in one task. | [D-096](decision-log.md) |
| Q-33 | Names and looks of the two computer opponents | "Relaxed" and "Sharp", each with a colour of its own and a small sign for the computer. | [D-105](decision-log.md) |
| Q-35 | Do games against the computer count on the leaderboard? | Yes, under a heading of their own; the home screen shows only the score against people. | [D-105](decision-log.md) |
| Q-36 | How strong must the sharp opponent be for the first release? | 71% against the simple player is accepted for now, instead of 85%; stronger play is decided after the owner has played. | [D-107](decision-log.md) |

## Related Documents

[decision-log](decision-log.md) · [risk-register](risk-register.md) · [acceptance-criteria](../09-testing-and-quality/acceptance-criteria.md)
