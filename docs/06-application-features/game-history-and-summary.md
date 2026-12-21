# Game History and Summary

> **Maturity:** Planning baseline v0.1 · **Area:** Features · **Phases:** 4, 6 · **Last reviewed:** 2026-12-20

## Purpose

The in-game activity log, dice history and end-of-game summary (REQ-UI-07, REQ-ENG-11).

## Activity log

- A scrolling list built from **events** received by this seat (already redacted per recipient), newest first, with the last entry mirrored in a one-line ticker on the game screen.
- Entries are plain sentences from the i18n catalogue with player colour/shape markers: "Sam rolled 8", "Ana built a Settlement", "Raj took a card from Sam", "Ana bought a development card".
- Private details appear only for participants (the card Ana stole is shown to Ana and Sam only).
- Filters: All, Mine, Trades, Robber. Tap an entry to highlight the affected location on the board.
- Length: the view keeps the last 200 entries in memory; the host keeps the full action log in the save for replay and the summary.

## Dice history

A compact histogram of rolls 2 to 12 against the expected distribution, plus the last 10 rolls. Available during the game (scoreboard sheet) and in the summary. It is computed from `DICE_ROLLED` events, so late joiners see the history from the snapshot's included roll counts.

## End-of-game summary

Shown to everyone when the engine emits `GAME_WON`:

| Section | Content |
|---|---|
| Winner banner | Name, colour/shape, final VP, short flourish (respects reduced motion) |
| Scores | Table of seats with VP breakdown: settlements, cities, Longest Road, Largest Army, hidden VP cards **revealed** |
| Timeline | Turn-by-turn VP chart per seat (line chart), key moments (awards changing hands) |
| Stats | Game length (turns, wall-clock time from the host), resources produced per seat, trades made, robber hits, biggest hand, dice histogram |
| Seed | Board seed with a "copy" button and "Play this board again" (host) |
| Actions | **Play again** (host returns to lobby with the same players), **Save record**, **Back to menu** |

Statistics are derived from the **action log and events**, not from live counters, which keeps the engine small (a stats module in `src/engine/replay` computes them).

## Saved game record

The host can save a **finished game record**: seed, config, seats, action log, final summary. It is replayable (see [saved-games](saved-games.md)) and small (a few KB). Records are local only; there is no sharing service. A record can be exported as a file.

## Replay (COULD, post-v1.0)

Because the engine is deterministic and the log is complete, a replay viewer is straightforward later: step through actions, show each seat's view or the full state. v1.0 includes only the engine support (`replay`) and the summary.

## Edge cases

| Case | Behaviour |
|---|---|
| A client joined mid-game after rejoin | Receives log from the snapshot (last 50 entries) |
| Host leaves right at game end | Clients keep the summary they have (it is in memory); no further updates |
| Win by hidden VP | Reveal animation, then the summary |
| Game aborted | No winner; summary offered as "Game ended early" with stats so far |

## Related Documents

[scoring-and-victory](../03-game-engine/scoring-and-victory.md) · [actions-and-events](../03-game-engine/actions-and-events.md) · [saved-games](saved-games.md)
