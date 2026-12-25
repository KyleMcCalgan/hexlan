# Development Card Interface

> **Maturity:** Planning baseline v0.1 · **Area:** Features · **Phases:** 4 · **Last reviewed:** 2026-12-20

## Purpose

How players buy, view and play development cards, and how others see it.

## As built (D-071, stage 5 of the interface rebuild; playing changed by D-074, the look of the cards by D-101)

Where the plan below differs, this section is what the app does.

| Part | What the app does |
|---|---|
| Your cards | The card stack opens a row of tiles; equal cards in the same state share one with a number. Playable ones come first. A tap chooses a card, which stands up with a green edge; what it does is said below, beside the one Play button. Cards that cannot be played can be chosen to read them, and say why not in words, with a sign on the picture: Bought this turn (lock), On your turn, After the roll or Next turn (clock; one card per turn), Played (tick, grey and smaller). A Hidden point keeps its colours. A sixth tile, when one kind is there in two states, scrolls on a small phone |
| Buying | In that dialog with price, deck count and what is missing, or with the plus beside the stack. Both buy with one tap, without a question; a second tap within 0.7 s buys nothing more (D-109) |
| The card bought | Turns over in the middle for 1.3 s, then flies to the card stack by itself; nothing has to be tapped and the board stays usable (D-072). The others only read that a card was bought |
| Knight, Road Building | Play goes straight on to the board, without a question in between (D-074): the robber (D-067), or free roads with "2 left" in the ribbon. Road Building says so when only one road, or none, is left. Both roads have to be placed before anything else (D-072) |
| Year of Plenty | After Play, five tiles with what the bank holds; "Bank empty" where it has none. With one card left in the whole bank it asks for that one |
| Monopoly | After Play, one of five tiles; the green button names the resource |
| Everybody sees | The played card for 1.3 s with "Took 5 grain from 2 players" (or who took what), then the cards fly to the player. A Knight or Road Building is shown to the others only |
| Two Knights, one new | Two tiles; the older one is played |

### The cards themselves (D-101)

| Part | How it looks |
|---|---|
| A card | 2 by 3: a scene in a brass and enamel frame, and the name on the plate at its foot. `DevCard` (`src/ui/game/DevCard.tsx`) takes `type` and `large`; it is as wide as its place, 156 px when large |
| Knight | A knight with a red plume and a star shield guards a town; behind him the robber slinks off |
| Road Building | A paved road winds up to a town; its near end is unfinished, with a barrow of stones and a spade |
| Year of Plenty | A harvest cart with all five resources, a sheep on top |
| Monopoly | A merchant in purple with a big key, behind sacks with his seal |
| Victory Point | A golden star with laurel on a monument, and flags in four player colours |
| Back | A brass compass in a hexagon on teal enamel. Resource cards keep their own, plainer back |
| Small and large | A small card has a frame with a taller plate, for two lines of 12 px, and comes closer to the middle of the scene |

Every kind has its own main colour and silhouette (steel and red, green, gold, purple, blue with a star), so it is told apart at 60 px.

**Movement** uses transform and opacity only: the hand is dealt from the left (without fading, so its words can be read at once), light runs over the chosen card, a bought card turns over in front of rays, a card that is played comes down on the table, and the back flies to the stack. With reduced motion the cards are simply there.

**The pictures** are 8 WebP files of about 300 KB together in `src/ui/cards/pictures/`, precached for offline play and fetched when the game screen opens; all of them, so nothing shows who holds what. `node tools/make-card-pictures.mjs` makes them again with Blender 5.1 from `tools/card-pictures/scenes.py`, with the town, camp and robber of the 3D board. The summary shows a glimpse of the same scenes; replays, where a card is 15 px, keep the plain signs of `CARD_ART`.

Not built: a card back flying to the player who buys, and a special ending when a bought point wins (the game over screen comes at once).

## Cards sheet

Action bar **Cards** opens a sheet with:
- the **Buy** button (cost chips, deck count, disabled with reason if unaffordable or deck empty);
- a row of the player's cards, each as a card tile: art, themed name, rule summary, and a state label: **Playable**, **Bought this turn** (not yet), **Played**, **Hidden points** (never playable);
- a **Played cards** list per player (public) in the player detail.

## Buying

One tap buys, with no confirm step (D-109). The new card appears with a reveal flip **only for the buyer**; others see a card back sliding to that player's panel and the deck count decrement. A bought victory-point card is revealed only to the owner.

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
