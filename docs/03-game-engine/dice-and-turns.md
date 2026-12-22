# Dice and Turn State Machine

> **Maturity:** Planning baseline v0.1 · **Area:** Engine · **Phases:** 3 · **Last reviewed:** 2026-12-20

## Purpose

Define dice, turn phases and the legal-action table by phase.

## Dice

Two dice drawn independently from the PRNG: `d = 1 + floor(next() * 6)` where `next()` is the fixed-scale generator output ([engine-overview](engine-overview.md)). The roll is part of `ROLL_DICE`'s result, so a replay gives the same dice. **Dice are never generated on a client.** The UI animates the result carried by the `DICE_ROLLED` event.

Config option (later): a *balanced dice* mode that draws from a shuffled pool of the 36 outcomes, reshuffled when empty, to reduce streaks. The PRNG state is kept the same way. Not in v1.0.

## Phases

```ts
type TurnPhase =
  | 'SETUP'          // see setup-phase
  | 'PRE_ROLL'       // may play a knight, must roll
  | 'DISCARD'        // after a 7 when seats owe discards
  | 'ROBBER_MOVE'    // active seat must move the robber
  | 'ROBBER_STEAL'   // active seat must choose a victim (or none available -> skipped)
  | 'MAIN'           // build, trade, buy, play cards, end turn
  | 'GAME_OVER';
```

```mermaid
stateDiagram-v2
    SETUP --> PRE_ROLL: last setup road
    PRE_ROLL --> MAIN: ROLL_DICE (not 7)
    PRE_ROLL --> DISCARD: ROLL_DICE = 7, any seat > limit
    PRE_ROLL --> ROBBER_MOVE: ROLL_DICE = 7, nobody owes
    PRE_ROLL --> ROBBER_MOVE: PLAY_KNIGHT (before roll)
    DISCARD --> ROBBER_MOVE: all discards done
    ROBBER_MOVE --> ROBBER_STEAL: hex has victims
    ROBBER_MOVE --> MAIN_OR_PREROLL: no victims
    ROBBER_STEAL --> MAIN_OR_PREROLL: STEAL_FROM
    MAIN --> MAIN: build / trade / buy / play
    MAIN --> PRE_ROLL: END_TURN (next seat)
    MAIN --> GAME_OVER: victory check
    MAIN_OR_PREROLL --> MAIN: roll already done
    MAIN_OR_PREROLL --> PRE_ROLL: knight played before roll (roll still owed)
```

The robber flow returns to the phase it interrupted: after a roll-7 sequence, `MAIN`; after a knight played pre-roll, `PRE_ROLL` (the roll is still owed); after a knight in `MAIN`, `MAIN`. The engine stores `turn.resumePhase` for this.

## Legal actions by phase

| Phase | Allowed actions |
|---|---|
| SETUP | `SETUP_PLACE_SETTLEMENT`, `SETUP_PLACE_ROAD` |
| PRE_ROLL | `ROLL_DICE`, `PLAY_KNIGHT` |
| DISCARD | `DISCARD` (owing seats) |
| ROBBER_MOVE | `MOVE_ROBBER` |
| ROBBER_STEAL | `STEAL_FROM` |
| MAIN | `BUILD_*`, `BUY_DEV_CARD`, `PLAY_*` (not VP), `BANK_TRADE`, `PROPOSE_TRADE`, `RESPOND_TRADE`, `CONFIRM_TRADE`, `CANCEL_TRADE`, `END_TURN` |
| GAME_OVER | none |

`RESPOND_TRADE` is also allowed from non-active seats while a trade is pending. While `freeRoadsLeft > 0` only `BUILD_ROAD` (free) is legal (`FREE_ROADS_PENDING` otherwise).

## Turn order and bookkeeping

- `END_TURN` advances to the next seat in `seatOrder`, increments `turnNumber` (a global counter of turns taken, so with 4 seats it advances by 4 per full round), resets `diceRolled`, `devCardPlayedThisTurn`, cancels any pending trade, and marks dev cards bought this turn as playable next turn.
- A development card is playable if `boughtOnTurn < turn.turnNumber` (strictly earlier global turn).
- Auto-skip: none. Every turn requires an explicit `END_TURN` (UI makes this one tap).
- **Turn timer**: not in the engine. The host's session keeps it and plays ordinary actions when time is up ([session-abstraction](../02-architecture/session-abstraction.md#turn-timer-d-077)).
- **Disconnected seat**: the session pauses; the engine has no concept of absent players.

## Roll-7 detail

On `ROLL_DICE` = 7: compute `discardsOwed[seat] = floor(handSize/2)` for every seat with `handSize > discardLimit`. If empty → `ROBBER_MOVE`. Else → `DISCARD`; each owing seat sends one `DISCARD` with exactly that many cards (validated). When all are in, the engine moves to `ROBBER_MOVE`. Bots and the session auto-discard for bots only.

## Testing and Validation

State-machine table test: for every phase and every action type, assert accepted or rejected as the table says. Property test: random legal-action walks never reach an unlisted phase transition.

## Related Documents

[actions-and-events](actions-and-events.md) · [robber-rules](robber-rules.md) · [setup-phase](setup-phase.md)
