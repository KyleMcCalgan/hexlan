# Development Cards

> **Maturity:** Planning baseline v0.1 · **Area:** Engine · **Phases:** 3, 4 · **Last reviewed:** 2026-12-20

## Purpose

Specify the deck, buying, playing restrictions and each card's effect.

## Deck

25 cards: 14 knight, 5 victory point, 2 road building, 2 year of plenty, 2 monopoly. Shuffled at game creation with the game PRNG; stored in `state.devDeck` (top = last element). **Secret**: only the count is public ([game-state](game-state.md)). User-facing card names are the standard names: Knight, Victory Point, Road Building, Year of Plenty, Monopoly ([terminology](../01-project-overview/terminology.md#ui-names), D-052).

## Buying (`BUY_DEV_CARD`)

Active seat, `MAIN`, pays ore + wool + grain; deck not empty (`DEV_DECK_EMPTY`). The card is appended to the seat's `devCards` with `boughtOnTurn = turn.turnNumber`, `played = false`. Only the buyer learns the type; the event for others says "bought a development card". Victory point cards: after buying, the engine checks victory immediately (the seat may win on its own turn with a freshly bought VP card).

## Playing

Common rules (checked in this order):
1. The seat owns an unplayed card of that type (`DEV_CARD_NOT_OWNED`).
2. It was **not bought this turn** (`DEV_CARD_BOUGHT_THIS_TURN`), unless it is a VP card.
3. The seat has **not already played** a non-VP card this turn (`DEV_CARD_ALREADY_PLAYED_THIS_TURN`).
4. Phase: knight in `PRE_ROLL` or `MAIN`; all others in `MAIN`.

When several copies are held the engine picks one that was bought earlier than this turn.

| Card | Action | Effect |
|---|---|---|
| Knight | `PLAY_KNIGHT` | `playedKnights++`; recompute Largest Army; enter the robber move/steal flow ([robber-rules](robber-rules.md)); no discards. |
| Road building | `PLAY_ROAD_BUILDING` | Set `freeRoadsLeft = min(2, roads remaining, legal edges available)`; the seat must place them with `BUILD_ROAD` (free) before doing anything else; if 0 are possible, the card is still used (decide: allowed, wasted, **[CONFIRM]**). |
| Year of plenty | `PLAY_YEAR_OF_PLENTY` | Take two resources (may be the same) from the bank. If the bank lacks one, the action is rejected (`BANK_EMPTY`); if it holds only one in total, the seat takes what exists (**PROPOSED**). |
| Monopoly | `PLAY_MONOPOLY` | Name a resource; every other seat gives all its cards of it to the player. Emits per-seat amounts. |
| Victory point | not played | Remains hidden; included only in the owner's total and revealed at game end ([scoring-and-victory](scoring-and-victory.md)). |

Played cards move to `devDiscard` and become public; `playedDevCards` in views lists them.

## Interaction with trades and discards

- Playing a card does not cancel a pending trade unless it makes it unaffordable.
- A knight played in `PRE_ROLL` leaves the roll still owed.

## Edge cases to test

| Case | Expectation |
|---|---|
| Knight bought and played same turn | `DEV_CARD_BOUGHT_THIS_TURN` |
| Two cards of one type, one bought this turn | The older one plays. |
| Knight pre-roll then a second dev card after the roll | Rejected (one per turn). |
| VP card bought as the winning 10th point | Seat wins immediately. |
| Monopoly where no one has the resource | Succeeds with zero transferred; counts as the turn's card. |
| Deck exhausted | Buy rejected; UI shows an empty deck. |
| Road building with 1 road piece left | Places 1. |

## Related Documents

[robber-rules](robber-rules.md) · [scoring-and-victory](scoring-and-victory.md) · [development-card-interface](../06-application-features/development-card-interface.md)
