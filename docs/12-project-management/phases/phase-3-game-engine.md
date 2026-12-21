# Phase 3: Game Engine

> **Maturity:** Planning baseline v0.1 · **Area:** Project management · **Phases:** 3 · **Last reviewed:** 2026-12-20

## Purpose

Build the pure, deterministic, fully tested rules engine, with simulation and bots to find defects at scale.

## Objective

Reach Gate G3: a complete, spec-traceable engine with secrecy-safe projections that survives 10,000 simulated games per player count with no invariant violation. May run in parallel with Phase 2 (the engine has no network or UI dependency).

## Prerequisites

G1 passed. Q-12 rule confirmations should be answered by the start of P3-M3 (working defaults apply otherwise). Engine boundaries: [engine-overview](../../03-game-engine/engine-overview.md), [ADR-007](../../02-architecture/architecture-decisions/adr-007-deterministic-engine-and-projections.md).

## Milestones

### P3-M1 Topology, ids and configuration
**Objective:** Board topology and static configuration that every later rule depends on.
**Tasks**
- P3-M1-T1 Implement hex, vertex and edge ids and adjacency per [board-representation](../../03-game-engine/board-representation.md); property tests for counts (19, 54, 72, 30 coastal edges).
- P3-M1-T2 Define `RulesConfig` and presets ([configurable-rules](../../03-game-engine/configurable-rules.md)); Zod schemas.
- P3-M1-T3 Resource, building, piece-limit and deck constants ([resource-system](../../03-game-engine/resource-system.md)).
**Deliverables:** `src/engine/board`, `src/engine/config`.
**Acceptance criteria:** Topology invariants verified exhaustively; no magic numbers outside config.
**Risks:** R-07.

### P3-M2 State, PRNG and board generation
**Objective:** Create a valid initial game from a seed, and project it per seat.
**Tasks**
- P3-M2-T1 `GameState` types, invariants I-1..I-12 checker ([game-state](../../03-game-engine/game-state.md)).
- P3-M2-T2 Serialisable sfc32 PRNG with state inside `GameState`; unbiased shuffle and dice.
- P3-M2-T3 Board generation with token placement, fairness constraints and harbour layout ([board-generation](../../03-game-engine/board-generation.md)); test acceptance rates against the measured 13.66% and bounded retries.
- P3-M2-T4 `projectFor` skeleton with allow-list view schema.
**Deliverables:** `createGame`, `projectFor` v0, tests.
**Acceptance criteria:** Same seed → identical game on all runtimes (Node, Chromium, WebKit); 1,000 generated boards satisfy all constraints.
**Risks:** R-07, R-19.

### P3-M3 Setup, dice and production
**Objective:** The first rounds of play.
**Tasks**
- P3-M3-T1 Setup phase with snake order and second-settlement resources ([setup-phase](../../03-game-engine/setup-phase.md)).
- P3-M3-T2 Turn state machine, dice roll, production with bank shortage rule ([dice-and-turns](../../03-game-engine/dice-and-turns.md)).
- P3-M3-T3 `getLegalActions` for these phases; `applyAction` result/event types ([actions-and-events](../../03-game-engine/actions-and-events.md)).
**Deliverables:** Playable up to the main phase in tests.
**Acceptance criteria:** Scripted games reach MAIN; distribution tests (dice) pass; every rejected action has a typed error.
**Risks:** R-07.

### P3-M4 Building and longest road
**Objective:** Building rules and the longest-road computation.
**Tasks**
- P3-M4-T1 Build road, settlement, city with cost, distance, connectivity and limits ([building-rules](../../03-game-engine/building-rules.md)).
- P3-M4-T2 Longest-road algorithm (DFS with interruption by opponent buildings), tie rules, recalculation on build and on break ([scoring-and-victory](../../03-game-engine/scoring-and-victory.md)).
- P3-M4-T3 Golden-file tests of tricky road graphs (loops, forks, cut roads).
**Deliverables:** Building and longest-road modules.
**Acceptance criteria:** Brute-force reference implementation agrees on 10,000 random road networks.
**Risks:** R-07.

### P3-M5 Robber
**Objective:** The seven, discards, robber movement and stealing.
**Tasks**
- P3-M5-T1 Discard phase with multiple players, half rounded down ([robber-rules](../../03-game-engine/robber-rules.md)).
- P3-M5-T2 Move robber, steal selection, no-victim cases, robber from dev card.
- P3-M5-T3 Event redaction for steals (only thief and victim see the card).
**Deliverables:** Robber module; secrecy tests.
**Acceptance criteria:** All phase transitions covered; secrecy tests prove a third seat cannot learn the stolen card.
**Risks:** R-19.

### P3-M6 Trading
**Objective:** Bank, harbour and player trading.
**Tasks**
- P3-M6-T1 Bank/harbour ratios 4:1, 3:1, 2:1 ([trading-rules](../../03-game-engine/trading-rules.md)).
- P3-M6-T2 Player trade offers, accept/reject/withdraw/counter (per Q-13 working default), expiry at end of turn.
- P3-M6-T3 Invariant tests: no negative hands, conservation of total cards.
**Deliverables:** Trading module.
**Acceptance criteria:** Property tests with random trade sequences preserve conservation; stale offers cannot be accepted.
**Risks:** R-07.

### P3-M7 Development cards, army, victory, redaction, replay and size
**Objective:** Finish the rules and the guarantees around them.
**Tasks**
- P3-M7-T1 Deck, buy, play restrictions, knights, road building, year of plenty, monopoly, victory cards ([development-cards](../../03-game-engine/development-cards.md)).
- P3-M7-T2 Largest army, victory detection and end of game.
- P3-M7-T3 Full `projectFor`/`projectEventFor` redaction with the allow-list; exhaustive secrecy tests.
- P3-M7-T4 `replay` and `hashState`/`hashView`; replay equals live.
- P3-M7-T5 Size measurement of state, view and save; confirm the 16 KiB message budget.
**Deliverables:** Complete rules; replay tool.
**Acceptance criteria:** Rules traceability report shows every rule section has tests; max serialised view < 16 KiB.
**Risks:** R-07, R-19, R-20.

### P3-M8 Simulation, bots and gate review
**Objective:** Find rule bugs at scale; provide bots for later UI testing.
**Tasks**
- P3-M8-T1 Simulation harness ([simulation-and-bots](../../03-game-engine/simulation-and-bots.md)): random bot and heuristic bot, seed logging, failure shrinking.
- P3-M8-T2 10,000 games each for 3 and 4 players with invariant checks every action; fix defects.
- P3-M8-T3 Two-player option experiments (Options A–E) and balance statistics for Q-05 ([two-player-rules](../../03-game-engine/two-player-rules.md)).
- P3-M8-T4 G3 report.
**Deliverables:** Simulation CLI; statistics; `gates/g3-report.md`.
**Acceptance criteria:** G3 checklist complete.
**Risks:** R-07, R-17.

## Gate G3

[Criteria](../../09-testing-and-quality/acceptance-criteria.md#g3-engine-phase-3).

## Related Documents

[game-engine-testing](../../09-testing-and-quality/game-engine-testing.md) · [engine-overview](../../03-game-engine/engine-overview.md) · [phase-plan](../phase-plan.md)
