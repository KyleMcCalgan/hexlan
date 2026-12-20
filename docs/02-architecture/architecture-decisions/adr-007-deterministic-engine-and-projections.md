# ADR-007: Deterministic engine with per-seat projections

> **Status:** RECOMMENDED (refines handoff 3.1, 4.2, 6.3, 7) · **Date:** 2026-12-20 · **Deciders:** owner · **Phases:** 3, 5

## Context

The handoff asks for a pure, UI-independent engine with deterministic board generation. It does not say how hidden information (hands, development deck order, RNG) is kept from clients, or how saves and replays stay exact. The review found that sending the full state to every client would leak all of it (F-11).

## Decision

1. The engine is a **pure function library**: `applyAction(state, action, actor) → {ok, state, events} | {ok:false, error}`. No `Date`, `Math.random`, DOM or I/O.
2. All randomness comes from **one serialisable PRNG** (sfc32) whose 128-bit state lives in `GameState`. A game is reproducible from `(seed, config, action log)`.
3. The authoritative `GameState` contains secrets: PRNG state, development deck order, every hand. It never leaves the host.
4. `projectFor(state, seat)` builds a `GameView` by **allow-list**: public board, public piece counts, own hand in full, others' hands as counts, deck as a count, public event log. Public events about private facts are redacted per seat (for example, "X took a card from Y" shows the resource only to the two involved seats).
5. State and views carry a monotonic `stateVersion`. Events carry the version they produce.
6. Saves store the **state plus the action log**; replay tests rebuild state from the log and compare hashes.
7. The protocol never sends `GameState`, only `GameView` and events filtered for the recipient.

## Consequences

- Projection code is a security boundary and gets the most test attention ([game-engine-testing](../../09-testing-and-quality/game-engine-testing.md)): property tests assert that no view contains a field derived only from secrets.
- Replays and simulations are exact; desync can be detected with a view hash.
- Events must be designed for filtering from the start ([actions-and-events](../../03-game-engine/actions-and-events.md)).
- A host cheating with its own knowledge is out of scope (G-4 / [threat-model](../../11-security-and-reliability/threat-model.md)).
- Host migration is blocked (ADR-002) because transferring state means transferring secrets.

## Alternatives considered

| Option | Why not |
|---|---|
| Send full state, hide in UI | Trivially cheatable via dev tools. |
| Commit-reveal cryptography | Overkill for a living-room game; large complexity. |
| Non-deterministic engine with `Math.random` | Breaks replay, saves and tests. |

## Validation

P3-M2 and P3-M7 property tests; P5-M4 adversarial client tests.

## Related

[game-state](../../03-game-engine/game-state.md) · [engine-overview](../../03-game-engine/engine-overview.md) · F-11
