# Development Card Interface

> **Maturity:** Planning baseline v0.1 · **Area:** Features · **Phases:** 4 · **Last reviewed:** 2026-12-20

## Purpose

How players buy, view and play development cards, and how others see it.

## Cards sheet

> **As built (D-070).** The card stack opens the cards in hand; a plus beside it buys one after a question with the price. The rest of this page is stage 5 of the interface rebuild.

Action bar **Cards** opens a sheet with:
- the **Buy** button (cost chips, deck count, disabled with reason if unaffordable or deck empty);
- a row of the player's cards, each as a card tile: art, themed name, rule summary, and a state label: **Playable**, **Bought this turn** (not yet), **Played**, **Hidden points** (never playable);
- a **Played cards** list per player (public) in the player detail.

## Buying

Confirm shows cost, the new card appears with a reveal flip **only for the buyer**; others see a card back sliding to that player's panel and the deck count decrement. A bought victory-point card is revealed only to the owner.

## Playing

| Card | Flow |
|---|---|
| Knight | Tap Play → confirm dialog ("Move the Robber and steal a card") → robber flow ([building-and-robber-interface](building-and-robber-interface.md)). Allowed before the roll. |
| Road Building | Play → place up to 2 free roads with a counter; can finish early if no legal edge. |
| Year of Plenty | Play → pick 2 resources (stepper) from those the bank holds. |
| Monopoly | Play → pick a resource → result summary "Took 5 Grain from 2 players". |
| Victory Point | Not played; counts silently; revealed at the end or when the owner would win. |

Only one non-VP card per turn: after one is played the others show "Already played a card this turn". Cards bought this turn show a lock and the reason.

## Public information and the log

Other players see "Sam played Monopoly: took 5 Grain" with the details; plays are in the log. The count of unplayed development cards is visible on panels; types are not.

## Edge cases

| Case | UI |
|---|---|
| Deck empty | Buy disabled, deck count shows 0 |
| Bank lacks the resource for Year of Plenty | Option disabled; explanation |
| Two Knights, one new | The older is played automatically |
| Win by hidden point on buy | The game ends immediately with reveal animation |
| Disconnection during a multi-step card | The step state is on the host; after rejoin the client is shown the pending step |

## Related Documents

[development-cards](../03-game-engine/development-cards.md) · [trading-interface](trading-interface.md) · [game-state](../03-game-engine/game-state.md)
