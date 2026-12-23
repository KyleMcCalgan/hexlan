# Resource System

> **Maturity:** Planning baseline v0.1 · **Area:** Engine · **Phases:** 3 · **Last reviewed:** 2026-12-20

## Purpose

Specify resources, hands, the bank, costs, production and the bank-shortage rule.

## Model

- Resources: `brick`, `lumber`, `wool`, `grain`, `ore` (internal ids; the UI shows them as Brick, Lumber, Wool, Grain, Ore, D-052).
- Terrain to resource: hills→brick, forest→lumber, pasture→wool, fields→grain, mountains→ore, desert→none.
- A **hand** is `Record<Resource, number>`; the **bank** is the same type, starting at 19 each, or what the rules say (`supplies.bank`, D-084).
- Every transfer is a pure function `transfer(state, from, to, bundle)` where `from`/`to` are a seat or `'bank'`. It asserts non-negative results (I-1, I-3).

## Costs

Defined as data (`COSTS`), not scattered literals: `road`, `settlement`, `city`, `devCard` per [rules-reference](rules-reference.md). `canAfford(hand, cost)` and `pay(state, seat, cost)` (hand to bank) are the only ways to pay.

## Production

```text
produce(state, roll):
  for each land hex h with token == roll and h != robberHex:
     for each building b on a vertex of h:
         entitlement[b.seat][resourceOf(h)] += (b.kind == 'city' ? 2 : 1)
  for each resource r:
     total = sum over seats of entitlement[seat][r]
     if total <= bank[r]: pay all
     else:
        seatsOwed = seats with entitlement[seat][r] > 0
        if |seatsOwed| == 1: pay min(entitlement, bank[r]) to that seat
        else: pay nobody; emit PRODUCTION_SHORTAGE(r, seatsOwed)
```

Rules to implement exactly:
- Production iterates hexes in sorted ID order for deterministic event ordering.
- A hex with the robber contributes nothing, even if it matches.
- Shortage is evaluated **per resource**, using the total entitlement from the whole roll.
- The bank-shortage rule is **[CONFIRM]** (Q-12); the code isolates it in one function `resolveShortage` so it can be switched by config.

## Starting resources

After the second setup settlement, a seat receives one card per adjacent non-desert hex of that settlement (bank pays; the bank cannot run short at that point in a standard game).

## Public information

Bank counts are public in the physical game (cards are on the table). The view includes `bankCounts`; a config switch `hideBank` could remove it later (not v1.0).

## Edge cases to test

| Case | Expectation |
|---|---|
| Settlement on two hexes both producing the rolled number | Receives from both. |
| Robber on one of two matching hexes | Only the other produces. |
| City next to the robber's hex | Nothing from that hex. |
| Roll where two seats share a hex and bank has exactly enough | Both paid. |
| One short, two seats entitled | Neither paid; shortage event. |
| One short, one seat entitled for 2 | Gets 1. |
| Bank at 0 for a resource | Production of it does nothing; bank trades asking it are rejected (`BANK_EMPTY`). |

## Related Documents

[game-state](game-state.md) · [dice-and-turns](dice-and-turns.md) · [trading-rules](trading-rules.md)
