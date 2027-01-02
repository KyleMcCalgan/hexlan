# Phase 7: Expansions

> **Maturity:** In progress · **Area:** Project management · **Phases:** 7 · **Last reviewed:** 2027-01-02

## Purpose

**To go on with the work, read [expansions-handoff](../expansions-handoff.md) first:** branches, next steps and what to know.

The plan for the two expansions and how far it is. A fresh session starts here, then reads [ADR-016](../../02-architecture/architecture-decisions/adr-016-expansions-as-rule-modules.md) and [expansion-rulings](../../03-game-engine/expansion-rulings.md).

## What the owner decided (D-132, 2027-01-02)

- **As close to the board game as possible:** whoever knows Hexlan knows the real game. Costs, pieces, cards, order of the turn, points to win: all as published. Maps have the same islands, sizes, mix of tiles and numbers, harbours and special rules. The exact place of each tile, all names, texts and pictures are our own.
- **All nine scenarios,** in several releases.
- **For two:** the official rules for two where there are any (two neutral colours, two rolls, tokens). Classic for two stays as it is. Rules of our own for two are only noted: [future-enhancements](../future-enhancements.md).
- **Questions outside one's turn** wait for the player, with a short limit when the turn timer is on.
- **A simple computer opponent first,** so that the owner can try things alone. A good one later.
- **Pictures come along with the rules,** in the style there is.
- **At first with** saving, replays, rulebook and a simple summary. Results are kept apart from Classic. Badges, the daily island and a map editor for the sea come later.
- **No device test first:** the owner reports that playing on the phones works. That is not a recorded test.

## Steps

Each step ends with a release that the owner playtests.

| Step | Contents | Status |
|---|---|---|
| 7.1 Foundations | Recorded Classic games, flow of steps, sea on the board, bonus points, `seas` and `castles` in the config, developer tool | DONE, but for the developer tool: helpers and fixed seeds were enough |
| 7.2 Seas core | Ships, pirate, gold, mixed routes, scenario 1, two players, simple opponent, rulebook, pictures | BUILT, released as 0.14.0, waits for the owner's playtest ([playing-seas](../../06-application-features/playing-seas.md), [seas-rules](../../03-game-engine/seas-rules.md), [two-players-official](../../03-game-engine/two-players-official.md)) |
| 7.3 More seas | Scenarios 2, 4, 9, then 3 and 5 | not started |
| 7.4 Castles | Goods, improvements, knights, attacks, all progress cards, two players, simple opponent, rulebook, pictures | not started |
| 7.5 Both together | Scenarios 1 and 4 | not started |
| 7.6 Big scenarios | 8, 6, then 7 | not started |

Later, not in this phase: a strong opponent, own rules for two, badges, daily islands, a map editor for the sea.

## How it is worked on

- One lead (Opus) decides, writes the task for each agent, checks and merges. Only the lead commits to `main` and releases. A push to `main` goes live.
- Opus for hard parts, screens, pictures and reviews against the rulebook; Sonnet for what is decided already.
- Whoever writes a rule does not write its main tests. The tester works from the published text.
- Agents work in git worktrees with a fixed list of files, three at most at a time, one at most in the shared core (`apply.ts`, `types.ts`, `schemas.ts`, `project.ts`).
- The published rules are kept on the owner's computer in `references/expansions/` (ignored by git). They must never be committed.

## A step is done when

1. the recorded Classic games replay as before;
2. lint, typecheck, unit, property and browser tests pass;
3. thousands of random games for every mode and number of players keep all invariants and end;
4. small and large phone sizes, upright and sideways, were looked at;
5. the docs, this table and the [decision-log](../decision-log.md) say what was built.

## Related documents

[milestone-tracker](../milestone-tracker.md) · [open-questions](../open-questions.md) · [risk-register](../risk-register.md)
