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

## Simulation harness (`tools/sim`)

Node CLI, no browser:

```text
npm run sim -- --games 10000 --players 4 --bots random,greedy --seed-base 1 --config preset:standard --turn-cap 400 --out reports/sim-standard-4p.json
```

Per game: play to `GAME_OVER` or turn cap, check invariants I-1 to I-12 after every action (a mode with `--check-every 1`), log failures with `(seed, config, action log)` for exact replay. Outputs a JSON report: winners by seat position, game length distribution, VP distribution, award changes, shortages, time per game.

Runs are deterministic: the same `--seed-base` gives the same report. Games run in worker threads or a simple loop; 10,000 random-bot games should take minutes on a laptop (budget in [performance-budgets](../09-testing-and-quality/performance-budgets.md)).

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
