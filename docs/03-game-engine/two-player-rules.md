# Two-Player Rules

> **Maturity:** Planning baseline v0.1 · **Area:** Engine · **Phases:** 3, 6 · **Last reviewed:** 2026-12-20

## Purpose

Handoff 6.14 requires 2-player support. The standard game is designed for 3 or 4 players; with 2, trading is weak and the robber and awards are swingy. This document sets out candidate adaptations and **how to choose among them with evidence** rather than guesses.

## Status

The **default rules** for two are DECIDED by the owner (D-080): most games will be played by two people.

| Rule | Two players | Standard |
|---|---|---|
| Points to win | 15 | 10 |
| Discard limit on a 7 | 9 (10 cards or more lose half) | 7 |
| Friendly robber | on (D-120); can be switched off | off |
| Turn timer | 7 s to roll, 30 s for the turn, 15 s back per piece built, never above 30 | 7 s and 60 s |
| Bank | 4:1 | 4:1 |
| Trading between players | on; can be switched off | on |

Fifteen points need more than buildings: 5 settlements and 4 cities give 13. The rest has to come from Longest Road, Largest Army or victory point cards. Whether this makes games too long is for the playtest.

Some games for two can end up in a position nobody can win (Q-34, measured in [playing-against-the-computer](../06-application-features/playing-against-the-computer.md#stuck-games)).

Whether games for two are balanced is still OPEN (Q-05). The engine ships with `playerCount: 2` flagged **experimental** until the criteria below are met. v1.0 is acceptable with 2-player marked experimental in the UI.

## Candidate adaptations (config-driven)

| Option | Idea | Effect |
|---|---|---|
| **A. Bank-only trading** | `tradeMode: 'bankOnly'` and a universal 3:1 bank rate for everyone (harbours still improve) | Removes the "A never trades with B because it helps the opponent" stalemate. |
| **B. Neutral players** | Two inert colours place pieces at setup (random-legal) and block vertices and edges, producing blocked spots and Longest Road breakers; they never act or score | Gives the board 4-player density and contested spots. |
| **C. Reduced target** | `victoryTarget` 8 or 9 | Shortens the game. |
| **D. Adjusted discard and robber** | `discardLimit` 9 and friendly robber on | Reduces robber swings. |
| **E. Tradeable-with-bank dev card bonus** | none | rejected: complicates rules without need |

Earlier recommendation, replaced by the owner's choice above: start from **A + C**; add **B** if simulation shows a first-player advantage or excessive stalling; **D** if games with a robber swing drag.

## Selection method

Run [simulation-and-bots](simulation-and-bots.md) with 10,000 games per candidate and per board option, using the heuristic bot for both seats, and compare:

| Metric | Target |
|---|---|
| First-player win rate | 50% ± 3% (after random seat order is applied; the *first-seat* advantage before shuffling should be measured and, if above 53%, mitigated, for example by giving the second seat the choice of colour or a bonus placement) |
| Median game length | 60 to 100 turns per seat (comparable to 4-player) |
| Games that hit a turn cap of 400 | < 1% |
| Longest Road / Largest Army changes per game | ≥ 1 on average (the awards matter) |
| Share of games decided by points ≥ target−1 at the end | informational |

Bots are not humans; a **playtest** with real players (P6-M4) must confirm that the chosen rules feel fair before the "experimental" flag is removed.

## Implementation notes

- `GameConfig.twoPlayer = { neutralSeats: boolean; bankRate: 3 | 4; }`. Neutral seats appear in `seatOrder` flagged `neutral: true`, never take turns, and are excluded from trades and from the "Largest Army" and "Longest Road" ranking, but their roads **do** block (they are real pieces). Setup places their pieces with the game PRNG after the real seats finish setup.
- Neutral seats are public, have no hand, and are never robbed.
- All of this is behind config; none of it affects the 3 and 4 player paths.

## Testing and Validation

Rule tests for each option; simulation reports saved in `docs/09-testing-and-quality/reports/` (generated, not hand-written); playtest notes recorded in the decision log.

## Related Documents

[configurable-rules](configurable-rules.md) · [trading-rules](trading-rules.md) · [rules-reference](rules-reference.md)

## Open Questions

Q-05 which adaptation set to ship; Q-14 whether to add a board-fairness hard rule.
