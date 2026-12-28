# ADR-015: One badge comes from the hidden game, not from finished games

> **Status:** DECIDED (the owner approved the design on 2026-12-28); built, not yet tested on phones · **Date:** 2026-12-28 · **Deciders:** owner · **Phases:** after S1

## Context

The app gets a small hidden game with a secret badge for high scores (D-123, [secret-game](../../06-application-features/secret-game.md)). [ADR-013](adr-013-badges.md) says that badges are worked out from the finished games and that nothing earned is stored. A run of the hidden game is no finished game: it has no seats, no host and no record, and it should not travel to other phones.

## Decision

1. **The best score is stored; the badge is still worked out.** `useFlightStore` keeps the best score, who flew it and who flies next. `shelfOf` takes the best score as one more input and applies the bars to it, so a grade itself is never stored.
2. **Where it is kept.** One entry with the key `flight` in the IndexedDB store `settings` that exists already, with a schema of its own. The database version, the saved games and the records do not change.
3. **The badge stays secret for others.** On the wire it is a badge like the others: an id, a grade and a number. Neither the score nor who flew it is sent. An app shows this badge of another player only as "A secret", in the frame of its grade. An older app does not know the id and leaves the badge out, so `PROTOCOL_VERSION` stays 13.
4. **The game belongs to the interface.** It lies in `src/ui/flight/`, apart from the engine and the sessions, and is loaded with `import()` after the first roll of the dice. Its world is a pure module with fixed steps and a seeded random source, so that it can be tested without a screen.

## Consequences

- Points 1 and 2 of ADR-013 have this one exception. Everything else in it stands.
- A phone that loses its storage loses the best score, because no other phone has it.
- Whoever changes the app can claim any grade, as with every badge.
- The repository is public: whoever reads it finds the secret. The owner knows and accepts that.

## Alternatives considered

| Option | Why not |
|---|---|
| Save a run as a finished game | It would show up in the leaderboard, the statistics and on other phones |
| `localStorage` | The profile and the games are in IndexedDB already, and are checked when read |
| A new field in the profile | An older version of the app would refuse the whole profile |
| Tell others the score or the name of the badge | It would give the secret away; the owner wants it hidden |

## Validation

Unit and property tests for the bars, the store and the world of the game; browser tests for the way in, a run and the badge. No device test is recorded.

## Related

[ADR-013](adr-013-badges.md) · [badges](../../06-application-features/badges.md) · [secret-game](../../06-application-features/secret-game.md)
