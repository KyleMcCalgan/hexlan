# Board Representation

> **Maturity:** Planning baseline v0.1 · **Area:** Engine · **Phases:** 3, 4 · **Last reviewed:** 2026-12-20

## Purpose

Fix coordinates, identifiers and adjacency so that engine, renderer, saves and protocol all agree.

## Overview

> **Drawn maps (D-084):** a board can also be any set of 10 to 60 hexes. The ids and rules below are the same; `topology(hexes)` derives corners, edges and coast from the hexes of the board, and `topologyOf(board)` does it for a board in play and keeps the result. The numbers below are those of the standard board. A drawn map is moved so that its middle is at the origin (`centredShape`). Between separate pieces of land there are no edges, so no road can cross.

The board is a hexagon of radius 2 (19 land hexes). Hexes are **pointy-top** and addressed by **axial coordinates** `(q, r)`. Counts (from `measure_payloads.py`): **19 hexes, 54 vertices, 72 edges, 30 coastal edges, 30 coastal vertices, 42 hex-adjacency pairs**.

## Hexes

Land hex set: all `(q, r)` with `max(|q|, |r|, |q + r|) <= 2`. The ID string is `"h{q},{r}"`.

Neighbour directions (pointy-top axial):

| Direction | Offset |
|---|---|
| E | (+1, 0) |
| W | (-1, 0) |
| NE | (+1, -1) |
| NW | (0, -1) |
| SE | (0, +1) |
| SW | (-1, +1) |

## Vertices

Each vertex is shared by up to three hexes. To get one canonical ID, every vertex is named by the hex that has it as its **N** (top) or **S** (bottom) corner. The six corners of hex `(q, r)` resolve as:

| Corner of `(q,r)` | Canonical vertex |
|---|---|
| N | `(q, r, N)` |
| NE | `(q+1, r-1, S)` |
| SE | `(q, r+1, N)` |
| S | `(q, r, S)` |
| SW | `(q-1, r+1, N)` |
| NW | `(q, r-1, S)` |

The canonical hex may be an off-board hex (sea). That is expected. ID string: `"v{q},{r}{N|S}"`. A vertex is on the board if at least one of its three hexes is land. Vertex adjacency (the three neighbouring vertices) follows from the edges.

## Edges

Each edge is named by one hex and one of three directions, `NE`, `E`, `SE` (the other three directions map onto a neighbour):

| Edge of `(q,r)` | Canonical edge |
|---|---|
| NE | `(q, r, NE)` |
| E | `(q, r, E)` |
| SE | `(q, r, SE)` |
| W | `(q-1, r, E)` |
| SW | `(q-1, r+1, NE)` |
| NW | `(q, r-1, SE)` |

Endpoints: `NE` joins corners N and NE of its hex; `E` joins NE and SE; `SE` joins SE and S. ID string: `"e{q},{r}{NE|E|SE}"`.

> The two tables above were derived geometrically and checked on 2026-12-20 with a throw-away script that maps every canonical ID to pixel coordinates (result: 54 distinct vertices, 72 edges, 30 coastal edges, 30 coastal vertices). **P3-M1 must still verify them in the real code**: build all vertices and edges from the 19 hexes, assert 54, 72 and 30 coastal counts, assert every vertex has 2 or 3 incident edges, every edge 2 endpoints, and that each hex has exactly 6 distinct corners and 6 distinct edges.

## Derived structure (computed once, cached, not stored in saves)

| Map | Meaning |
|---|---|
| `hexVertices[h]` | 6 vertex IDs |
| `hexEdges[h]` | 6 edge IDs |
| `vertexHexes[v]` | 1 to 3 land hexes |
| `vertexEdges[v]` | 2 or 3 incident edges |
| `vertexNeighbours[v]` | 2 or 3 adjacent vertices (for the distance rule) |
| `edgeVertices[e]` | the 2 endpoints |
| `edgeNeighbourEdges[e]` | edges sharing an endpoint (for road connection) |
| `coastEdges` | ordered ring of 30 coastal edges (clockwise) |

## Board data stored in `GameState`

```ts
interface Board {
  radius: 2;
  hexes: Record<HexId, { terrain: Terrain; token: number | null }>;   // token null on desert
  harbours: { edge: EdgeId; kind: 'generic' | Resource }[];           // 9 entries
  // harbour access vertices are derived from the edge's two endpoints
}
```

Topology is **not** stored; it is computed from `radius`. This keeps saves small and means changing the radius later (5-6 player extension) needs only a new generator.

## Rendering contract

`board-rendering` uses the same IDs. The renderer maps `(q, r)` to pixel positions with the standard pointy-top formula (`x = size·√3·(q + r/2)`, `y = size·1.5·r`) and vertices/edges from corners of the hex geometry. IDs are used as SVG element data attributes for hit-testing ([board-rendering](../05-interface-and-design/board-rendering.md)).

## Testing and Validation

- Counts 19/54/72/30/30/42 asserted against the topology builder.
- Property: for all edges, `edgeVertices` are `vertexNeighbours` of each other.
- Property: the ring `coastEdges` is a single closed cycle of length 30.
- Golden test: topology hash for radius 2 stored as a fixture.

## Related Documents

[board-generation](board-generation.md) · [building-rules](building-rules.md) · [scoring-and-victory](scoring-and-victory.md)
