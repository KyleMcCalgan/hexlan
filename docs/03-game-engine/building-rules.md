# Building Rules

> **Maturity:** Planning baseline v0.1 · **Area:** Engine · **Phases:** 3, 4 · **Last reviewed:** 2026-12-20

## Purpose

Exact validation for placing roads, settlements and cities.

## Road (`BUILD_ROAD`)

Validate in this order (the first failure's code is returned):

1. Phase `MAIN` and actor is active (`WRONG_PHASE`, `NOT_YOUR_TURN`); `FREE_ROADS_PENDING` allows only free roads.
2. Edge exists (`INVALID_LOCATION`) and is empty (`OCCUPIED`).
3. Seat has a road piece left (`NO_PIECES_LEFT`).
4. **Connected** (`NOT_CONNECTED`): at least one endpoint vertex `v` satisfies either
   - `v` holds the seat's own settlement or city, or
   - `v` has another own road incident, **and** `v` does not hold an opponent's building.
5. Seat can pay brick + lumber unless building a free road (`INSUFFICIENT_RESOURCES`).

Effects: pay the bank, place the road, recompute Longest Road, check victory.

## Settlement (`BUILD_SETTLEMENT`)

1. Phase and turn checks as above.
2. Vertex exists and is empty (`INVALID_LOCATION`, `OCCUPIED`).
3. **Distance rule** (`DISTANCE_RULE`): no building on any adjacent vertex.
4. **Connected** (`NOT_CONNECTED`): at least one incident edge holds the seat's own road.
5. Piece available (`NO_PIECES_LEFT`), resources available.

Effects: pay, place, recompute Longest Road for all seats (an opponent's chain may be broken), check victory.

## City (`BUILD_CITY`)

1. Vertex holds the actor's **settlement** (`INVALID_LOCATION` or `OCCUPIED` if other).
2. City piece left (`NO_PIECES_LEFT`), resources available.

Effects: pay 3 ore + 2 grain, replace the settlement (settlement count +1 available again), +1 net VP.

## Helpers exposed to the UI via `getLegalActions`

- `legalRoadEdges(state, seat, { free })`
- `legalSettlementVertices(state, seat, { setup })`
- `legalCityVertices(state, seat)`

These call the same predicates the validators use.

## Edge cases to test

| Case | Expectation |
|---|---|
| Road continuing through own settlement | Allowed. |
| Road continuing through opponent's settlement from the far side | Rejected (the vertex is blocked). |
| Settlement fills the only gap in an opponent's chain | Breaks their chain; awards recomputed. |
| Last settlement piece | Cannot build; city upgrades free pieces again. |
| City on a vertex adjacent to nothing | Fine, distance rule was checked at settlement time. |
| Free road while holding no resources | Allowed. |

## Related Documents

[scoring-and-victory](scoring-and-victory.md) · [board-representation](board-representation.md) · [development-cards](development-cards.md)
