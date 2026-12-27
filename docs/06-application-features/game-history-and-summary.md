# Game History and Summary

> **Maturity:** Planning baseline v0.1 · **Area:** Features · **Phases:** 4, 6 · **Last reviewed:** 2026-12-20

## Purpose

The in-game activity log, dice history and end-of-game summary (REQ-UI-07, REQ-ENG-11).

## As built (D-073, stage 6 of the interface rebuild; pages redrawn by D-075, three added by D-115 and D-116)

When somebody wins, the host sends everybody the same numbers once (`GAME_SUMMARY`, [message-protocol](../04-networking/message-protocol.md)). Nothing hidden is sent before that; the public totals are ([below](#statistics-during-the-game-d-110)). Two screens show them, and both stay available when the host leaves or the connection drops.

**Winner screen** (`WonDialog`): the cup between its laurels on a golden ribbon with "X wins!", everybody's points as tiles, a note when hidden victory points decided it, up to three highlights (such as Luckiest, Most robbed, Best trader), "See summary", "Home", and a cross that goes back to the board. What the game brought this player in badges stands there as well ([badges](badges.md)).

**Summary** (`SummaryDialog`): ten pages, one subject each. Their buttons hang at the left like the resource tokens of the game, in two columns on a low screen; a swipe or the arrow keys turn them too. Held upright, they are two rows at the bottom. Each page fits 640 x 360 and 360 x 640 without scrolling (`tests/e2e/summary.spec.ts`, two to four players).

| Page | Content |
|---|---|
| Points | One row per player with what each point came from; number of turns and length of the game |
| Race | Points turn by turn, a line per player; the names and final points beside it |
| Dice | Histogram of 2 to 12, the 7 in red, a dashed line at the average; for everybody or one player, with their number of sevens |
| Cards | Received from the dice, by resource, and how many more or fewer than the places bring on average (luck) |
| Robber | For one player: cards missed on blocked tiles, by resource and by who put the robber there; cards stolen, by whom, a 7 apart from a Knight; cards discarded, and on how many sevens |
| Dev cards | Every card bought, equal ones together: used, worth a point, or never used |
| Builds | Roads, settlements and cities |
| Trading | The players as places with a line between each two, wider the more they traded, dashed when they never did. Beside it, for each player: trades with the bank and the cards one card cost on average; offers made, and how often they said yes and no to offers of others. A game that trades with the bank only (such as against the computer) shows the bank alone, with the cards given |
| Moments | Six tiles, each with whose it was: the roll that brought one player the most cards (the first of equal ones), the longest road and the most Knights with how often their award was won, the biggest lead and how often the lead changed, the cards from Monopoly and Year of Plenty, and what the bank ran out of. Players who are level share a tile. What did not happen is faint and says so |
| Time | How long each player took (D-116): one bar on the same scale for everybody, striped before the roll and plain after it, with both times, the total, the average and the longest turn. The shortest and the longest average get a title ("Swift sails", "Deep thinker"), nobody when two are level to the second. The opening is not counted in. Against the computer only the person's own times. A game begun before the app kept the time has no such page |

The lead is taken from the points at the end of each turn, hidden ones included, as on the page Race; being level does not change the lead.

Counted but not shown, to keep the pages easy to read: who lost cards to Monopoly, and the time the opening took.

Where a kind of card was hidden during the game (stolen or discarded by somebody else), only the count is shown. The numbers come from `src/engine/stats.ts` and the sums for the screens from `src/ui/game/summary.ts`, `moments.ts` and `times.ts`. The names of the pages and the texts of the last three are in `src/i18n/summary-en.ts`, which is fetched with the summary.

Not built: Play again, Save record, copying the seed, and statistics for a game that ended early. The sections below are the original plan; where they differ, this one is right.

## Statistics during the game (D-110)

The data and the page are built (no recorded device test). `GameSession.stats` holds a `LiveStats` on every phone from the start of the game, also against the computer, and keeps it after the end. The host makes it with `liveStats` (`src/engine/stats.ts`) from the log it keeps for the summary, and sends it as `GAME_STATS` when a total has changed, after a rejoin and after a resync ([message-protocol](../04-networking/message-protocol.md)). The log is saved with the game, so the totals go on after it is opened again.

| Field | Content | Why everybody may know it |
|---|---|---|
| `turns` | Number of the current turn; 0 in the opening | On the screen |
| `rolls` | How often each total from 2 to 12 was rolled, all players together | Dice are open |
| `cards` | Cards the dice brought, without the opening | Dice and board are open |
| `expected` | What the places bring on average over the same rolls, without the robber's tile, one decimal | From the board |
| `blocked` | Cards missed because the robber stood on the tile, whoever put it there | From the board and the dice |
| `stolen`, `stole` | Cards lost to and taken from others with the robber | Everybody sees who takes from whom, only not which card |
| `discarded` | Cards given up on sevens | The number is announced |
| `trades`, `bankTrades` | Finished trades with players, and with the bank | Open |

- Never in it: kinds of cards, bought development cards, points. A property test keeps the same count from public events alone and gets the same totals.
- `blocked` does not look at the bank: a card counts as blocked even when the bank could not have paid it. The summary counts the same way.
- The log notes a blocked card only once somebody has moved the robber. Nothing is missed before that: every map has a desert, and the robber starts there (tested).

### The page (as built)

"Statistics" in the game menu (`src/ui/game/StatsPage.tsx`), readable at any time, also after the end, and live while it is open.

- **Rolls so far:** a bar for each total from 2 to 12 with its count, a dashed line for the average of that many rolls, and the number of rolls. 6 and 8 are red and every number has its pips, as on the tokens. The chart is the one of the summary.
- **Players:** a table with one column each, your own first. Rows: cards from dice (with the difference to the average), blocked by the robber (what the player would have received), stolen from them, stolen by them, thrown away after a 7, trades with players (not in games that trade with the bank only), trades with the bank.
- Before the first roll the page only says that no dice have been rolled.
- While the dice are moving on screen the page keeps the totals from before the roll.
- A phone held upright shows the table under the chart, one held sideways beside it.

## Leaderboard (as built, D-081)

Who has won the most, over all games ever finished together. Reached from Home and from the running score on the winner screen; "Back" returns to where it was opened. Built from the finished games on the device ([persistence-overview](../08-storage-and-data/persistence-overview.md)) by `src/ui/leaderboard/count.ts`.

| Part | Content |
|---|---|
| Opponents | One entry per set of people. The one with the most games is on top, the others below it, folded, by their latest game. A game of three is not part of a score between two of them |
| Score | Wins of each player, large, the leader in gold |
| Facts | Games played, who has won the latest games in a row, the most wins in a row (the later one when equal) |
| Totals | Per player: average points, best score, longest road, cards stolen with the robber, sevens rolled, and luck (cards from the dice minus what the places bring on average) |
| Last games | Winner, date, length and points; five at first, all on request |

Rules:

- **Every finished game counts, whatever its rules or map** (owner's decision). The rules are stored with each game, so filters can come later. A game that was not finished never counts.
- Players are matched by their random player id. The latest name is shown, for yourself the one on Home.
- **Guests:** a game with a player who has no id is kept on the device but not counted, because two guests with the same name cannot be told apart. This only happens when a phone's storage had not answered yet, or for a second window of the same browser.
- Winner screen: the running score with the game just won, in one line such as "Ann 8 : 5 Bo". On a phone held sideways it is beside the buttons.

## Activity log (as built, D-109)

Opened from the menu. It shows the events the session keeps for this seat (at most 200, already redacted), as pictures. Code: `src/ui/game/log-rows.ts` turns events into rows, `EventLog.tsx` draws them.

- Newest first, grouped by turn. A heading with the player's marker, name and the turn number stays in sight while its rows scroll. What came before the first turn is under "Start"; rows of a turn whose start is no longer kept are under "Earlier". The rows of one event (one per player who received cards) stay in seat order.
- One row per event: who did it, then pictures, with a few words only where a picture alone is unclear.

| Event | Pictures |
|---|---|
| Roll | Both dice and the total |
| Cards received, starting cards | Resource pictures with "+" and a number, one row per player |
| Discard | Who owes how many; then the cards with a minus |
| Building, opening placement | Road, house or city |
| Development card | Bought: the card, face down for everybody but the buyer. Played: its sign and name, with what Year of Plenty or Monopoly brought and from whom |
| Robber | Where it went (resource and number of the tile, or desert); a theft as the card, then victim, arrow, thief |
| Trades | Cards given, trade sign, cards received; "Bank" marks a bank trade |
| Offers, answers, withdrawals, bank shortage, game start, an award lost | Small and muted |
| Award, win | Laurel with the award and its size; cup with the score |

- A card that the event hides from this player is a face-down card with the count.
- "Turn ended" has no row and "turn began" is the heading.
- Every row carries the full sentence as text for screen readers; the pictures are hidden from them.

Not built: filters, and highlighting a place on the board by tapping an entry.

## Dice history

A compact histogram of rolls 2 to 12 against the expected distribution, plus the last 10 rolls. Available during the game (scoreboard sheet) and in the summary. (As built: in the [statistics](#statistics-during-the-game-d-110), with counts from the host; no list of the last rolls.) It is computed from `DICE_ROLLED` events, so late joiners see the history from the snapshot's included roll counts.

## End-of-game summary

Shown to everyone when the engine emits `GAME_WON`:

| Section | Content |
|---|---|
| Winner banner | Name, colour/shape, final VP, short flourish (respects reduced motion) |
| Scores | Table of seats with VP breakdown: settlements, cities, Longest Road, Largest Army, hidden VP cards **revealed** |
| Timeline | Turn-by-turn VP chart per seat (line chart), key moments (awards changing hands) |
| Stats | Game length (turns, wall-clock time from the host), resources produced per seat, trades made, robber hits, biggest hand, dice histogram |
| Seed | Board seed with a "copy" button and "Play this board again" (host) |
| Actions | **Play again** (host returns to lobby with the same players), **Save record**, **Back to menu** |

Statistics are derived from the **action log and events**, not from live counters, which keeps the engine small (a stats module in `src/engine/replay` computes them).

## Replays

Built (D-096 to D-098): finished games can be watched again, see [replays](replays.md).

## Edge cases

| Case | Behaviour |
|---|---|
| A client joined mid-game after rejoin | Receives log from the snapshot (last 50 entries) |
| Host leaves right at game end | Clients keep the summary they have (it is in memory); no further updates |
| Win by hidden VP | Reveal animation, then the summary |
| Game aborted | No winner; summary offered as "Game ended early" with stats so far |

## Related Documents

[scoring-and-victory](../03-game-engine/scoring-and-victory.md) · [actions-and-events](../03-game-engine/actions-and-events.md) · [saved-games](saved-games.md)
