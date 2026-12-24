# Simulation and Bots

> **Maturity:** Planning baseline v0.1 · **Area:** Engine · **Phases:** 3, 4 · **Last reviewed:** 2026-12-20

## Purpose

Bots exist **to test the engine and to choose the 2-player rules**, not (in v1.0) to be an opponent feature. They give automated end-to-end coverage that no hand-written unit test can match, and they enable hot-seat testing in Phase 4.

## Bot interface

```ts
interface Bot {
  name: string;
  choose(view: GameView, legal: LegalActions, rng: BotRng): Action;   // sees only its own view
}
```

Bots use the same `getLegalActions` and a **separate** PRNG (not the game's), so adding a bot never changes game outcomes for a given seed. Bots see only their projection (so they cannot cheat and they test the projection's sufficiency).

## Bot tiers

| Bot | Behaviour | Use |
|---|---|---|
| **Random** | Picks a uniformly random legal action; ends the turn with fixed probability | Fuzzing, invariant checking, crash finding |
| **Greedy** | Heuristic scoring: prefers city > settlement (best pips) > dev card > road toward good spots; trades with the bank when it enables a build; robber on the leader; discards least useful | Realistic game length, balance statistics, 2-player evaluation |
| **Scripted** | Replays a fixed action list | Regression scenarios and tutorials |

An opponent for people to play against is planned since D-104, with an interface and a simulation of its own: [playing-against-the-computer](../06-application-features/playing-against-the-computer.md). Where the two differ, that plan holds once its step BOT-M0 is done.

## Simulation harness (`tools/simulate`)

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
