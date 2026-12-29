# ADR-013: Badges are counted from finished games by a pure module of their own

> **Status:** DECIDED (the owner approved the design and the protocol change on 2026-12-27) · **Date:** 2026-12-27 · **Deciders:** owner · **Phases:** after S1

## Context

Players earn badges for what happened in finished games (D-111, [badges](../../06-application-features/badges.md)). They must come back from other phones when storage is lost, follow when a game's record is corrected (D-083), and cost almost nothing at the start: the first download has no room left in its budget.

## Decision

1. **A new module, `src/badges`.** Pure like the engine: no clock, no randomness, no DOM. It imports only types from the engine. It takes the finished games (`GameRecord`) and a player's id, and says which badges that player has, and what one game brought. It holds the bars of every badge, but no text and no pictures.
2. **Nothing earned is ever stored.** Badges are worked out anew from the records. A corrected record corrects the badges; there is no second truth. Stored are only the three badges a player picks to show.
3. **What a record lacks is noted by the host.** The engine folds a small `BadgeLog` over the actions, saved with an unfinished game. At the end it becomes `record.badges`, an optional part of the record. A record without it is older than the badges and counts for none.
4. **Boundaries.** `stores` and `ui` may use `import type` from `badges`; `app` hands the stores a loader. Neither `engine`, `protocol` nor `session` knows the badges: on the wire a badge is an open word, a grade and a number.
5. **Badges prove nothing.** The host passes on what a phone says about its own badges, checked for form only. Nothing in the game depends on them.

**Amended by [ADR-015](adr-015-a-badge-from-the-hidden-game.md) (2026-12-28):** one badge goes by the stored best score of the hidden game.

## Consequences

- The boundaries in AGENTS.md section 3 and [application-structure](../application-structure.md) change as above.
- `PROTOCOL_VERSION` becomes 10 and the saved-game format 3; formats 1 and 2 still open, but such a game counts for no badge.
- A bar can be changed later, and everybody's badges follow, also downwards. Released bars should therefore stay.
- An id, once released, never changes.
- Records come from other phones and are not proof. Somebody who changes the app can show any badge.

## Alternatives considered

| Option | Why not |
|---|---|
| Store each badge when it is earned | Goes wrong when a game is corrected or arrives late, and is lost with the phone's storage |
| Work them out from the replays | Only the newest 25 are kept |
| Rules inside the engine or the interface | The engine holds the rules of the game; the interface should not hold logic that needs this many tests |

## Validation

Unit and property tests in `src/badges` and `src/engine/badge-notes.test.ts`, session tests in memory, browser tests. No device test is recorded.

## Related

[ADR-007](adr-007-deterministic-engine-and-projections.md) · [game-history-and-summary](../../06-application-features/game-history-and-summary.md) · [message-protocol](../../04-networking/message-protocol.md)
