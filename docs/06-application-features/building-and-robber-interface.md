# Building and Robber Interface

> **Maturity:** Planning baseline v0.1 · **Area:** Features · **Phases:** 4 · **Last reviewed:** 2026-12-20

## Purpose

The user flows for setup placement, building, discarding, moving the robber and stealing.

> **As built (D-066 and D-067, stages 2 and 3 of the interface rebuild).** Placing and building work directly on the board: tap a legal place, see the piece there, then tick or cross. On your turn every place you can pay for is offered without opening Build; there is no Build button any more (D-070): the costs are in the menu, and a plus beside the card stack buys a development card. The robber works the same way: its card says what it would block and who can be stolen from. Discarding uses five large tiles, and everybody else sees who the game is waiting for. Where the plan below differs, this note is what the app does.

## Setup placement

1. Banner: "Place your first settlement" with a count of placements left.
2. Legal vertices glow; pips overlay is available. Tap a vertex → preview piece → confirm (tap again or Confirm button).
3. Then "Place a road next to it": only the legal edges (touching the new settlement) glow.
4. Round 2 repeats and shows the starting resources gained as a card animation.
5. Mistakes: **Undo before confirm** only. After confirm, the host has accepted it and there is no undo (Q-19: whether to offer undo of the *last* setup placement before the next player acts, DEFERRED).

## Building (main phase)

The action bar **Build** opens a sheet with Road, Settlement, City and Development card, each showing:
- the cost as resource chips;
- enabled/disabled with the reason (not enough Brick; no pieces left; no legal spot);
- how many pieces remain.

Choosing an item closes the sheet and highlights legal targets. A **Cancel** chip is always visible. Confirm per [interaction-and-animation](../05-interface-and-design/interaction-and-animation.md): roads place on one tap during setup and free-road phases; otherwise a confirm step for towns, a light confirm for camps and roads (decision in P4-M5 after playtests; default: confirm all costly builds).

Development-card purchase is in [development-card-interface](development-card-interface.md).

## Dice and production

After **Roll**, dice animate and `RESOURCES_PRODUCED` plays: each gaining seat sees cards flying from the hexes. A shortage shows a message ("Not enough Grain in the bank: nobody received it").

## Discard (roll of 7)

For seats owing cards: a blocking sheet "Too many cards. Discard N" with a stepper per resource, a running count and a **Confirm** that enables only at exactly N. Other players see "Waiting for Ana, Raj to discard". The host cannot proceed until all are done. A timeout does not exist; the host may pause.

## Moving the robber

1. Active player: all valid hexes are highlighted (not the current one); tap one → preview with the effect ("blocks Lumber 8"), confirm.
2. If one or more victims: a **victim picker** lists the players with a settlement or city adjacent and at least one card (showing card counts, never contents). One victim: auto-resolved with a "steals a card" animation; several: choose.
3. Result: the active player sees the stolen card; the victim sees which card was taken; others see only that a card moved ([game-state](../03-game-engine/game-state.md)).

## Knight card

Playing a knight enters the same robber flow without discards; cancel is not possible once played (the card is committed on confirm in the cards sheet).

## Errors and edge cases

| Case | UI |
|---|---|
| Action rejected | Shake and toast with the reason (mapped from `RejectReason`) |
| Action pending longer than 3 s | "Waiting for host..." with spinner; at 10 s offer Resync |
| Not your turn | Build controls disabled with a "Waiting for X" label |
| No legal spots | Item disabled; explanation |
| Free roads (road building card) | Counter "2 free roads left"; may cancel the remainder if no legal edge |

## Related Documents

[robber-rules](../03-game-engine/robber-rules.md) · [building-rules](../03-game-engine/building-rules.md) · [board-rendering](../05-interface-and-design/board-rendering.md)
