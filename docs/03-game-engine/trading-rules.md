# Trading Rules

> **Maturity:** Planning baseline v0.1 · **Area:** Engine · **Phases:** 3, 4 · **Last reviewed:** 2026-12-20

## Purpose

Specify bank, harbour and player trades, including the multi-step offer flow over the network.

## Bank and harbour trades (`BANK_TRADE`)

`{ give: Resource, giveCount, take: Resource }`

1. Active seat, `MAIN` phase.
2. `give != take`.
3. The ratio `r` is the **best available** to the seat: `portRates.specific` (default 2) if it has a settlement or city on the harbour of resource `give`; else `portRates.generic` (default 3) if on any generic harbour; else the bank rate, 4 (or `twoPlayer.bankRate`). The rates can be set in the lobby, down to 1:1 (D-080, [configurable-rules](configurable-rules.md)).
4. `giveCount` must equal `r` exactly (the UI asks for 1 `take` at a time; the engine does not accept multiples in one action, to keep validation simple; the UI can chain).
5. Seat has `giveCount` of `give`; bank has at least 1 of `take` (`BANK_EMPTY`).

Effects: seat → bank `giveCount` of `give`; bank → seat 1 of `take`. Event `BANK_TRADED` includes the ratio.

`getLegalActions` returns the per-resource ratios so the UI can show them.

## Player trades

Only between the active seat and **one** responding seat, in `MAIN` phase. A single trade is pending at a time.

```mermaid
sequenceDiagram
    participant A as Active seat
    participant E as Engine
    participant B as Seat B
    participant C as Seat C
    A->>E: PROPOSE_TRADE {give, want, to:[B,C]}
    E-->>B: TRADE_PROPOSED
    E-->>C: TRADE_PROPOSED
    B->>E: RESPOND_TRADE accept
    C->>E: RESPOND_TRADE decline
    E-->>A: TRADE_RESPONDED (B accepted, C declined)
    A->>E: CONFIRM_TRADE {with: B}
    E-->>A: TRADE_COMPLETED
    E-->>B: TRADE_COMPLETED
```

Rules:
- `give` and `want` are resource bundles, each total ≥ 1; the sets of resource types may not overlap (no "wool for wool").
- The proposer must hold `give` at proposal **and** at confirmation (cards may have changed through other actions: re-checked).
- A responding seat may accept only if it holds `want` at response time and again at confirmation.
- Only the proposer picks the partner. Accepting does not execute anything.
- `CANCEL_TRADE`, `END_TURN`, or any state change that makes it invalid (for example the proposer spending the cards) cancels it. Building or buying while a trade is pending is allowed but cancels the trade when it makes it unaffordable.
- A counter-offer is simply a new `PROPOSE_TRADE` by the active seat. **Non-active seats cannot propose** in v1.0 (Q-13).
- The engine stores no negotiation history beyond the pending trade; the UI shows responses from events.

## Config

`tradeMode: 'standard' | 'bankOnly'` (on for two players too, D-080). `bankOnly` rejects all `PROPOSE_TRADE`.

## Visibility

Offers are public. Which seats hold which cards is not revealed by accept/decline, apart from what the offer itself implies. A seat that cannot afford the request may still decline silently; the engine therefore only exposes `accept: true` when the seat actually holds the cards (it rejects otherwise with `INSUFFICIENT_RESOURCES`), which leaks only a lower bound of the hand: this is the same information as at a physical table.

## Edge cases to test

| Case | Expectation |
|---|---|
| Harbour on the settlement vertex vs. adjacent only | Only buildings on harbour edge endpoints count. |
| Two harbours (3:1 and 2:1 wool) | Wool at 2, others at 3. |
| Rates 2 and 1 (Busy harbours) | One wool on the wool harbour buys a card; without a harbour it stays 4. |
| Trade with the same resource on both sides | Rejected (`INVALID_TRADE`). |
| Accept after proposer spent the cards | Confirm fails (`TRADE_NOT_ACCEPTED` or `INSUFFICIENT_RESOURCES`), trade cancelled. |
| Two accepts | Proposer chooses one. |
| Pending trade at `END_TURN` | Cancelled, emits `TRADE_CANCELLED`. |

## Related Documents

[actions-and-events](actions-and-events.md) · [trading-interface](../06-application-features/trading-interface.md) · [configurable-rules](configurable-rules.md)
