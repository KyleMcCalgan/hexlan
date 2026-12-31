# Playing Against the Computer

> **Maturity:** Plan v0.3, being built (see the [milestone-tracker](../12-project-management/milestone-tracker.md#playing-against-the-computer-d-104)) · **Area:** Features · **Phases:** after S1 · **Last reviewed:** 2026-12-25

## Purpose

The complete plan for a one-against-one game with a computer player: what the owner decided, how it fits the code, how the two opponents think, and every step from the first document to the release. The owner gave the word to build BOT-M0 to BOT-M5 on 2026-12-24; after BOT-M5 the owner plays it before any screen is made.

Status labels: the owner's choices are DECIDED ([D-104](../12-project-management/decision-log.md)). The architecture is DECIDED in [ADR-012](../02-architecture/architecture-decisions/adr-012-computer-opponent.md). Numbers and weights below are PROPOSED until they are measured.

## What the owner decided

| Subject | Decision |
|---|---|
| Main use | Open the app and play a game at any time, alone, one against one |
| Opponents | Two. One is **relaxed**: you do not have to think much and the game feels like expanding. One is **calculated**: it plans its moves and its resources |
| Points to win | 15 against both, as in every game for two (D-080) |
| Trading | None between the player and the computer. Both trade with the bank and harbours |
| Taking over for a player who has disconnected | Not planned. In one room it hardly ever happens |

In this document and in code the opponents are called `relaxed` and `sharp`. Players see "Relaxed" and "Sharp" (D-105).

## Not part of this plan

- Computer players in a game with other people, or for a player who has dropped out.
- Games against two or three computer players.
- Trade offers from or to the computer.
- A third level, learning from the player, or a tutorial.
- Anything that needs the internet. The opponent runs on the phone.

The design should not make the first two impossible, but nothing is built for them.

## How a game goes

1. **Start:** Home > Play > **Against the computer**. It stands in the group "On your own" of the Play window, below the [daily island](daily-island.md).
2. **Choose:** a window shows the two opponents with one sentence each. The last choice is remembered. **Play** starts at once. No code, no scanning, no Ready. If the app has only just been opened, it first waits for the storage: a game started before the player's id is known would count as a guest's and be missing from the leaderboard.
3. **Rules and map (optional):** a second button opens the normal lobby with the opponent already seated. The rules screens and the player's own maps work there as they do now, so no second set of screens is needed. What differs is listed under [The lobby with a computer seat](#the-lobby-with-a-computer-seat).
4. **Play:** the normal game screen. The opponent makes one move at a time, with a pause so that it can be followed.
5. **Stop:** leaving saves the game, as it does for a host now. Resume on the home screen continues at once, without waiting for anybody.
6. **End:** the normal winner screen, summary and replay, with the running score against this opponent. **Play again** starts a new game with the same opponent, rules and map; today the winner window offers only Summary and Home. A map drawn at random is drawn anew.

### Rules of a computer game

The rules for two (D-080) with two differences: `tradeMode: 'bankOnly'` and `turnTimer: false`. Both options exist already. The points and the other rules can be changed in the lobby. Trading between players and the turn timer are not offered there, and neither is the number of players.

A small map of the player's own may not allow 15 points. The existing limit (`maxVictoryTarget`) then lowers the target, as in any other game.

### Pace

The session waits before each computer move, because the game never waits for the animations and a new one replaces the running one (`src/ui/game/use-show.ts`). Starting values, to be tuned by eye. They follow the lengths in `src/ui/game/show.ts`:

| After | Normal | Fast |
|---|---|---|
| The player ends their turn | 0.7 s | 0.3 s |
| A roll that is not 7 | 2.6 s | 1.6 s |
| A roll of 7 | 3.2 s | 2.4 s |
| Robber moved, card stolen, development card played | 2.8 s | 1.6 s |
| Longest Road or Largest Army changes hands | 2.8 s | 1.6 s |
| Anything built, bought or traded with the bank | 1.0 s | 0.4 s |
| A placement in the opening | 1.0 s | 0.5 s |

- The choice between Normal and Fast is in the game menu, only in computer games, and is remembered on the device.
- The opponent does nothing while the app is in the background, so the player misses no move. It goes on when the app is visible again. The played time stops as well. Today it keeps counting, and without a turn timer a game left in a pocket would show hours.
- When one action causes several things in the table, the longest wait counts. With reduced motion the Fast column is used.
- A tap on the board ends the current wait. The existing tap to skip works only for the player's own roll.
- It does not wait for an open menu or the rulebook, just as a human opponent would not.

## How it fits the code

### What exists already

| Need | What there is |
|---|---|
| Legal moves from what one player can see | `hintsFromView` in `src/engine/hints.ts` |
| A view without the other player's cards | `projectFor` and `projectEventFor` in `src/engine/project.ts` |
| Marking a seat as a computer player | `isBot` in the lobby seat schema (`src/protocol/lobby/lobby-types.ts`), so far unused |
| Playing a move for a seat, checked by the engine | `HostSession.runAction` |
| A safe move when nothing better is known | `forcedAction` in `src/session/turn-clock.ts` (made for the turn timer) |
| Saving, resuming, replays, summary, records | All work from the host's session |
| Trading only with the bank | `tradeMode: 'bankOnly'`, in both screen layouts |

### Where the parts go

```
src/bot/            new, pure like the engine: decides on a move, knows no session, clock or screen
src/session/        a computer seat inside HostSession: when to think, how long to wait, saving
src/stores/         starting a computer game, remembering the opponent and the pace
src/ui/             the third choice, the opponent window, small changes to existing screens
tools/sim/          thousands of games without a screen
```

- **`src/bot` is a new module** and may import only the engine, through its index. `session` may import only its types. This changes the boundaries in AGENTS.md section 3, which [ADR-012](../02-architecture/architecture-decisions/adr-012-computer-opponent.md) decides.
- **Why not in the engine:** [engine-overview](../03-game-engine/engine-overview.md) keeps strategy out of it, and the rules must not change when an opponent is tuned.
- **Why not a pretended second phone** (a `ClientSession` over the in-memory link): it would need a pairing, a rejoin after every resume and messages nobody reads. A seat inside the host's session needs none of that. The in-memory table stays a test tool, as D-051 says.
- **No hot-seat:** D-051 stays. One person still plays on one phone.
- **Loaded on demand:** the first download is at 246 of 250 KB. `src/app` therefore gives the session a loader (`SessionDeps.loadBot`) that fetches `src/bot` with `import()`. The file is precached, so it works offline.

### The interface of an opponent

```ts
type BotLevel = 'relaxed' | 'sharp';
/** The seat's own view, without the game's seed. */
type BotView = Omit<GameView, 'seed'>;

interface BotPlayer {
  /** Everything this seat may see of what happened, also in the player's turn. */
  notice(events: readonly GameEvent[], view: BotView): void;
  /** One action, or null when the game is not waiting for this seat. */
  decide(view: BotView): Action | null;
}

function createBot(level: BotLevel, seat: SeatId, random: () => number): BotPlayer;
```

`decide` returns one action at a time. After each action it looks at the game again, so nothing depends on a plan that is out of date. This replaces the interface sketched in [simulation-and-bots](../03-game-engine/simulation-and-bots.md): `getLegalActions` there takes the full state, which an opponent must not see.

### Fairness, enforced by code

1. The opponent gets the same view and events as a human client in its seat.
2. **The seed is removed.** It is part of every player's view, and the dice and the card deck can be worked out from it (T-18 in the [threat model](../11-security-and-reliability/threat-model.md)). **It is also in the `GAME_STARTED` event**, which `projectEventFor` passes on unchanged, so it is removed from what `notice` receives too.
3. Its random numbers come from its own generator, never from the game's. Otherwise a game with the same seed would play differently.
4. A test changes everything hidden (deck, the player's cards with the same count, seed, generator) and checks that the decision stays the same. What the seat has already seen happen must be identical in both cases, because the sharp opponent may remember that.
5. The dice are never bent, for or against anybody.

### The computer seat in the session

1. A new lobby function `addBot` fills the empty seat: name, colour that differs enough from the player's, `isBot: true`, connected, ready, the fixed player id of that opponent and a seat token nobody uses. The token keeps the saved-game check valid, so the save format does not change.
2. `HostSession` has one waiting timer for the opponent. It is set after every accepted action, after starting and after resuming, and is cleared on leaving.
3. When it fires: project the view, call `decide`, play the action with `runAction`. Then the next wait begins.
4. The opponent also acts in the player's turn when it must: it discards after a 7.
5. **It can never block the game.** If `decide` fails, returns something illegal or returns nothing while the game waits, the session plays `forcedAction` instead, **but only when the action is for the computer's own seat**. After a 7, `forcedAction` takes the first player in seating order who still owes cards, and that can be the person: used as it is, it would throw away the player's cards for them. A counter in the simulation must show that this never happens.
6. **Resume:** a computer seat never counts as absent, so the game goes straight to playing. The level is known from the player id.
7. **What the sharp opponent remembers** is not saved. After a resume it is built again: the saved moves are played through the engine from the start, and each event is shown to it as its own seat may see it. The replay code cannot be used for this, because `buildReplay` refuses a game without a winner. If a save has no moves, it starts without a memory.
8. `kick`, `linkPlayer` and reconnecting refuse a computer seat.
9. **It stays ready.** `updateConfig` sets every seat to not ready after a change of rules or map. Nobody could tick Ready for the computer, and Start would stay blocked for ever. A computer seat is left ready there.
10. **Its ids are reserved.** The fixed player ids and their levels are constants outside `src/bot` (in `session`), because the leaderboard, resuming and the lobby need them without loading the opponent. They never change once released: records and, later, achievements depend on them. A phone that joins with one of these ids is treated as a guest.
11. **Resuming loads the opponent first.** `HostSession.resume` marks everybody else absent and pauses, and the home screen then calls the others back. Neither happens for a computer game. If the opponent cannot be loaded, the save stays and a message says so.
12. **Updates of the app** behave as for every game: none is installed while a game is open, and a save from an older version of the rules is refused with the existing message.

### The lobby with a computer seat

| Part | With a computer opponent |
|---|---|
| Pairing codes, inviting, number of players | Not shown |
| Trading between players, turn timer | Not shown |
| Ready | Not needed: the player presses Start |
| Tapping the opponent's seat | Switches between Relaxed and Sharp. No renaming, colour, removing or "same player?" |
| The player takes the opponent's colour | The opponent moves to another colour that differs enough |
| Closing | No question: nobody is disconnected |
| Texts about "the others", here and when leaving a game | Wording for one person: the game is saved and can be resumed |

### Formats and versions

| Format | Change |
|---|---|
| Network protocol | None. A computer game sends nothing, and `isBot` is in the schema already |
| Saved games | None expected; to be proved by a test in BOT-M5 |
| Finished-game records | None. Each opponent has a fixed player id, kept as a constant |
| Rules version | None |

If a step finds that one of these must change after all, stop and ask the owner (AGENTS.md section 10).

## How the opponents think

Both use the same knowledge of the game. They differ in what they want.

### Shared knowledge

- **Worth of a place:** the ways to roll each number next to it, how rare each resource is on this board, whether it adds a resource or number the seat does not have, and its harbour.
- **Income:** expected cards of each resource per roll. In a game for two there are two rolls per round and both bring cards to both players.
- **Time to a goal:** the expected number of rolls until something can be paid, from the cards in hand, the income and the seat's own bank and harbour rates.
- **Goals:** a city here, a house there with the roads to it, a development card, Longest Road, Largest Army.
- **Way to 15:** 5 houses and 4 cities give 13 points. The last points need Longest Road, Largest Army (2 each) or victory point cards. Both opponents must know this, or they stop at 13 and can never win.
- **Piece limits:** a city gives its house back; roads run out.
- **Own maps:** separate islands, missing resources, no harbours, other supplies.

The basic score of a goal is its worth divided by the time it takes. The levels add their own terms and weights. All weights are in one file per level, so tuning does not touch the logic.

### Every decision

| Decision | `relaxed` | `sharp` |
|---|---|---|
| First two houses | A good place, picked at random among the best few | The best pair: income, all five resources, harbour, room to grow, and what is left for the player |
| First two roads | Towards open land | Towards the next place it wants, before the player gets there |
| Knight before the roll | Only when the robber stands on its own tile | When that gains more than keeping the card |
| What to build | What it can pay now, houses first | The goal with the best worth for its time; keeps cards for it |
| Trading with the bank | When it has far too many of one card | When it finishes the goal this turn, or avoids losing cards to a 7 |
| Roads | To open places; does not race | Races to places both want, cuts off, extends its longest road when it counts |
| Development cards | When nothing else can be built | By their chance of helping: army, points, position |
| Year of Plenty, Road Building | When they pay for something at once | When they finish a goal or win a race |
| The card that takes all of one resource | Rarely, a likely resource | When its count of the player's cards says it pays |
| Robber | Avoids the player's best tiles; prefers a tile that costs little | The tile that costs the player most, weighted by what they need, never its own |
| Discarding | Keeps a balanced hand | Keeps what the current goal needs |
| More than 9 cards in hand | Accepts the risk | Spends or trades before ending the turn when that costs little |
| The player is close to winning | Plays on as before | Blocks, takes awards back, robs harder |
| It is close to winning itself | From 11 points on it goes for the easiest last points | Works out the quickest way to 15 every turn |

**The relaxed opponent is gentle, not stupid.** It gets other goals, not random blunders, because senseless moves are not fun to watch. It has to win some games.

### What the sharp opponent remembers

In a game for two, dice, building, bank trades and every card stolen between the two are known to both. Only the cards the player discards after a 7 stay hidden. The sharp opponent therefore keeps a count of the player's likely cards, as an attentive person could. The relaxed one does not count.

### Looking ahead

The first version compares goals and tries the possible orders of trading and building **within its own turn**. It does not play out future turns. If it is still too weak after tuning, the next step is a small number of played-out futures with guessed hidden cards, within the time limit below. That is a separate decision after BOT-M8, not part of the first release.

## Stuck games

A 15-point game can reach a position in which **nobody can ever win**: no roads left, no free place, no cities to build and no cards to buy.

Measured on 2026-12-24 on a desktop PC, with a very simple player on both sides and the rules above: of 600 games, 593 were won. The other 7 were stopped after 400 turns. In one of them, at 13 and 14 points, neither side could place or buy anything any more. In the other six, one side could only still build cities and had not managed to. A better player should get stuck less often, but the position is real, and two people can reach it too.

- **How it is recognised:** no card is left to buy, and neither player could score another point even with unlimited resources. That means, for both: no house can be placed now or after building the roads that are left, no house can become a city, no unplayed card can bring a point, and neither award can still change hands or be won. The test must be on the safe side: it may miss a stuck game but never report one that can be won.
- The check is a function of its own in `tools/sim/` at first. If Q-34 leads to a rule, or the achievement for such a game is built, it moves into the engine.
- The simulation counts these games separately and saves how to repeat them. Games that only reach the turn limit are a different number.
- Whether the game should notice this and end is a question of rules for the owner ([Q-34](../12-project-management/open-questions.md)). Until then the player can leave the game, as now. The opponent goes on rolling and ending its turn, so nothing hangs.

## Finished games

- **Leaderboard:** games against the computer count, but apart from those with people: their own heading, one entry per opponent. The main rivalry on the home screen is always a person (D-105).
- **"Is this the same player?"** in the lobby (D-083) must never suggest a computer opponent.
- **Other phones:** two phones exchange only games both took part in, so computer games stay on the phone. A test keeps it that way.
- **Replays:** as for every game. The name shows which opponent it was. The storage setting deletes the oldest replays above a number, so games against the computer are counted apart: otherwise a few evenings alone would delete the replays of games with people. When the phone is full, they go first.
- **Unfinished games:** at most five are kept now. Computer games get a limit of their own of two, so that they never push out a game with a person.
- **Achievements** ([PF-12](../12-project-management/playtest-feedback.md#pf-12-achievements)) became the [badges](badges.md) (D-111); games against the computer earn only some of them; the finished record already shows such a game by the id of the opponent.

## Limits to keep

| What | Limit |
|---|---|
| One decision on a phone | 50 ms at most in 99 of 100 cases, no visible stutter |
| One decision on the desktop | 5 ms at most in 99 of 100 cases |
| The `src/bot` file, compressed | 20 KB |
| Growth of the first download, compressed | 2 KB (4 KB are left in the budget) |
| One simulated game with `sharp` on both sides, desktop | 0.5 s |

Basis: the simple player above needed about 20 ms per game of roughly 470 actions; the engine takes 0.03 ms for an action and 0.01 ms for a view with its legal moves. If a decision takes too long on a phone, it moves to a Web Worker.

## Steps

Each milestone ends with `lint`, `typecheck`, `test`, `check:docs` and `check:banned` passing, and with the documents it changed. The order matters: the opponents are proven in simulation before any screen is built.

### BOT-M0 Decisions and documents

1. ~~The owner answers Q-33 and Q-35.~~ Done (D-105). Q-34 can wait until BOT-M8.
2. Write the ADR (the next free number): the module `src/bot`, its boundaries, the computer seat inside `HostSession`, and why not a pretended second phone.
3. Update AGENTS.md section 3, [application-structure](../02-architecture/application-structure.md) and [session-abstraction](../02-architecture/session-abstraction.md).
4. Bring [simulation-and-bots](../03-game-engine/simulation-and-bots.md) in line: the interface above, and the opponents as a feature.
5. Add requirements for the feature to [requirements](../01-project-overview/requirements.md).

**Done when** the owner has approved the ADR and nothing in the documents contradicts this plan.

### BOT-M1 Module and simulation

1. Create `src/bot` with the types above and `createBot`.
2. Add it to `tools/lint/boundaries.js`: only the engine may be imported, and the rules against clocks and `Math.random` apply. Add a fixture that must fail.
3. Write `BotView` and the function that removes the seed, from the view and from the events.
4. Write a simple opponent as a measuring stick, for tests only: it builds the best thing it can pay.
5. Write the simulation in `tools/sim/`, run by Vitest with a configuration of its own, so that no new dependency is needed. Options: number of games, both opponents, first seed, rules, turn limit.
   A fixed list of **other rules** is part of every full run: 5, 10 and the highest points, a fixed starting hand, the robber anywhere (D-120), the same terrain apart and equal numbers touching (both off from their default, D-122), other harbour rates, few and many pieces and cards, a map of islands, one without harbours, and one that lacks a resource.
6. Play every seed twice with the sides swapped, so that luck and going first cancel out.
7. Report wins, wins by first seat, turns, points by source, awards changing hands, stuck games, forced moves, refused moves and time per decision.
8. Check the engine's invariants after every action in a smaller run that belongs to `npm test`.
9. Save seed, rules and moves of every failure, so that it can be repeated.
10. Write the fairness test.

**Done when** 10,000 games of the simple opponent run without a broken invariant or a refused move, the same seeds give the same report, the list of other rules runs without a failure, and the fairness test fails if the seed is put back in the view or in the events.

### BOT-M2 Shared knowledge

1. Worth of a place, income, time to a goal.
2. List of goals with their cost, including the roads to a place.
3. Best use of the cards in hand within one turn, bank and harbour trades included.
4. Ways to the last points.
5. Unit tests on small, hand-made positions for each part: harbours of every rate, no roads left, no houses left, an empty deck, an empty bank, a map of separate islands.

**Done when** the tests pass and the time to a goal agrees with simulated dice within 15% on a sample of positions.

### BOT-M3 The sharp opponent

1. Opening: both houses and both roads.
2. Choosing and keeping a goal; building and trading for it.
3. Robber, stealing and discarding.
4. The memory of the player's cards.
5. Development cards, each kind, and when to buy.
6. Longest Road and Largest Army: going for them, defending them, giving up.
7. Racing for places and cutting off.
8. The last points, and stopping a player who is about to win.
9. A test for each row of the decision table, with a position in which the right move is clear.
10. Tune the weights by simulation. Judge on seeds that were not used for tuning.

**Done when** it wins at least 85% of 2,000 games against the simple opponent, needs no forced move, and stays within the time limit on the desktop. (85% was not reached; the owner accepted 71% for now, D-107.)

### BOT-M4 The relaxed opponent

1. Its own weights and the simpler rules of the decision table.
2. The robber that avoids the player's best tiles.
3. The push for the last points from 11 on.
4. Tests that it differs: it robs the best tile rarely, does not cut off, and still finishes games.
5. Tune until `sharp` wins about 80% of the games between them.

**Done when** `sharp` wins 75% to 85% of 2,000 games against it (the uncertainty is about 2 points), and it wins at least one game in three against the simple opponent.

### BOT-M5 In the session

1. `addBot` in the lobby, with tests. Refuse `kick`, `linkPlayer` and reconnect for it. It stays ready after a change of rules; reserved ids are treated as guests.
2. `SessionDeps.loadBot` and its real version in `src/app`.
3. `HostSession`: create a computer game, the waiting timer, the safe move for its own seat only, clearing on leaving.
4. The rules of a computer game as one function. Refuse the options that are not offered.
5. Hold the opponent and the played time while the app is hidden, next to the existing code that saves then (`src/app/bootstrap.ts`).
6. Resume without waiting or calling back; rebuild the memory by playing the saved moves again.
7. A limit of two unfinished computer games, counted apart.
8. Tests with a false clock: a full game to the end; leaving and resuming in every phase (opening, before the roll, discarding, robber, in the middle of a turn); hidden and visible again; an opponent that fails on purpose, also while both players owe cards after a 7; a change of rules in the lobby, then Start.
9. A test that an older save without a computer seat still loads.
10. A repeatable opponent for the browser tests: fixed random numbers and no waiting.
11. **A rough way in for the owner**, in development builds only: a plain button that starts a game against either opponent on the finished game screen. The owner plays it before any new screen is built.

**Done when** all of these pass, no format in the table above has changed, and the owner has played a game and said whether the opponents feel right.

The rough buttons of step 11 have gone: the owner asked for the real screens at once, without a round of mockups, and for both on the live app (D-108).

### BOT-M6 Screens

1. Show the owner a mockup of the opponent window before building it, sideways and upright.
2. **Against the computer** in the Play window; the opponent window; remembering the choice.
3. Rules and map: the lobby with the opponent seated, with everything in the table above.
4. Game screen: Trade opens the bank at once (it does so already for `bankOnly`); a sign that this player is the computer; no reconnect.
5. Pace in the game menu; a tap ends the wait.
6. Check the pauses against the animations, on both boards and with reduced motion.
7. Resume card: name of the opponent, no calling back. Play again in the winner window. Leaving with the wording for one person.
8. A clear message if the opponent cannot be loaded.
9. All texts through `src/i18n`.
10. Browser tests: start, play some turns, leave, resume, change a rule and start, finish a prepared game, play again, offline; at 640 x 360 and 360 x 640.

**Done when** a game can be started in at most three taps from the home screen by somebody whose name is known, everything works offline, and the owner has seen pictures of each screen.

**As built (2026-12-25, D-108):** Play > Against the computer > Play. The windows are in `src/ui/opponent/` and are loaded on demand. Each opponent has a drawn portrait and a colour of its own: Relaxed turquoise, Sharp violet, both chosen to stand out from every tile (green did not: its roads vanished on the forest). With reduced motion the computer uses the Fast waits. Tried in browsers only. Not looked at by eye: the pauses on the flat board and with reduced motion, and whether Fast cuts an animation short.

### BOT-M7 Around the game

1. Leaderboard: a heading of its own, the main rivalry always a person, never suggested as the same player.
2. Replays: a limit of their own. Winner screen, summary and replays: check names, scores and texts such as "scan again".
3. Rulebook: a short chapter on playing against the computer. It says that the opponent sees neither your cards nor the dice to come.
4. README, the feature inventory and the texts that say 2 to 4 players are needed.
5. The trailer: [trailer-production](../13-assets-and-branding/trailer-production.md) does not allow the claim of playing against the computer until this is released.

**Done when** each place has been checked in the running app and has a test where it counts something.

**As built (2026-12-25):** steps 1 to 4. The leaderboard lists the computer under a heading of its own; replays against it have the same limit but count apart, and go first when the phone is full. Step 5 is left.

### BOT-M8 Tuning and release

1. Measure the size of the downloads and record it in [performance-budgets](../09-testing-and-quality/performance-budgets.md).
2. Measure decisions on the owner's phones.
3. The owner plays at least five games against each opponent and notes what feels wrong. Notes go to [playtest-feedback](../12-project-management/playtest-feedback.md).
4. For every strange move: take the replay, make a test of the position, correct it, and run the simulation again.
5. Repeat 3 and 4 until the owner is content.
6. Use `sharp` on both sides for the open question of balance for two ([Q-05](../12-project-management/open-questions.md)): wins of the first seat, length, stuck games.
7. Record the results, move the labels, write the decision-log entry, release.

**Done when** the owner says the relaxed game is relaxing and the sharp one is a contest. Goal for the sharp one: the owner wins about half of the games.

## What can go wrong

| Risk | What we do |
|---|---|
| It wins in simulation but is no fun | The owner plays from the end of BOT-M5 on, and the weights can be changed without touching the logic |
| It seems to cheat, because it is lucky or robs well | The fairness test, a line in the rulebook, replays with all cards open |
| The relaxed one feels dumb or never wins | Other goals instead of blunders; a lowest share of wins in BOT-M4 |
| Tuning fits only the simulated opponents | Judge on fresh seeds and against several opponents; people have the last word |
| The first download goes over its budget | Loaded on demand; size checked in BOT-M5 and BOT-M8 |
| A phone stutters while it thinks | Time limit, then a Web Worker |
| Games get stuck | Counted in every simulation; Q-34 |
| It strands on a map of the player's own | Such maps are part of the tests and simulations |

Tracked as [R-21](../12-project-management/risk-register.md).

## Later, if wanted

- Taking over for a player who has dropped out: needs a choice for the host, a handover when they return and a sign on every phone, and probably a new protocol version. A host who disconnects cannot be replaced, because the game runs on that phone.
- Computer players next to people, which needs answers to trade offers.
- Playing out future turns for a stronger opponent.
- A tutorial with a guided first game (Q-08).

## Related Documents

[simulation-and-bots](../03-game-engine/simulation-and-bots.md) · [two-player-rules](../03-game-engine/two-player-rules.md) · [session-abstraction](../02-architecture/session-abstraction.md) · [saved-games](saved-games.md) · [replays](replays.md) · [game-history-and-summary](game-history-and-summary.md) · [main-menu-and-settings](main-menu-and-settings.md)

## Open Questions

Q-34: games nobody can win. Names and the leaderboard are settled (D-105).
