# Setup Phase

> **Maturity:** Planning baseline v0.1 · **Area:** Engine · **Phases:** 3, 4 · **Last reviewed:** 2026-12-20

## Purpose

Specify the opening placement sequence (snake order) and its state machine.

## Sequence

For `n` seats in order `s0 ... s(n-1)`:

| Step | Seat | Places |
|---|---|---|
| 1..n | `s0`, `s1`, ..., `s(n-1)` | settlement then road |
| n+1..2n | `s(n-1)`, ..., `s1`, `s0` | settlement then road; then collects starting resources for that settlement |

After the last road, `turn` becomes normal: active seat `s0`, phase `PRE_ROLL`.

```mermaid
stateDiagram-v2
    [*] --> R1_Settlement
    R1_Settlement --> R1_Road: SETUP_PLACE_SETTLEMENT
    R1_Road --> R1_Settlement: SETUP_PLACE_ROAD, more seats
    R1_Road --> R2_Settlement: SETUP_PLACE_ROAD, last seat of round 1
    R2_Settlement --> R2_Road: SETUP_PLACE_SETTLEMENT (+ starting resources)
    R2_Road --> R2_Settlement: SETUP_PLACE_ROAD, more seats
    R2_Road --> Playing: SETUP_PLACE_ROAD, last placement
```

## Validation

- **Settlement:** on the board, empty, distance rule satisfied; **no road connection needed**.
- **Road:** empty edge, **one endpoint must be the settlement just placed** by this seat (not any other).
- Second-round settlement may touch any vertex that satisfies the distance rule.
- Starting resources: one card per adjacent non-desert hex of the **second** settlement.
- The seat has the pieces by construction (15/5/4).
- Setup pieces are free (no cost).

## Seat order

`seatOrder` is fixed at game creation: either as seated in the lobby, or shuffled with the game PRNG (config `seatOrderMode: 'lobby' | 'random'`, default **random**; DECIDED as a recommended default pending Q-15). The first player after setup is `s0`.

## UI hints (engine query)

`getLegalActions` returns the set of legal vertices for `SETUP_PLACE_SETTLEMENT` and the single or two legal edges for the road. Optionally returns a **quality hint** (pip total) for the UI's "show pips" overlay; this must not rely on hidden data (it does not).

## Edge cases

| Case | Behaviour |
|---|---|
| Player disconnects mid-setup | Session pauses ([disconnection-and-reconnection](../04-networking/disconnection-and-reconnection.md)). |
| All legal vertices exhausted | Impossible on a 19-hex board with 4 seats; assert in tests. |
| Seat tries to place out of order | `NOT_YOUR_TURN`. |
| Second road placed not adjacent to the second settlement | `NOT_CONNECTED`. |

## Testing and Validation

Scripted setups for 2, 3 and 4 seats; property test that any sequence of random legal setup actions ends in `PRE_ROLL` for `s0` with each seat holding 2 settlements and 2 roads and the correct starting hands.

## Related Documents

[building-rules](building-rules.md) · [dice-and-turns](dice-and-turns.md) · [two-player-rules](two-player-rules.md)
