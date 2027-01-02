# Expansions Handoff

> **Maturity:** Working note, kept up to date · **Area:** Project management · **Phases:** 7 · **Last reviewed:** 2027-01-02

## Purpose

Where the work on Seas and Castles stands, so that a fresh session can go on without any earlier conversation. What is being built and why is in [phase-7](phases/phase-7-expansions.md); this note is about the state of the work. Update it whenever work stops.

## Where we stopped (2027-01-02)

**Step 7.2 is finished: Seas with its first scenario, release 0.14.0 (protocol 16, D-133).** It waits for the owner's playtest; the list of what to try is in [playtest-feedback](playtest-feedback.md#seas-first-release). **Step 7.3 starts only after the owner's feedback.** How the screens work is in [playing-seas](../06-application-features/playing-seas.md).

| Branch | Worktree under `.claude/worktrees/` | Contents | State |
|---|---|---|---|
| `main` | none (the project folder) | Everything of step 7.2 | Released when `origin/main` has the commit "release 0.14.0" |
| `seas-scenarios` | `lead-scenarios` | Step 7.3: rules of scenarios 2, 3, 4, 5 and 9, protocol 17; and the design of Castles (`docs/03-game-engine/castles-rules.md`, only there so far) | Rules built and tested by random games; no screens yet. Not merged: **keep** |
| `worktree-agent-a3a520c5c84fdea0f` | `agent-a3a520c5c84fdea0f` | Independent tests. The rules for two are on `main` (cherry-picked); `8421973` with the scenarios `home`, `wilds`, `dunes`, `mist` is not. `tribe` has no test file yet | Findings below. Not merged: **keep** |
| `worktree-agent-a0688c9920cf52262` | `agent-a0688c9920cf52262` | Board and art | Merged; can go |
| `worktree-agent-aee318ddbddfc4563` | `agent-aee318ddbddfc4563` | Screens | Merged; can go |
| `worktree-agent-adc260c45bc1e33e8` | `agent-adc260c45bc1e33e8` | Simple opponent | Merged; can go |

No agent is running. The branch `trial-seas` is a throwaway merge and can be deleted.

## Known limits of the release

- Ships behind a city are partly hidden, ships and the pirate crowd harbour signs, and a neutral colour can be close to a grey that a player chose.
- Not checked: any phone; WebKit for the flows of Seas; a game of Seas with several real devices.
- The chunk of the 3D board is at its budget: whatever comes next there has to make room first. The first download has about 19 KB left ([performance-budgets](../09-testing-and-quality/performance-budgets.md)); nothing in CI checks it.

## After that

- **7.3:** first the owner's feedback on 7.2. Then merge `main` and the test branch into `seas-scenarios`; fix the two findings below; write the independent tests of `tribe` (helpers are in `src/engine/testing/seas-published.ts` on the test branch); screens for what is new (hidden tiles with sea below, prizes at the shore, `PLACE_PORT`, several scenarios as cards); the opponent should value finding tiles and prizes (today it only answers correctly); release.
- **7.4 Castles:** nothing is coded. The design is decided in `castles-rules.md`, with names, costs, cards and fields. An Opus agent builds the engine from it, somebody else tests it.
- **7.5, 7.6:** see the phase file. The research on scenarios 6, 7 and 8 is in `references/expansions/research-handbook.md`. Corrected from the current rulebook: the five cards for each level in scenario 8 are, in the order of that rulebook's wonders, 1 brick 1 grain 3 ore (needs a city and 6 points); 3 grain 2 ore (a city at a harbour and a route of 5); 3 lumber 1 wool 1 grain (at its marker); 1 brick 1 lumber 3 wool (two cities); 3 brick 1 lumber 1 grain (at its marker). Check once more which belongs to which before building. Scenario 7 has no largest army, so the official rules for two do not cover it.

## Findings of the independent tests

The rules for two and the other scenarios tested match the published text. Two faults are open on `seas-scenarios`, each with a test marked `it.fails` that becomes an ordinary `it` once it is fixed:

1. **`mist` tells which hidden tiles are sea.** `seenBoard` in `src/engine/fog.ts` adds the hidden sea after all other tiles, so the order of the keys gives it away. Fix: build `hexes` with its keys in sorted order.
2. **`mist` for two: a road that finds gold places no neutral road.** The question for the gold comes first, and `oweNeutral` in `src/engine/duel/actions.ts` does nothing unless the phase is `MAIN`. Fix: let it go on in `DECIDE` too; `interrupt` handles that.

Neither the published text nor our docs decide these; what the code does now is the working default, still to be written into [expansion-rulings](../03-game-engine/expansion-rulings.md): a trade for tokens is refused when the other player has no cards; with one card to take, one is taken and one given back; tokens may also be spent between the two rolls.

## Worth knowing

- **Sources** are in `references/expansions/` on the owner's computer (ignored by git, never commit): rulebooks as PDF and text, `pages/` with the scenario pages as pictures (`map-N.png` is page N + 1), answers of the publisher, and small scripts in `tools/`.
- **Maps** are mirrored left to right against the published ones on purpose.
- The **developer tool** of step 7.1 is not built as a page: the helpers in `src/engine/testing/` and fixed seeds are enough so far.
- Do not run Prettier on `docs/`: it rewrites every table. `npm run format` covers what it should.
- Worktrees made for an agent start at `origin/main`: the first thing an agent does is `git merge --ff-only <branch>`.
- Run Vitest from a path with a capital `C:/`. Several agents at once make tests slow enough to hit time limits; run such a test alone before believing a failure.
- The computer has 8 GB of memory: run the browser tests in two parts at most (`E2E_BUILT=1`, a port each) and nothing heavy beside them, or tests fail for want of time. Git Bash turns `VITE_BASE=/hexlan/` into a path of Windows: build through `tests/e2e/global-setup.ts`.
- At most three agents, one of them in the shared core of the engine. They commit in their worktrees, never push, and keep their scripts in folders of their own.

## Related documents

[phase-7](phases/phase-7-expansions.md) · [ADR-016](../02-architecture/architecture-decisions/adr-016-expansions-as-rule-modules.md) · [expansion-rulings](../03-game-engine/expansion-rulings.md) · [seas-rules](../03-game-engine/seas-rules.md)
