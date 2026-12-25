# Game Engine Overview

> **Maturity:** Planning baseline v0.1 · **Area:** Engine · **Phases:** 3 · **Last reviewed:** 2026-12-20

## Purpose

Define what the engine is, its public API, and the rules every engine contributor must follow. The rule content itself is in [rules-reference](rules-reference.md).

## Scope

`src/engine/`: board model and generation, state, actions, rule validation, turn state machine, scoring, PRNG, projections, legal-action queries, replay. Not in scope: networking, persistence, UI, bots' strategy (see [simulation-and-bots](simulation-and-bots.md)).

## Requirements

REQ-ENG-01 to REQ-ENG-11, REQ-SEC-03. DECIDED: pure, UI-independent, deterministic board generation, structured validation errors, testable without a browser (handoff 3.1, 4.2).

## Public API (specification)

```ts
// All exported from src/engine/index.ts; nothing else is public.
createGame(config: GameConfig, seed: SeedString, players: SeatSetup[]): GameState
applyAction(state: GameState, action: Action, actor: SeatId): ApplyResult
getLegalActions(state: GameState, seat: SeatId): LegalActions     // for UI hints and bots
projectFor(state: GameState, seat: SeatId | 'public'): GameView
projectEventFor(event: GameEvent, seat: SeatId | 'public'): GameEvent | null
replay(config: GameConfig, seed: SeedString, players: SeatSetup[], log: LoggedAction[]): GameState
hashState(state: GameState): string       // stable, for tests and desync detection
hashView(view: GameView): string
RULES_VERSION: number

type ApplyResult =
  | { ok: true;  state: GameState; events: GameEvent[] }
  | { ok: false; error: RejectReason; detail?: Record<string, unknown> }
```

`state` is treated as immutable: `applyAction` never mutates its input (Immer produces a new structurally shared state). A rejected action returns no state, so callers cannot accidentally adopt a half-applied change.

## Design rules

1. **Purity.** Same `(state, action, actor)` gives the same result, always. No `Date`, `Math.random`, `crypto`, timers, I/O, globals. Enforced by lint and tsconfig ([application-structure](../02-architecture/application-structure.md)).
2. **One PRNG.** sfc32 with its 4 x 32-bit state in `state.rng`. Every random draw goes through `rng.next(state)`, which returns the value and the new state. Shuffles are Fisher-Yates using this generator. The algorithm and its test vectors are frozen and covered by `RULES_VERSION` ([ADR-007](../02-architecture/architecture-decisions/adr-007-deterministic-engine-and-projections.md)).
3. **Single rule path.** The validation done by `applyAction` is also what `getLegalActions` calls. No second set of rules in the UI.
4. **Structured errors.** Every rejection is a `RejectReason` code plus optional detail; no free-text errors. The UI maps codes to messages through the i18n layer.
5. **Atomic actions.** An action either fully applies or leaves state untouched.
6. **Turn phase machine.** `TurnPhase` is explicit in state, and each action lists the phases in which it is legal ([dice-and-turns](dice-and-turns.md)).
7. **Events are facts.** Everything the UI animates or logs comes from emitted events, never from diffing states.
8. **Secrets stay secret.** `projectFor` is the only way to produce data for a client, built by allow-list ([game-state](game-state.md)).
9. **Versioned.** `RULES_VERSION` increments on any change that alters outcomes for the same `(seed, config, log)`. Saves and handshakes record it.
10. **Data-driven config.** Rule variants are values in `GameConfig`, validated by a schema ([configurable-rules](configurable-rules.md)); no `if (variantName)` branches scattered through code.

## Module layout

```text
src/engine/
  index.ts                 # public API only
  config/                  # GameConfig schema, defaults, validation
  rng/                     # sfc32, seed hashing, shuffle
  board/                   # coordinates, topology, generation, harbours, validation
  state/                   # GameState/GameView types, factories, hashing
  actions/                 # one file per action: validate + apply
  rules/                   # longest road, largest army, bank supply, costs, trading
  turn/                    # phase machine, turn order
  projection/              # projectFor, projectEventFor
  query/                   # getLegalActions, placement helpers
  replay/                  # replay and invariants
  errors.ts                # RejectReason
```

## Invariants checked in tests and simulation

| # | Invariant |
|---|---|
| I-1 | Total of each resource in the bank plus all hands equals 19 at all times. |
| I-2 | Development cards in the deck plus hands plus played pile equals 25. |
| I-3 | No negative counts anywhere. |
| I-4 | Piece counts never exceed limits (15, 5, 4 per seat). |
| I-5 | No two settlements or cities within one edge of each other. |
| I-6 | Every settlement, city and road is on a valid vertex or edge and is unique. |
| I-7 | The robber is on exactly one land hex. |
| I-8 | Public victory points equal the sum of visible sources; total (with hidden VP cards) matches the rule. |
| I-9 | Longest Road and Largest Army holders match a from-scratch recomputation. |
| I-10 | `replay(seed, config, log)` reproduces `hashState(state)`. |
| I-11 | No `GameView` for seat A contains any value derivable only from seat B's private data. |
| I-12 | A rejected action leaves `hashState` unchanged. |

## Implementation status (S1-M5)

IMPLEMENTED in unit, property and in-memory tests (no device involved; the engine has no I/O). Public API: `createGame`, `applyAction`, `getLegalActions`, `projectFor`, `projectEventFor`, `replay`, `hashState`, `hashView`, `checkInvariants`, all from `src/engine/index.ts`. Differences from the specification above are listed in [D-055](../12-project-management/decision-log.md): no `state.log`, no `PublicSeat.connected`, no neutral seats, an extra `FRIENDLY_ROBBER` reason. Invariants I-1 to I-10 and I-12 are checked after every action of random games; I-11 is checked by serialising every seat's view and events.

```text
src/engine/{rng,board,ids,hand,types,schemas,reject,scoring,placement,create,apply,legal,project,invariants,replay,hash,stats}
```

`stats.ts` (D-073) counts the statistics of the end screens: `startStats`, `recordStats` and `finishStats` fold the events of each accepted action into a log beside the state. The log is not part of `GameState`, so rules, hashes and `RULES_VERSION` did not change. Only the host keeps it, because only the host sees every event in full. `liveStats` (D-110) makes the public totals of it that everybody gets during the game. A property test checks that the log accounts for every card in every hand at the end of random games.

## Dependencies

[rules-reference](rules-reference.md) · [game-state](game-state.md) · [actions-and-events](actions-and-events.md) · [board-representation](board-representation.md)

## Testing and Validation

[game-engine-testing](../09-testing-and-quality/game-engine-testing.md). Milestones P3-M1 to P3-M8.

## Open Questions

Q-05 two-player rules; Q-12 exact Longest Road tie-breaks ([scoring-and-victory](scoring-and-victory.md)).
