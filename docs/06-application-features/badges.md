# Badges

> **Maturity:** Built, checked in tests and browsers only · **Area:** Features · **Phases:** after S1 · **Last reviewed:** 2026-12-28

## Purpose

What badges there are, what each takes, where they show, and how they are counted. The decision is [D-111](../12-project-management/decision-log.md), the architecture [ADR-013](../02-architecture/architecture-decisions/adr-013-badges.md). No device test is recorded.

## The rules of the badges

- 29 badges, each in up to four grades: **Timber, Stone, Gold, Starlight**. One to four dots on the token say which, never the colour alone.
- A badge never goes down. It can be earned again and again, and the number counts **only the grade shown**: it starts anew when the badge goes up.
- Every repeat lays a road round the tile, six roads give a settlement, and later settlements become cities.
- **Only games finished since the badges came count.** They are known by the `badges` part of their record.
- Nothing earned is stored. Badges are counted from the finished games each time one is added or corrected, so a corrected game corrects the badges. The one exception is When Sheep Fly, which goes by a stored best score ([ADR-015](../02-architecture/architecture-decisions/adr-015-a-badge-from-the-hidden-game.md)).
- A game counts when it is played with the normal supplies to at least 15 points for two players, or 10 for three or four. Other games count only for Island Maker, Hotspot Hero and Old Rivals.
- **Against the computer** only Lucky Seven?, Dice Owe Me, Harvest Festival, Long Way Home, City Planner, At Ease, General and Outsmarted can be earned. Such a game neither helps nor breaks a run of games.
- Nothing may reward playing badly for long: trades and refused offers count once per turn, a trade that only hands cards back counts for nothing, and only finished games count.

## The badges

Bars are Timber / Stone / Gold / Starlight. The second column of bars is for games of three or four, where everybody has about half the turns; Should Have Spent It keeps its bars there, because everybody's sevens cost cards; "same" means no difference.

| Badge | You... | Two players | Three or four |
|---|---|---|---|
| **Luck** | | | |
| Lucky Seven? | roll that many sevens in a game | 8 / 10 / 12 / 14 | 4 / 5 / 7 / 9 |
| Dice Owe Me | get that many cards fewer than your spots should pay | 5 / 10 / 15 / 25 | 4 / 7 / 11 / 18 |
| Against the Odds | win while that many cards short | 3 / 6 / 10 / 15 | 2 / 4 / 7 / 11 |
| Harvest Festival | get that many cards from one roll | 6 / 7 / 8 / 9 | 5 / 6 / 7 / 8 |
| **The robber** | | | |
| Light Fingers | steal that many cards | 12 / 15 / 18 / 22 | 5 / 7 / 9 / 12 |
| Robber's Favourite | miss that many cards to the robber's block | 10 / 15 / 20 / 30 | 5 / 8 / 12 / 18 |
| Should Have Spent It | give up that many cards on sevens | 10 / 15 / 20 / 30 | same |
| At Ease, General | play that many knights | 4 / 6 / 8 / 10 | 3 / 4 / 5 / 7 |
| **Trading** | | | |
| It's Only Four Sheep | trade four for one with the bank that often | 5 / 8 / 12 / 16 | 3 / 5 / 7 / 10 |
| Let's Make a Deal | trade with other players on that many turns | 2 / 4 / 6 / 9 | same |
| No Takers | have an offer refused by everybody on that many turns | 3 / 5 / 8 / – | 2 / 4 / 6 / – |
| **Building** | | | |
| Long Way Home | end with a longest road of that length | 8 / 10 / 12 / 15 | 7 / 9 / 11 / 15 |
| City Planner | end with 3 cities / 4 / 4 and 3 settlements / 4 and 5 | as described | 2 cities / 3 / 4 / 4 and 2 |
| Mine Now | take Longest Road or Largest Army off somebody that often | 1 / 2 / 3 / 4 | same |
| Island Maker | host finished games on that many maps you drew | 1 / 3 / 8 / 15 | same |
| **Winning, and nearly winning** | | | |
| King of the Hill | win that many games | 1 / 10 / 30 / 75 | same |
| On a Roll | win that many in a row | 2 / 3 / 5 / 8 | same |
| Up My Sleeve | win with that many hidden point cards | 2 / 3 / 4 / 5 | 1 / 2 / 3 / 4 |
| Back From the Dead | win after trailing by that much at half time | 1 / 2 / 3 / 4 | same |
| Home Before Supper | win within that many turns of your own | 36 / 31 / 28 / 23 | 22 / 19 / 16 / 13 |
| Landslide | win with twice everybody else's points (Gold only) | – / – / × 2 / – | same |
| Photo Finish | the whole table finishes within that many points | 3 / 2 / 1 / – | same |
| One Turn Away | lose by one point that often | 1 / 5 / 15 / 30 | same |
| **Around the table** | | | |
| Hotspot Hero | host that many finished games | 1 / 10 / 30 / 75 | same |
| Quick Hands | finish that many games in a row, with the timer on, without it running out | 1 / 3 / 7 / 15 | same |
| Old Rivals | finish that many games with the same people | 5 / 25 / 75 / 150 | same |
| Outsmarted | beat the Sharp computer that often | 1 / 5 / 15 / 40 | same |
| Nobody's Island | reach a game nobody can win (secret, cannot be earned yet) | – | – |
| When Sheep Fly | reach that many points in the [hidden game](secret-game.md) (secret, also for everybody else once earned) | 10 / 25 / 50 / 100 | same |

