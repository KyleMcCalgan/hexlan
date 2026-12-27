# Trading Interface

> **Maturity:** Planning baseline v0.1 · **Area:** Features · **Phases:** 4 · **Last reviewed:** 2026-12-20

## Purpose

How bank, harbour and player trades are proposed, answered and confirmed on a phone.

## As built (D-069, stage 4 of the interface rebuild)

Where the plan below differs, this section is what the app does.

| Part               | What the app does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Opening it         | The Trade button, or a tap on one of your resource tokens. Then that resource is already in the trade: given if you hold it, asked for if you have none. Out of turn both say why not (D-071)                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Players tab        | Two rows of five large tiles, "You give" and "You get"; a tap adds a card, and one minus button between the rows takes it back (a resource can only be on one side). Everybody is chosen as a recipient at first. The line beside the tabs always says what is still missing                                                                                                                                                                                                                                                                                                                                                                 |
| Offer sent         | One row per recipient with Waiting, Accepted or Declined, and "Trade with ..." in the row of whoever accepted. Cancel offer, or Change offer when everybody declined, brings the same cards back to be changed. Closing the dialog keeps the offer: the Trade button shows how many accepted                                                                                                                                                                                                                                                                                                                                                 |
| Bank / Harbour tab | The same two rows with the minus between them (D-112). A tap on a kind you give adds one lot at its rate (8 brick at 4:1 is two taps), of one kind or several; each tile shows the rate, with a harbour picture when a harbour improves it, what is left in hand and the cards going. A tap on a kind you get adds one card, up to one per lot; when all are chosen the newest takes the place of the oldest, so with one lot the newer choice simply wins. The same kind cannot be on both sides, and the newer choice wins. The line says what is missing, the green button names the trade and works when there are as many cards as lots |
| Several lots       | No new message: the app sends one `BANK_TRADE` per lot, one after another, and waits for each answer. If one is refused (the turn timer ran out, say), the dialog stays with the error and only the lots not yet traded. The log, statistics and badges count each lot; the player reads "Traded with the bank" once                                                                                                                                                                                                                                                                                                                         |
| Incoming offer     | A card beside the board, not a dialog over it, so the board and the hand stay in sight. Accept is grey with "You don't have 1 ore" when the cards are missing. It goes away when the player declines or the offer ends                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Done               | The dialog closes, a green message says "Traded with Wren" to both sides, and the tokens show what came and went. Everybody else reads the trade as a message                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Dropped offers     | The others read that the offer was withdrawn; when the cards changed in the meantime everybody reads "Trade no longer possible."                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |

Not built: swap and clear buttons, long-press repeat, haptics and sound, an "offline" answer (the game pauses when somebody is offline, so it cannot be seen) and a warning before a purchase that makes an open offer unaffordable.

## Entry

Action bar **Trade** (active player, main phase) opens a sheet with two tabs: **Bank** and **Players**. Non-active players see an **offer card** when a trade is proposed to them.

## Bank / harbour tab

- Row per resource: a tap adds a lot of the best ratio, tap the resources to receive.
- A ratio badge per resource shows the rate you get in this game (4:1, 3:1 or 2:1 with the standard rules) with a harbour icon if applicable ([trading-rules](../03-game-engine/trading-rules.md)).
- Disabled with a reason when the bank is out of the wanted resource or the player lacks cards.
- One confirm button: "Trade 4 Lumber for 1 Ore".

## Players tab (propose)

1. Two columns: **I give** and **I want**, each with five steppers. Quick buttons: swap sides, clear.
2. Recipients: chips for each other player (all selected by default).
3. Validation inline: both sides non-empty, no overlapping resource type, the player holds what they give.
4. **Send offer.** The sheet becomes a **waiting panel** listing each recipient's response (pending / accepted / declined) as they arrive, with **Cancel offer** and, for accepted ones, **Trade with Ana** buttons.

## Responding (other players)

A bottom card appears: "Sam offers 2 Brick for 1 Grain". Buttons **Accept** and **Decline**; Accept is disabled with the reason "You don't have 1 Grain" when you cannot afford it. The card auto-dismisses when the offer is cancelled or resolved. Notifications use a short haptic and a sound if enabled.

## Confirm and completion

The proposer taps **Trade with Ana** → the engine re-validates → both hands update with a swap animation, and the log records the trade publicly. A decline by all shows "Nobody accepted. Adjust your offer."

## Rules reflected in the UI

- Only the active player proposes (v1.0). Others cannot counter-offer except by speaking; a "Suggest a trade" quick message is a later idea (Q-13).
- One offer at a time. Starting a bank trade or building while an offer is pending cancels it with a warning if it would make it unaffordable.
- Bank-only mode removes the Players tab.

## Accessibility and ergonomics

Steppers with long-press repeat and numeric display; resource chips use icon + pattern + text; the waiting panel announces responses via a live region; one-handed use: confirm buttons within thumb reach.

## Edge cases

| Case                                     | UI                                               |
| ---------------------------------------- | ------------------------------------------------ |
| Offer expires because the turn ends      | Dismissed with a toast                           |
| Cards changed between accept and confirm | "Trade no longer possible" and the offer cancels |
| Disconnection of a recipient             | Their response shows "offline" and is ignored    |
| Recipient with no matching cards         | Accept disabled; decline allowed                 |

## Related Documents

[trading-rules](../03-game-engine/trading-rules.md) · [actions-and-events](../03-game-engine/actions-and-events.md) · [game-board-and-player-info](game-board-and-player-info.md)
