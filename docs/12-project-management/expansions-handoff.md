# Expansions Handoff

> **Maturity:** Working note, kept up to date · **Area:** Project management · **Phases:** 7 · **Last reviewed:** 2027-01-02

## Purpose

Where the work on Seas and Castles stands, so that a fresh session can go on without any earlier conversation. What is being built and why is in [phase-7](phases/phase-7-expansions.md); this note is about the state of the work. Update it whenever work stops.

## Where we stopped (2027-01-02)

**Nothing of the expansions is live.** The live app is 0.13.0 (protocol 15), which is `origin/main`. All later work is committed **on the owner's computer only**, in the branches below. A push to `main` deploys the app, so `main` is pushed only when step 7.2 has passed every check.

| Branch | Worktree under `.claude/worktrees/` | Contents | State |
|---|---|---|---|
| `main` | none (the project folder) | Engine of Seas with scenario 1, published rules for two, results kept apart, simple opponent, protocol 16 | Committed, not pushed |
| `worktree-agent-a0688c9920cf52262` | `agent-a0688c9920cf52262` | Board and art: sea, islands, gold, ships, pirate, neutral colours, 3D and flat | Finished and committed (`5cf4063`), report below; based on an older `main` (`09e8e8e`); not reviewed or merged |
| `worktree-agent-aee318ddbddfc4563` | `agent-aee318ddbddfc4563` | Screens: choosing Seas, playing it, gold, neutral pieces, tokens | Finished and committed (`82ebfca`), report below; not reviewed or merged |
| `seas-scenarios` | `lead-scenarios` | Step 7.3: rules of scenarios 2, 3, 4, 5 and 9, protocol 17; and the design of Castles (`docs/03-game-engine/castles-rules.md`, only there so far) | Rules built and tested by random games; no screens yet |
| `worktree-agent-a3a520c5c84fdea0f` | `agent-a3a520c5c84fdea0f` | Independent tests: the rules for two, and the scenarios of step 7.3 | Finished and committed (`771966a` rules for two, `8421973` scenarios `home`, `wilds`, `dunes`, `mist`). `tribe` has no test file yet. Findings below; not merged |
| `worktree-agent-adc260c45bc1e33e8` | `agent-adc260c45bc1e33e8` | Simple opponent | Merged into `main`; the worktree can go |

No agent is running any more. The branch `trial-seas` is a throwaway merge of the two Seas branches, made to look at pictures: do not merge it, it can be deleted.

## Next: finish and release step 7.2

1. Merge the board branch into `main`, then the screens branch. Against `main` there are conflicts in `MapPreview.tsx`, `Board.tsx` and `show.ts`: take the board branch's side, then type-check (the merged result was never compiled). The screens branch conflicts with the board branch in nine files (`MapPreview`, `Board`, `Board3D`, `FlatBoard`, `FlatSurface`, `board-data`, `flat-frame`, `show`, `targets`): take the board branch's side in all nine, as the screens have a stand-in for them. That merge did compile in the trial.
2. Take the commit `771966a` (published rules for two, tests only) from the test branch into `main`: `git cherry-pick 771966a`.
3. **Make the first download smaller.** First-load JS was 274.7 KB gzip on 2027-01-02 before the screens were in; the budget is 250, and the live 0.13.0 has about 264 already, which nobody had noticed. Plan: fetch the game screen (`src/ui/game`, the upright layout, `GameScreen`, about 45 KB) on demand and ahead of time in the lobby, as `src/ui/screens/on-demand.tsx` does for others. Measure with `references/expansions/tools/size.mjs`. Write the result into [performance-budgets](../09-testing-and-quality/performance-budgets.md) and tell the owner.
4. Rulebook pages for Seas and the rules for two. Text of our own, never copied.
5. All checks: every test, `lint`, `typecheck`, `format:check` (code only), `check:docs`, `check:banned`, `build:web`, e2e, random games for every mode, a look at 360 x 640, 390 x 844, 640 x 360 and 844 x 390. The full test suite was last run before the two latest commits with rules; since then only what was touched.
6. Docs still to bring up to date: actions-and-events and game-state (new actions, events and fields), milestone-tracker, AGENTS.md section 1, slice-s1-handoff.
7. Version 0.14.0 with release notes (`src/ui/about/releases.ts`; `tests/ui/releases.test.ts` fails until the newest entry has the current protocol number). Pictures for the owner in `previews/`. Push. Report.

## The board branch in detail

- **How the screens use it:** `BoardProps<P>` in `src/ui/board/board-props.ts`; for the sea `Target<TargetPiece>` and the optional `carried` (edge of the ship) and `heldPirate`. `shipSpots` and `pirateSpots` are in `targets.ts`, `ownerLook` in `owner-look.ts`, `robberAt()` in `sea.ts` for a robber that is off the board. A road and a ship can have the same edge id: compare with `sameSpot`. Sending the pirate off the map (null) needs a control of the screen's own.
- **Checked by its author:** typecheck, 432 unit tests, 45 Chromium e2e. Not checked: WebKit, phones, the result of a merge.
- **Missing:** rows in `asset-register.csv` for ships, pirate, gold tile and icons; `TileCard` still calls gold "Desert"; no card flights for gold.
- **Not good yet, in its author's view:** ships behind cities are hidden; ships and the pirate crowd harbour signs; neutral houses in 3D have no band; neutral paints can be close to a grey that a player chose.
- **Classic:** seven of eight pictures before and after are identical; `flat-side` differs by 8 pixels, cause unknown: look at it before the release.
- **Size:** adds 3.9 KB to the first load and 15 KB to the 3D chunk.
- **Lint** reported errors outside its files (`src/engine/seas/ships.ts`) and Prettier one in `maps/editor/Contents.tsx`, both on its older base: check again after the merge.
- Pictures: `previews/2027-01-02-seas-board/`.

## The screens branch in detail

- **Built:** choosing Seas in the Play window, the lobby and the options; building and moving ships; robber and pirate; gold; neutral pieces; tokens; the second roll; points for islands; log, sounds, first-time tips.
- **Checked by its author:** typecheck, 78 unit tests, and the 12 flows of `tests/e2e/seas.spec.ts` in Chromium on the trial merge.
- **Not checked:** the full unit tests, the other e2e flows (the main game too), `build:web` and its size, Seas on the 3D board, the summary and winner screens, replays, a game with several phones.
- **Missing:** `passOnHover` in the host session passes on tiles for the robber only, so other phones do not see the pirate being tried (`heldPirate` is ready for it). The docs in `05-interface-and-design` and `06-application-features`.
- **Small flaws:** the badge of a neutral colour is plain slate and could use `ownerLook`; at 360 px the name "Simple" is tight against the numbers; the windows for costs and points scroll at 640 x 360.
- Pictures: `previews/2027-01-02-seas-screens/`.

## After that

- **7.3:** merge `main` and the test branch into `seas-scenarios`; fix the two findings below; write the independent tests of `tribe` (helpers are in `src/engine/testing/seas-published.ts` on the test branch); screens for what is new (hidden tiles with sea below, prizes at the shore, `PLACE_PORT`, several scenarios as cards); the opponent should value finding tiles and prizes (today it only answers correctly); release.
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
- At most three agents, one of them in the shared core of the engine. They commit in their worktrees, never push, and keep their scripts in folders of their own.

## Related documents

[phase-7](phases/phase-7-expansions.md) · [ADR-016](../02-architecture/architecture-decisions/adr-016-expansions-as-rule-modules.md) · [expansion-rulings](../03-game-engine/expansion-rulings.md) · [seas-rules](../03-game-engine/seas-rules.md)
