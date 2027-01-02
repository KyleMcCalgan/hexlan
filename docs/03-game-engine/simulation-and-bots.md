# Simulation and Bots

> **Maturity:** Planning baseline v0.1 · **Area:** Engine · **Phases:** 3, 4 · **Last reviewed:** 2026-12-20

## Purpose

Computer players do two jobs: they **test the engine** and help to judge the rules for two, and since D-104 two of them are **opponents for people**. This document covers the interface and the simulation. How the opponents think, and the steps to build them, are in [playing-against-the-computer](../06-application-features/playing-against-the-computer.md).

## Interface (ADR-012)

`src/bot` exports `createBot(level, seat, random)`, which returns a `BotPlayer`:

- `notice(events, view)` shows it everything its seat may see of what happened.
- `decide(view)` returns one action, or null when the game is not waiting for this seat.

The types are in the [plan](../06-application-features/playing-against-the-computer.md#the-interface-of-an-opponent). The rules that keep it honest:

- It sees only its own projection, **without the game's seed**. `getLegalActions` takes the full state, so it uses `hintsFromView` instead.
- Its random numbers come from a separate generator, so adding an opponent never changes the dice of a given seed.

## Players

| Player | Behaviour | Use |
|---|---|---|
| **Random** (`src/engine/testing/bot.ts`) | Mostly plausible moves, some illegal ones. Works on the full state | Fuzzing, invariant checks |
| **Simple** (tests and simulation only) | Builds the best thing it can pay | Measuring stick for the two opponents |
| **Relaxed**, **Sharp** (`src/bot`) | See the plan | Opponents for people; `sharp` on both sides for the balance of games for two (Q-05) |

## Simulation (`tools/sim`)

`npm run sim` plays games for two without a screen, on several processor cores, through Vitest with a configuration of its own (`npm test` does not start it). Options are environment variables:

| Variable | Meaning | Default |
|---|---|---|
| `SIM_GAMES` | Number of games. Every seed is played twice with the sides swapped, so luck and going first cancel out | see `tools/sim/options.ts` |
| `SIM_A`, `SIM_B` | `simple`, `relaxed` or `sharp` | |
| `SIM_SEED` | First seed. Tune on some seeds and judge on others | 1 |
| `SIM_RULES` | Names from `tools/sim/rules.ts` with commas between them, `all`, or `daily` for the shapes and rules of the daily island | `standard` |
| `SIM_TURNS` | Turn limit | 400 |
| `SIM_CHECK` | 1: check the engine's invariants after every action | |
| `SIM_WORKERS`, `SIM_OUT` | Processes; output folder (`.sim/`, ignored by git) | half the cores |

The loop is the one the session runs, without its waiting: each player gets its own view and events, and a missing or refused move is counted and replaced by the safe move, for that seat only. The report has wins, wins of the first seat, turns, points by source, awards changing hands, stuck games, games at the turn limit, forced, missing, failed and refused moves, and the time per decision. Apart from the times, the same options give the same report whatever the number of processes.

Every game that went wrong, got stuck or reached the limit is saved with seed, rules and moves; `tools/sim/replay.ts` plays such a file up to any move. The run fails when an invariant broke or a move was forced or refused. Reaching the turn limit is not a failure.

**Baseline (2026-12-25, `simple` on both sides, desktop):** 10,000 standard games with no broken invariant and no refused or forced move; the first seat wins 52.7% (±1.0); median 92 turns, 95% within 132; no stuck game. With 20 points to win, and with the fewest pieces and cards, about half and three quarters of its games reach the turn limit: this player does not go for the last points.

**The sharp opponent (2026-12-25, judged on seed 900001, not used for tuning):** it wins 71.2% (±2.0) of 2,000 standard games against `simple`; the target of the plan is 85%. Against itself: 1,000 games, first seat 51.8% (±3.2), median 83 turns, none stuck. In the other rule sets (200 games each) it wins 66% to 80%, except with 20 points to win (44.5% against 4%) and with the fewest pieces (51.5% against 8.5%), where about 40% of the games reach the turn limit and, at 20 points, 23 got stuck. One process: 99% of decisions within 3.7 ms.

**The relaxed opponent (2026-12-25, seed 900001, 2,000 games each):** `sharp` wins 79.0% (±1.8) against it, and it wins 33.9% (±2.1) against `simple`. Most of the difference to `sharp` comes from not trading to finish a build: 2.9 against 6.4 points from cities a game. Against itself no game got stuck. With 20 points to win, about 30% of the games against `sharp` get stuck.

What was tried to get `sharp` higher, so that nobody repeats it (on tuning seeds; results over 2,400 games unless stated):

| Tried | Result |
|---|---|
| Random search over the weights (smaller runs) | Levels off at 70% to 73% |
| Weights fitted to who won 4,800 games, half against itself and half against `simple` | Names the winner better, but plays worse: 47% |
| The same fit, mixed 10% and 25% into the present weights, whole or in parts | 48% to 72%, none better than the present weights |
| All weights changed at random in each of 16,000 games, wins compared with the changes | No weight has a slope worth following; the step along them gives 71.1% |
| The simple player's choice in one phase | Opening 66.6%, main phase 55.4%, robber 70.6%, discarding 72.1%: only the opening and the main phase matter |

So the weights are as good as this design allows. `SIM_A=variant SIM_W='{"harm":0.8}'` plays `sharp` with other weights.

## Seas

With `config.seas` every level is the same player, `src/bot/seas` ([seas-rules](seas-rules.md)); `createBot` decides that at the first view it gets. It is meant for trying the rules alone, not as a strong opponent: one step ahead, one goal at a time (the nearest good corner, by the shortest way over roads and ships), plain weights. It remembers only the places its ships have left.

Measured on 2027-01-02, bot against bot in `shores`:

| Players | Games | Turns, median and worst | Time for a decision, mean |
|---|---|---|---|
| 2, with neutral colours | 60 | 38, 67 | 1 to 2 ms |
| 3 | 10 | 86, 133 | 1 to 2 ms |
| 4 | 10 | 85, 103 | 1 to 2 ms |

The slowest single decision was between 30 and 140 ms (more when other work ran on the computer). Against the random player of the engine's tests it won all of 30 games. It adds 4.2 KB gzipped to the opponent's chunk. Tests: `tests/bot/seas-*.test.ts` and `tests/session/computer-seas.test.ts`.

Known weaknesses: it does not watch what the other player is after, does not race for a corner or an island, does nothing against a seven but trade, rarely moves a ship or the pirate, and does not go for the longest route unless it has nothing else to do or it wins with it.

## Use in the project

| Use | Phase |
|---|---|
| Invariant fuzzing during engine development (random bot, 10,000 games on every PR in a reduced form, 100,000 nightly) | 3 |
| Config grid validation | 3 |
| 2-player rule selection ([two-player-rules](two-player-rules.md)) | 3, 6 |
| `LocalSession` bots for UI testing and the tutorial | 4 |
| Network soak test: bots on remote seats exercising the wire protocol | 5 |

## Gate criteria

Gate G3: 10,000 random-bot games for each of 2, 3, 4 players complete (or reach the turn cap with a logged reason) with **zero invariant violations**; every failure replays from its log.

## Constraints

- Random bots can make games very long (rarely ending); the turn cap and cap-rate statistic handle this; do not treat the cap as an error.
- Heuristic bots are weak players; use them for relative comparisons only.

## Related Documents

[engine-overview](engine-overview.md) · [game-engine-testing](../09-testing-and-quality/game-engine-testing.md) · [session-abstraction](../02-architecture/session-abstraction.md)
