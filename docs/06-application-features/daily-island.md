# The Daily Island

> **Maturity:** Built, checked in tests, simulated games and browsers only · **Area:** Features · **Phases:** after S1 · **Last reviewed:** 2026-12-31

## Purpose

How the daily island and the Play window around it work. The decision is [D-127](../12-project-management/decision-log.md). It is a short game against the computer ([playing-against-the-computer](playing-against-the-computer.md)) on an island that is the same for everybody on one day.

## What a day brings

- Everything follows from the date (`src/session/daily.ts`): the island, who goes first, the opponent, the rule of the day and the seed of the game. No phone asks anybody. **What a date gives never changes once released**; a change is a new `EDITION`, from a day nobody has played yet. A test holds fixed dates against it.
- First to 10 points. **Relaxed** or **Sharp**, each as likely, **random every day** and not harder through the week (owner).
- Three days in eight have the usual rules. The others have one of these, each as likely:

| Rule of the day | What is different |
|---|---|
| Small hands | With more than 6 cards, a 7 takes half |
| Poor harbours | 4:1, or 3:1 for one kind |
| Rich harbours | 2:1, or 1:1 for one kind |
| Free Robber | It may go to anybody, from the start |
| Head start | Both begin with 8 cards |

- The app does not call a day easy or hard: in simulated games the rules of the day did not make it reliably harder for one side. It names the opponent and the rule.
- **The dice are part of the day.** The numbers are the same on every try as long as as many random things happen before them, so a second try can profit from the first. This follows from the same island for everybody, and is on purpose.

## Stars

One for finishing, two for a win, three for a win within so many own turns: 28 on usual days, 35 with small hands, 30 with poor harbours, 27 with rich ones, 28 with the free Robber, 22 with a head start. Each is what Sharp needs in half of its wins (610 simulated games). The best finished try counts.

## Tries and streaks

- A day can be played **as often as one likes** (owner). The number of tries is always shown, and "Won on try 2" once it is won.
- A try counts **from its start**, also when it is given up. "Start again" replaces the unfinished try, so that it does not push out another unfinished game (only two against the computer are kept).
- Two streaks (owner): **days played** in a row, with at least one finished game, and **days won** in a row, by any try. A loss ends only the second. Today ends nothing before it is over; a missed day ends both.
- Days are by the phone's own calendar. A game that is finished after midnight counts for the day it was begun. "Try again" after midnight becomes "Today's island".
- **Share** sends a few lines: date, stars, points, turns, try and both streaks. Nothing is sent by itself.

## The Play window

One page in two groups (the owner's choice "B" of four sketches): **On your own** with the daily island and Against the computer, **Together** with Host, Join and, where it is offered, Play online. The name is a small label with "Change"; the field shows when there is no name yet. With a room code in the link, Together comes first. Held sideways the groups stand side by side. Nothing scrolls from 360 x 640 up.

## Where it is kept

One entry `daily:<date>` a day in the store `settings`, with the ids of that day's games in their order ([persistence-overview](../08-storage-and-data/persistence-overview.md)). How they went is in their `GameRecord`s; streaks and stars are counted from those and stored nowhere. The network protocol, saved games and the version of the database are unchanged. The games count for the leaderboard, the badges and the replays like any other against the computer.

## Code and tests

`src/session/daily.ts` (what a day brings), `src/stores/daily-store.ts` and `daily-count.ts`, `src/ui/daily/`. Tests: `tests/session/daily.test.ts`, `tests/stores/daily.test.ts`, `tests/e2e/daily.spec.ts`.

**Not tested on a phone yet:** the share sheet, and a day that changes while the app is open.

## Related Documents

[playing-against-the-computer](playing-against-the-computer.md) · [main-menu-and-settings](main-menu-and-settings.md) · [persistence-overview](../08-storage-and-data/persistence-overview.md) · [playtest-feedback](../12-project-management/playtest-feedback.md)
