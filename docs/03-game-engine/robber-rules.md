# Robber Rules

> **Maturity:** Planning baseline v0.1 · **Area:** Engine · **Phases:** 3, 4 · **Last reviewed:** 2026-12-20

## Purpose

Specify discarding, moving the robber and stealing, from both a 7 and a knight.

## Entry points

| Trigger | Discards | Move | Steal | Returns to |
|---|---|---|---|---|
| Roll of 7 | yes | yes | yes | `MAIN` |
| Knight in `PRE_ROLL` | no | yes | yes | `PRE_ROLL` |
| Knight in `MAIN` | no | yes | yes | `MAIN` |

`turn.resumePhase` records where to return ([dice-and-turns](dice-and-turns.md)).

## Discard

- Owing seats: hand size `> discardLimit` (default 7). Amount: `floor(handSize / 2)`.
- `DISCARD { cards }`: sum equals the amount owed (`WRONG_DISCARD_COUNT`), seat holds those cards (`INSUFFICIENT_RESOURCES`), seat actually owes (`DISCARD_NOT_OWED`).
- Cards go to the bank.
- The engine moves on once `discardsOwed` is empty. Seats submit independently and in any order.
- Public view shows "waiting for X, Y to discard" with counts owed.

## Move (`MOVE_ROBBER`)

- Target hex must be land and **different** from the current hex (`ROBBER_SAME_HEX`).
- **Friendly robber** (config; on by default with two players and in Beginner, otherwise off, D-120): the target may not be a hex adjacent to a building of a seat with `publicVp <= 2` unless all land hexes qualify.
- Moving to the desert is allowed, and so is a tile that lies in [fog](fog.md): it blocks the tile but does not find it.
- While the active player is trying tiles, the others see the robber held over that tile (D-130). This is only shown: it is no action and not part of the state.
- Effect: `robberHex = target`; event `ROBBER_MOVED`.
- Victims: seats other than the active one with a building adjacent to the hex **and** at least one card. If none → skip steal.
- If exactly one victim, `STEAL_FROM` is still required but pre-filled in the UI (kept explicit to keep the engine simple); alternatively the engine auto-resolves (decision for P3-M5: **auto-steal when one victim**, to save a tap; the UI still shows the animation).

## Steal (`STEAL_FROM`)

- Target must be a listed victim (`INVALID_STEAL_TARGET`).
- One card chosen uniformly at random from the victim's hand by the game PRNG: expand the hand to a list ordered by resource id, pick `floor(next() * n)`.
- Event `STOLEN` includes the card type only for the two participants (redacted for others).

## Edge cases to test

| Case | Expectation |
|---|---|
| Hand of exactly 7 | No discard. |
| Hand of 9 | Discards 4. |
| Hand of 8 | Discards 4. |
| Multiple seats owe | Order of submission does not matter for the result. |
| Robber moved onto desert | Allowed; no victims. |
| Victim has 0 cards | Not a target. |
| Single victim with cards | Auto-steal (if enabled). |
| Active seat's own buildings adjacent | Ignored as targets. |
| Robber moved to the same hex | Rejected. |

## Related Documents

[dice-and-turns](dice-and-turns.md) · [development-cards](development-cards.md) · [building-and-robber-interface](../06-application-features/building-and-robber-interface.md)
