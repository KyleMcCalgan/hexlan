# Trading Interface

> **Maturity:** Planning baseline v0.1 · **Area:** Features · **Phases:** 4 · **Last reviewed:** 2026-12-20

## Purpose

How bank, harbour and player trades are proposed, answered and confirmed on a phone.

## Entry

Action bar **Trade** (active player, main phase) opens a sheet with two tabs: **Bank** and **Players**. Non-active players see an **offer card** when a trade is proposed to them.

## Bank / harbour tab

- Row per resource: "Give" stepper (in multiples of the best ratio), tap the resource to receive.
- A ratio badge per resource shows 4:1, 3:1 or 2:1 with a harbour icon if applicable ([trading-rules](../03-game-engine/trading-rules.md)).
- Disabled with a reason when the bank is out of the wanted resource or the player lacks cards.
- One confirm button: "Trade 4 Timber for 1 Stone".

## Players tab (propose)

1. Two columns: **I give** and **I want**, each with five steppers. Quick buttons: swap sides, clear.
2. Recipients: chips for each other player (all selected by default).
3. Validation inline: both sides non-empty, no overlapping resource type, the player holds what they give.
4. **Send offer.** The sheet becomes a **waiting panel** listing each recipient's response (pending / accepted / declined) as they arrive, with **Cancel offer** and, for accepted ones, **Trade with Ana** buttons.

## Responding (other players)

A bottom card appears: "Sam offers 2 Clay for 1 Grain". Buttons **Accept** and **Decline**; Accept is disabled with the reason "You don't have 1 Grain" when you cannot afford it. The card auto-dismisses when the offer is cancelled or resolved. Notifications use a short haptic and a sound if enabled.

## Confirm and completion

The proposer taps **Trade with Ana** → the engine re-validates → both hands update with a swap animation, and the log records the trade publicly. A decline by all shows "Nobody accepted. Adjust your offer."

## Rules reflected in the UI

- Only the active player proposes (v1.0). Others cannot counter-offer except by speaking; a "Suggest a trade" quick message is a later idea (Q-13).
- One offer at a time. Starting a bank trade or building while an offer is pending cancels it with a warning if it would make it unaffordable.
- Bank-only mode removes the Players tab.

## Accessibility and ergonomics

Steppers with long-press repeat and numeric display; resource chips use icon + pattern + text; the waiting panel announces responses via a live region; one-handed use: confirm buttons within thumb reach.

## Edge cases

| Case | UI |
|---|---|
| Offer expires because the turn ends | Dismissed with a toast |
| Cards changed between accept and confirm | "Trade no longer possible" and the offer cancels |
| Disconnection of a recipient | Their response shows "offline" and is ignored |
| Recipient with no matching cards | Accept disabled; decline allowed |

## Related Documents

[trading-rules](../03-game-engine/trading-rules.md) · [actions-and-events](../03-game-engine/actions-and-events.md) · [game-board-and-player-info](game-board-and-player-info.md)
