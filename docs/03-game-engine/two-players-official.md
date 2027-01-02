# Published Rules for Two Players

> **Maturity:** In progress · **Area:** Game engine · **Phases:** 7 · **Last reviewed:** 2027-01-02

## Purpose

What `config.twoPlayer.neutralSeats` switches on: the publisher's own rules for two, used by Seas ([seas-rules](seas-rules.md)). Two players of the game without expansions keep the owner's rules ([two-player-rules](two-player-rules.md)). Code: `src/engine/duel/`. Open points are ruled in [expansion-rulings](expansion-rulings.md) (XR-12 to XR-15).

## Neutral colours

- Two colours that nobody plays take the two seat ids that are left over (`neutralsOf`). They are not in `seatOrder` or `seats`; only the board holds their pieces.
- Each begins with one settlement and no road, on a corner inside the main island that the scenario names.
- Whoever builds a road then places a road for one of them, free of charge, by the ordinary rules for that colour. Whoever builds a settlement places a settlement for one of them, or a road where no settlement fits. Where nothing fits, nothing is placed.
- They take no cards, are never robbed and hold no points. They can have the longest route; then nobody gets its points.

## Two rolls

A turn has two complete rolls, each with its cards, or its seven and robber. The second never shows the same number as the first. Cards such as the Knight may be played before either. In the state, the turn is in `PRE_ROLL` again after the first, with `turn.firstRoll` set.

## Trade tokens

- There are 20. Each player begins with 5.
- A settlement beside a desert brings 2, one at the coast 1, both 3; also in the opening.
- Once in a turn a player may give away a Knight they have played, for 2 tokens. That can cost them the largest army.
- Once in a turn, before a roll or after it, tokens pay for one of these: take two cards by chance from the other player and give two of the own choice back; or send the robber to the desert without taking a card. The price is 1, or 2 for who has more points than the other. Hidden points do not count.

## Actions, questions and events

| Action | Question it answers | Events |
|---|---|---|
| `PLACE_NEUTRAL` | `neutral` (`road` or `settlement`) | `NEUTRAL_PLACED` |
| `TOKEN_TRADE`, then `GIVE_BACK` | `giveBack` | `TOKENS_SPENT`, `CARDS_MOVED` (spectators do not see which) |
| `TOKEN_ROBBER` |  | `TOKENS_SPENT`, `ROBBER_SENT_HOME` |
| `RETIRE_KNIGHT` |  | `KNIGHT_RETIRED`, `TOKENS_GAINED`, `AWARD_CHANGED` |

`hints.duel` and `hints.neutralPlaces` tell the screens what is possible.

## Related documents

[two-player-rules](two-player-rules.md) · [seas-rules](seas-rules.md) · [expansion-rulings](expansion-rulings.md)
