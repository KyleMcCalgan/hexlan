# ADR-016: Expansions are rule modules of the one engine, scenarios are data

> **Status:** DECIDED (the owner approved the plan on 2027-01-02) · **Date:** 2027-01-02 · **Deciders:** owner (scope), agent (design) · **Phases:** 7

## Context

Two expansions of `voldemort` join the game: one with ships and islands, here called **Seas**, and one with goods, knights and city improvements, here called **Castles** (working names). Both can be played together on two scenarios. The ordinary game, here called **Classic**, must not change in any way: not its rules, not the games people have saved, not their replays.

Classic has three limits that the new rules meet at once. Only discarding and answering a trade happen outside a player's own turn, and the engine remembers one single place to go back to. A board consists of land only. Points follow from the pieces on the board, two awards and hidden cards.

## Decision

1. **One engine.** `GameConfig` gets two optional parts, `seas` and `castles`. Without them the game is Classic. There is no third mode: playing both together means that both parts are there. An action that belongs to a part which is not there is refused with `WRONG_MODE`.
2. **The new rules live in folders of their own,** `src/engine/seas/` and `src/engine/castles/`. `apply.ts` keeps the dispatch and the Classic rules and calls them. They use the same helpers (`context.ts`). The boundary of section 3 in AGENTS.md stays: the engine imports nothing.
3. **Scenarios are data,** in `src/engine/seas/scenarios/`: which cells are sea or land, which land belongs together, what is dealt where, where one may start, harbours, points to win and piece counts, for each number of players. What a scenario does beyond that is a small module named by the data. There is no plugin system.
4. **The sea is a part of the board.** `board.hexes` stays what it is, the land. A board may also have `sea`, a list of hexes without land. `topologyOf` covers both; `landHexes` and `isLand` tell them apart. Without `sea` every result is the one of today. Water beyond the edge of the map counts as sea for edges, not as a place for the pirate.
5. **A flow of steps, for everything that has to be decided in between.** `turn.flow` is a list of steps, as plain data. A step either does something (produce, resolve a seven) or asks one or several players (`ask`). Questions of one step are open at the same time and in any order; the next step waits for all of them. While questions are open the phase is `DECIDE`. Answers are ordinary actions, checked like all others. When the list is empty the turn goes on where the last step says. Classic phases (`DISCARD`, `ROBBER_MOVE`, `ROBBER_STEAL`) stay as they are and hand over to the flow when there is one.
   Players see the open questions only. What a question offers in secret reaches only the one who is asked.
   Every question has an automatic answer for when time is up (`turn-clock.ts`), so that no game can hang.
6. **Points that do not follow from the pieces are written down.** A seat may have `bonusVp`, points by source (new islands, defence and so on). Points that can be worked out still are.
7. **Every new field of a state, a view or a config is optional and left out in Classic.** So `RULES_VERSION` stays 3 and unfinished Classic games still open. Recorded Classic games (`tests/engine/classic-golden.test.ts`) have to replay to the same result, field by field. They are never recorded again to make a change pass.
8. **Neutral players for two use the seat ids nobody sits on.** They own pieces, never cards, and are not in `seatOrder`.
9. **A tool for developers** sets up any position (`src/engine/testing/`, and a page that only the development server serves). No part of it is in a build for players.

## Alternatives considered

| Option | Pros | Cons | Why not |
|---|---|---|---|
| Ask for the mode in every place that differs | Quick at first | Classic is touched everywhere; both together double the cases | Hard to test and to read |
| An engine for each mode | Classic cannot break | Three or four copies of every rule, all fixed separately | Playing both together needs one engine anyway |
| A general plugin system | Anything can be added | Much machinery for two expansions; order of plugins becomes a rule | Too much for what is needed |
| Sea tiles among `board.hexes` | One list | Everything that takes a hex for land (robber, map editor, statistics, pictures) has to be changed and can go wrong unseen | A separate list leaves Classic code right |
| More phases and more places to return to | Small step | The castle rules stack up to five things after one roll | Breaks with the first card that interrupts another |

## Consequences

- Each release with new actions or fields raises `PROTOCOL_VERSION`: all phones need the same version. The save format goes up only if the envelope changes.
- New code that goes over the board has to say whether it means land or everything.
- The computer opponent knows Classic only. The new modes get a simple one of their own first ([playing-against-the-computer](../../06-application-features/playing-against-the-computer.md)).
- Where the published rules say nothing, we decide and write it down in [expansion-rulings](../../03-game-engine/expansion-rulings.md).

## Validation

The recorded Classic games; unit tests for every rule against the published text and its examples, written by somebody other than the author of the rule; property tests for the invariants; thousands of played games for each mode and number of players.

## Related

[phase 7](../../12-project-management/phases/phase-7-expansions.md) · [ADR-007](adr-007-deterministic-engine-and-projections.md) · [ADR-012](adr-012-computer-opponent.md) · [legal-and-ip](../../01-project-overview/legal-and-ip.md)
