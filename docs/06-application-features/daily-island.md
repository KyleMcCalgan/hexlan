# The Daily Island

> **Maturity:** Built, checked in tests, simulated games and browsers only · **Area:** Features · **Phases:** after S1 · **Last reviewed:** 2026-12-31

## Purpose

How the daily island and the Play window around it work. The decisions are [D-127, D-128 and D-129](../12-project-management/decision-log.md). It is a short game against the computer ([playing-against-the-computer](playing-against-the-computer.md)) on an island that is the same for everybody on one day.

## What a day brings

- Everything follows from the date (`src/session/daily.ts`): the island, who goes first, the opponent, the rule of the day and the seed of the game. No phone asks anybody. **What a date gives never changes once released**; a change is a new edition, from a day nobody has played yet. The first one had no shapes and holds for days before 2027-01-01. A test holds fixed dates against it.
- First to 10 points. **Relaxed** or **Sharp**, each as likely, **random every day** and not harder through the week (owner).
- The usual island has a rule of the day on seven days in eight, another shape on every second day, and the tiny and the big island never. "Rich and poor" comes twice as often as each of the others:

| Rule of the day | What is different |
|---|---|
| Small hands | With more than 6 cards, a 7 takes half |
| Poor harbours | 4:1, or 3:1 for one kind |
| Rich harbours | 2:1, or 1:1 for one kind |
| Free Robber | It may go to anybody, from the start |
| Head start | Both begin with 8 cards |
| Rich and poor | A lot of one resource, only a little of another. The rules are the usual ones: of a hundred islands the date takes the one where the resource it has drawn is scarcest beside another |
| Fog | Tiles are hidden until somebody builds beside them ([fog](../03-game-engine/fog.md), D-129). From 2027-01-05 |
| Deep fog | Their numbers are hidden too. From 2027-01-05 |

- **Fog** takes two of six days that had the usual rules, which is about one day in six, and never the tiny or the big island. It starts on **2027-01-05** (`FOG_FROM`), so that no day already played changes; **the release has to be out before that day, or the date has to move**. The picture in the Play window shows the clouds and not what is below.
- The app does not call a day easy or hard: in simulated games the rules of the day did not make it reliably harder for one side. It names the opponent and the rule.
- **The dice are part of the day.** The numbers are the same on every try as long as as many random things happen before them, so a second try can profit from the first. This follows from the same island for everybody, and is on purpose.

## Shapes

`src/session/daily-maps.ts` holds eleven maps like those of the [map editor](map-editor.md): only the land and the places of the harbours, so that terrain and numbers are new every time. They are dealt like a shuffled deck of twelve days: nine shapes once each, the usual island twice, and one rare island, tiny and big in turn.

| Shape | Tiles | |
|---|---|---|
| The Ring | 18 | A lake in the middle |
| The Long Island | 19 | Three rows |
| The Bay | 21 | A horseshoe around the water |
| The Hourglass | 19 | Two halves, joined by one tile |
| The Twins | 20 | Two islands; nobody can cross |
| The Star | 13 | Six points |
| The Triangle | 21 | |
| Two Lakes | 22 | |
| The Ridge | 18 | A slanting row of steps |
| The Tiny Island | 10 | Rare |
| The Great Island | 37 | Rare; brings more cards and pieces |

A shape of its own is drawn in the button of the Play window, and its name stands there and in what is shared. Like any map, it can be kept with **Save this map** during the game.

## Simulated games

`SIM_RULES=daily npm run sim` plays every shape and every rule of the day. On 2026-12-31, 240 games each (160 Sharp against Sharp, 80 Sharp against Relaxed), 4,320 in all: **every game was won by somebody**, none got stuck.

- Between equal opponents the one that goes first won 41% to 59% on every shape, which is within or close to what chance does in so few games.
- Sharp beats Relaxed as often on a shape (73% to 79%) as on the usual island (73%), so no shape turns the opponents around.
- Both players together need about 56 turns on the usual island, 50 on the big one, 66 on the star and 76 on the tiny one, where there is little room. The limits for the third star follow this.

## Stars

One for finishing, two for a win, three for a win within so many own turns: 28 on the usual island, from 25 on the big one to 37 on the tiny one; 7 more with small hands, 2 more with poor harbours, 1 more when rich and poor, 1 less with rich harbours, 6 less with a head start, 2 more in fog and 6 more in deep fog. This is about what Sharp needs in half of its wins (simulated games). The best finished try counts.

## Tries and streaks

- A day can be played **as often as one likes** (owner). The number of tries is always shown, and "Won on try 2" once it is won.
- A try counts **from its start**, also when it is given up. "Start again" replaces the unfinished try, so that it does not push out another unfinished game (only two against the computer are kept).
- Two streaks (owner): **days played** in a row, with at least one finished game, and **days won** in a row, by any try. A loss ends only the second. Today ends nothing before it is over; a missed day ends both.
- Days are by the phone's own calendar. A game that is finished after midnight counts for the day it was begun. "Try again" after midnight becomes "Today's island".
- **Share** sends a few lines: date, stars, points, turns, try and both streaks. Nothing is sent by itself.

## The Play window

One page in two groups, side by side on every screen that is wider than high (the owner's choice "B" of four sketches): **On your own** with the daily island and Against the computer, **Together** with Host, Join and, where it is offered, Play online. The name is a small label with "Change"; the field shows when there is no name yet. With a room code in the link, Together comes first. Nothing scrolls from 360 x 640 up.

## Where it is kept

One entry `daily:<date>` a day in the store `settings`, with the ids of that day's games in their order ([persistence-overview](../08-storage-and-data/persistence-overview.md)). How they went is in their `GameRecord`s; streaks and stars are counted from those and stored nowhere. The network protocol, saved games and the version of the database are unchanged. The games count for the leaderboard, the badges and the replays like any other against the computer.

## Code and tests

`src/session/daily.ts` (what a day brings), `src/session/daily-maps.ts`, `src/stores/daily-store.ts` and `daily-count.ts`, `src/ui/daily/`. Tests: `tests/session/daily.test.ts`, `tests/stores/daily.test.ts`, `tests/e2e/daily.spec.ts`.

**Not tested on a phone yet:** the share sheet, and a day that changes while the app is open.

## Related Documents

[playing-against-the-computer](playing-against-the-computer.md) · [main-menu-and-settings](main-menu-and-settings.md) · [persistence-overview](../08-storage-and-data/persistence-overview.md) · [playtest-feedback](../12-project-management/playtest-feedback.md)
