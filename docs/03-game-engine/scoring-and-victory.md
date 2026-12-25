# Scoring, Awards and Victory

> **Maturity:** Planning baseline v0.1 · **Area:** Engine · **Phases:** 3, 4 · **Last reviewed:** 2026-12-20

## Purpose

Define victory points, the Longest Road algorithm, Largest Army and the win check.

## Victory points

```text
publicVp(seat) = settlements*1 + cities*2 + (holdsLongestRoad ? 2 : 0) + (holdsLargestArmy ? 2 : 0)
totalVp(seat)  = publicVp + hiddenVpCards
```

Views show `publicVp` for others and `totalVp` for the owner (computed host-side from their own cards).

## Longest Road

**Definition.** The length of a seat's longest simple path of road edges (no edge used twice; vertices may repeat), where a path may not pass **through** a vertex occupied by an opponent's building. It may start or end at such a vertex.

**Algorithm (per seat):** build the graph of the seat's roads. For each vertex that is an endpoint or branch, run a depth-first search that tracks used edges, extending only through vertices not blocked by an opponent. The best length is the maximum. With at most 15 roads per seat, brute force is fast (worst case far under a millisecond in practice; cap and test).

**The route through one road** (`longestRouteThrough` in `road-route.ts`, D-109) is what a tap on a road shows: the longest such path that includes this road, as a list of roads. Same rules; it plays no part in the award. The search leaves out what cannot get longer and stops after 20,000 steps, which only happened with about 50 roads of one player on the standard board; the answer was then at most two roads short where it was compared.

**When recomputed:** after any road or settlement or city placement (a settlement can break an opponent's chain), for **all** seats.

**Award rules (PROPOSED defaults; [CONFIRM] in Q-12):**
1. A seat qualifies with length **≥ 5** (config `longestRoadMin`).
2. If nobody holds the award, the sole seat with the greatest qualifying length takes it. If two or more seats tie for the greatest, **no one** takes it yet.
3. While held, the holder keeps it unless another seat's length is **strictly greater**.
4. If the holder's length drops (chain broken) and it is no longer the unique maximum:
   - if another seat has a strictly greater length than all others, that seat takes it;
   - if the maximum is tied between two or more seats including the former holder, the former holder keeps it;
   - if the maximum is tied between two or more seats not including the former holder, it is set aside (held by nobody) until one is uniquely greatest;
   - if no one qualifies (< 5), nobody holds it.

Each change emits `AWARD_CHANGED`.

## Largest Army

- `playedKnights` counts knights played by the seat.
- Qualifies at **≥ 3** (config `largestArmyMin`).
- Taken by the first qualifying seat; passes only to a seat with a **strictly greater** count.

## Victory check

Run after every accepted action that can change points: `BUILD_*`, `BUY_DEV_CARD`, `PLAY_KNIGHT`, `AWARD_CHANGED`. Rule:

```text
if activeSeat.totalVp >= config.victoryTarget: winner = activeSeat; phase = GAME_OVER
```

- Only the **active seat** can win, and only during its own turn. A seat that reaches the target by another's action (a broken chain, a robbed award) waits until its next turn; the check at the start of its turn is **not** needed because points can only change by actions; we also run the check at `TURN_STARTED` for safety. **[CONFIRM]** whether to award the win at turn start.
- On `GAME_OVER` the engine emits `GAME_WON` with all seats' totals and revealed hidden VP cards.

## Edge cases to test

| Case | Expectation |
|---|---|
| Road loop of 6 | Counts 6. |
| Fork: trunk 3, two branches 2 and 2 | Longest simple path 5. |
| Opponent settles in the middle of a 7-chain | Chain splits; best part computed; award may transfer. |
| Tie at 5 between holder and challenger | Holder keeps. |
| Holder broken to 4, challenger at 5 | Challenger takes it. |
| Holder broken to 4, two challengers tied at 5 | Set aside. |
| Hidden VP wins on purchase | Win immediately. |
| 9 public + hidden VP | Wins when bought/revealed on own turn. |

## Related Documents

[building-rules](building-rules.md) · [rules-reference](rules-reference.md) · [game-history-and-summary](../06-application-features/game-history-and-summary.md)