**Where the numbers come from.** The bars for two were set with the odds of the dice and 361 simulated games between the computer opponents under the standard rules for two (2026-12-27); a Timber should come every few games and a Starlight about once in a hundred or less. The computers do not trade with each other, so the trading bars are guesses. In a rough simulation of 16 to 95 games per setting for three and four, no bar was far off, but Landslide came in many of the computers' wins; watch it in real games. Long Way Home ends at 15 because the owner wants it so: it is every road a player has. A released bar should stay: moving it changes what people have earned.

## Where they show

| Place | What |
|---|---|
| Badge page (from the home screen) | An island of joined tiles, one per badge. What is not earned is an old chart that says what it takes; Nobody's Island and When Sheep Fly are secret, and the second gives a hint. A tap opens the badge: joke, grades, bars, progress, and the choice to show it beside your name |
| Lobby | Up to three badges under each name; a tap shows them larger with name and grade. Until a player picks, the hardest three. When Sheep Fly of somebody else is a question mark named "A secret" (`src/ui/badges/hidden.ts`) |
| Winner screen | What the game brought: the best one large, new and better before repeats. A repeated Timber stays a small line |
| Starlight | A scene of its own with sound on the earner's screen, about five seconds, a tap skips it. The other phones show a small banner. When Sheep Fly has neither: its badge appears at the end of the run |

Badges that add up over time (wins, hosting, rivals and so on) show after a game only when they are new or better.

## How it works

1. During the game the host folds every action into a `BadgeLog` (`src/engine/badge-notes.ts`): what the record lacks, such as turns with a trade, awards taken, and a clock that ran out. It is saved with an unfinished game (format 3).
2. At the end it becomes `record.badges`. The record goes to every phone, as before.
3. `src/badges` counts: `shelfOf` gives every badge of a player, `earnedIn` what one game brought, `hardest` the three to show.
4. `src/stores/connect-badges.ts` counts again whenever the games, the player's id or the best flight change, and tells the lobby what to show. The code is fetched after the start, so that the app opens as fast as before.
5. A Starlight badge is told to the others with `BADGE_EARNED` and `BADGE_NEWS` ([message-protocol](../04-networking/message-protocol.md)).
6. A fault while drawing a badge in the lobby or on the winner screen leaves out the badge and nothing else (`Harmless` in `src/ui/badges/on-demand.tsx`).

**Known limits**

- **Nobody's Island cannot be earned yet.** The game cannot notice that nobody can win ([Q-34](../12-project-management/open-questions.md)), and such a game leaves no record.
- Island Maker counts maps on the host's own phone: a map you drew and somebody else hosts does not count.
- A game that was saved before the badges came counts for none, even when it ends later.
- A changed app can claim any badge. Badges are for show.

## The artwork

Drawn in code (`src/ui/badges/art/`), no image files, original. Every badge is an island tile with a small scene; the frame is the material of the grade, and the light goes from a grey morning over noon and sunset to a starry night. Movement stops with reduced motion. The approved mockup is [prototypes/badges](../../prototypes/badges/index.html).

## Related Documents

[game-history-and-summary](game-history-and-summary.md) · [lobby-and-player-setup](lobby-and-player-setup.md) · [main-menu-and-settings](main-menu-and-settings.md) · [secret-game](secret-game.md) · [ADR-013](../02-architecture/architecture-decisions/adr-013-badges.md) · [ADR-015](../02-architecture/architecture-decisions/adr-015-a-badge-from-the-hidden-game.md)
