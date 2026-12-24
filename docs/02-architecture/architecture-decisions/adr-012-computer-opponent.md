# ADR-012: The computer opponent is a module of its own, seated inside the host's session

> **Status:** DECIDED (the owner approved it on 2026-12-24 on condition that it follows the plan) · **Date:** 2026-12-25 · **Deciders:** owner · **Phases:** after S1

## Context

One person can play against the computer on one phone (D-104, D-105). The plan is [playing-against-the-computer](../../06-application-features/playing-against-the-computer.md). Four things shape the design:

- The engine keeps strategy out ([engine-overview](../../03-game-engine/engine-overview.md)), and tuning an opponent must never change the rules.
- An opponent must see no more than a person in its seat. Every view, and the `GAME_STARTED` event, holds the game's seed, from which the dice and the deck can be worked out (T-18 in the [threat model](../../11-security-and-reliability/threat-model.md)).
- The first download has about 4 KB left in its budget.
- Saving, resuming, replays and records all hang on the host's session.

## Decision

1. **A new module, `src/bot`.** It is pure like the engine: no clock, no `Math.random`, no DOM, no session. It imports only the engine, through its index. It decides on **one action at a time** from the seat's own view, and it may keep a memory of the events it was shown.
2. **Boundaries.** `session` may use `import type` from `bot`. `app` alone loads the code, with `import()`, and hands the session a loader (`SessionDeps.loadBot`). Nothing else may import `bot`; tests and `tools/sim` may. ESLint enforces this.
3. **The seat lives inside `HostSession`.** The lobby seat has `isBot: true`, a fixed player id and a seat token nobody uses. The session waits, projects the seat's view, asks for a decision and plays it with `runAction`, where the engine judges it like any other action.
4. **The seed never reaches it.** One function removes it from the view and one from the events. The opponent's random numbers come from a generator of its own.
5. **It cannot block the game.** If it fails, or returns something illegal or nothing while the game waits for it, the session plays `forcedAction`, and only if that action is for the computer's own seat.
6. **No format changes:** not the protocol, saves, records, QR codec or rules version.

## Consequences

- The boundaries in AGENTS.md section 3 and [application-structure](../application-structure.md) change as above.
- `src/bot` is a file of its own that is fetched when a computer game starts, and precached, so it works offline.
- `HostSession` grows by one timer and a few checks. Pairing and reconnecting must refuse a computer seat.
- The bank's counts are public. In a game for two, a player who subtracts their own cards from them knows the other's hand exactly. The opponents do not use this: they read the bank only to see whether it can pay. A test keeps it that way.
- Computer players next to people, or taking over a seat, stay possible later but are not built.

## Alternatives considered

| Option | Why not |
|---|---|
| Strategy inside the engine | Tuning would touch the module that must stay the same on every phone |
| A pretended second phone: a `ClientSession` over the in-memory link | Needs a pairing, a rejoin after every resume, and messages nobody reads. The in-memory table stays a test tool (D-051) |
| Give it the full game state | It could cheat, and nobody could prove that it does not |
| A Web Worker from the start | More parts and no known need. It is the next step if a decision takes longer than 50 ms on a phone |

## Validation

The fairness test, the simulation in `tools/sim` and the session tests of BOT-M1 to BOT-M5; the time limits on phones in BOT-M8.

## Related

[ADR-007](adr-007-deterministic-engine-and-projections.md) · [session-abstraction](../session-abstraction.md) · [simulation-and-bots](../../03-game-engine/simulation-and-bots.md) · D-104, D-105, D-106
