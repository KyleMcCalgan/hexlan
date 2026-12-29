# The Hidden Game

> **Maturity:** Built, checked in tests and browsers only · **Area:** Features · **Phases:** after S1 · **Last reviewed:** 2026-12-28

## Purpose

How the hidden game "When Sheep Fly" is found, played and rewarded. The decision is [D-123](../12-project-management/decision-log.md), the architecture [ADR-015](../02-architecture/architecture-decisions/adr-015-a-badge-from-the-hidden-game.md). The owner puts a one-tap flying game into every app; it should be hard to stumble upon and possible to work out.

## The way in

The two dice on the title of the home screen can be tapped, and roll. A sum of seven opens the game; any other sum does nothing. The rolls are random, but the sixth in a row is always a seven. Nothing on the screen says that the dice can be tapped. They are therefore visible on every size of phone, also with a game to go on with.

**The hint** is on the badge page: a secret tile with two dice that add up to seven and somebody's shadow, and the line "Seven opens more than one door."

## The game

- A tap lifts the flier, and it falls by itself. Every column of island tiles passed is a point; a column or the sea ends the run.
- Three fliers, picked on the start picture and remembered: a sheep on wings of resource cards with a scarf in the player's own colour, a gull with a stolen card, and the Robber. They fly alike. The gates are always columns of tiles; only the scenery far behind differs.
- The score is a number token of the board, with 6 and 8 in red. The gaps get narrower and the flight a little faster until about 60 points, and then stay as they are.
- Upright and sideways. The gaps are the same; sideways one sees further ahead.
- When the app goes into the background, the run waits for a tap. When the phone is turned during a run, the run waits until it is turned back, because the gates would stand elsewhere.
- Points count when they are made, also when a run is left.
- Sounds are the app's own. No new ones were added, because their budget is full.

## The badge

| Grade | Points in one run | Sky from there on |
|---|---|---|
| (none) | 0 | Grey morning |
| Timber | 10 | Noon |
| Stone | 25 | Sunset |
| Gold | 50 | Starry night |
| Starlight | 100 | Falling stars |

Its picture shows who flew the best run. **Other players never learn what it is:** their phones show a question mark in the frame of the grade. The bars were chosen without play tests; the owner's playtest decides whether they stay ([playtest-feedback](../12-project-management/playtest-feedback.md)).

## How it works

1. `src/ui/flight/roll.ts` and `LogoDice.tsx` are the dice, the only part that is loaded at the start.
2. `FlightGame.tsx` is the page around the game, and `flight.ts` its clock and phases. Both are loaded with the first roll.
3. `world.ts` is the pure world: 120 fixed steps a second and a seeded random source, so a run does not depend on the speed of the screen.
4. `draw.ts` and the files it uses draw it on a canvas. The figures are SVG text in `sprites.ts`, which the badge uses too.
5. `useFlightStore` keeps the best score in the store `settings` under the key `flight`.
6. `src/ui/badges/hidden.ts` is the one place that hides the badge from other players.

## Related Documents

[badges](badges.md) · [main-menu-and-settings](main-menu-and-settings.md) · [ADR-015](../02-architecture/architecture-decisions/adr-015-a-badge-from-the-hidden-game.md)
