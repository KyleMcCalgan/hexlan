# Board Generation

> **Maturity:** Planning baseline v0.1 · **Area:** Engine · **Phases:** 3 · **Last reviewed:** 2026-12-20

## Purpose

Specify deterministic, fair, valid board generation from `(seed, config)` (handoff 6.3). Figures here were measured by `evidence/measure_payloads.py`.

## Requirements

REQ-ENG-03, REQ-ENG-04. Same seed and config must give an identical board on every device and every run.

## Inputs and outputs

`generateBoard(seed: string, options: BoardOptions) → { board: Board, rngState }`

`BoardOptions`: `layout: 'random' | 'beginner'`, `balance: 'standard' | 'strict'`, `harbours: 'frame' | 'random'`.

A string seed is hashed to the 128-bit PRNG state (xmur3 or equivalent; fixed and tested). The same PRNG then continues into the game's state so the full game is determined by the seed.

## Algorithm

```mermaid
flowchart TD
    A[Seed -> PRNG] --> B[Shuffle 19 terrain tiles into the 19 hex positions]
    B --> C[Build token list: 18 tokens]
    C --> D["Shuffle tokens onto the 18 non-desert hexes"]
    D --> E{"Valid?\nno adjacent 6/8\n(strict: no equal neighbours)"}
    E -- no, try < 200 --> D
    E -- no, tries exhausted --> F["Deterministic repair:\nswap tokens until valid"]
    E -- yes --> G[Place harbours on the coast ring]
    F --> G
    G --> H[Validate whole board]
    H --> I[Return board and rng state]
```

1. **Terrain.** Multiset: 4 forest, 4 pasture, 4 fields, 3 hills, 3 mountains, 1 desert. Fisher-Yates over the 19 positions.
2. **Tokens.** Multiset: 2, 12 once; 3, 4, 5, 6, 8, 9, 10, 11 twice. Shuffle and assign to non-desert hexes in a fixed positional order (the order of the hex list sorted by `(r, q)`), so assignment is deterministic.
3. **Balance rule (standard).** No two **red** tokens (6 and 8) on adjacent hexes. Measured acceptance of pure rejection sampling: **13.66%** (about 7.3 tries on average). Cap at **200 tries**, after which a deterministic repair pass swaps offending tokens with the lowest-pip neighbours until valid. Failure to repair is a bug (assert; covered by tests over 100,000 seeds).
4. **Strict balance (option).** Additionally, no two adjacent hexes share the same number. Measured acceptance **2.50%** (about 40 tries): still well within the cap, but repair is used more often.
5. **Harbours (frame).** There are 9 harbour slots on the 30-edge coastal ring. Walk the ring clockwise from a seeded start offset using the gap pattern `3, 3, 4, 3, 3, 4, 3, 3, 4` (sum 30), placing a harbour on the edge at each step. Gaps of 3 or more guarantee that no two harbours share a vertex. Shuffle the 9 types (4 generic, 5 specific) over the slots. **PROPOSED**; the pattern is chosen to resemble the genre's frame, not to copy any specific layout.
6. **Harbours (random option).** Choose 9 coastal edges at random subject to no shared vertices and a minimum gap of 2. Offered later; not v1.0.
7. **Beginner layout (option).** A fixed, hand-balanced arrangement stored as data (our own design, not copied from the reference game) for first games. Contents decided in P3-M2; seed is unused except for turn order.

## Fairness checks (all layouts)

| Check | Rule |
|---|---|
| Counts | Terrain and token multisets exact |
| Desert | Exactly one, token null |
| Red adjacency | No adjacent 6/8 |
| Harbours | 9, no shared vertex, types 4 generic + 1 of each resource |
| Resource spread | Each resource appears on at least 2 hexes (always true) |
| Spot quality (informational) | Compute the best opening vertices' pip totals and log the spread; not a hard rule in v1.0 |

## Quality metrics for simulation

`simulation-and-bots` records per-seed: pips available at the best opening, spread of the top 8 vertices, first-player advantage. Boards with extreme spread are not rejected in v1.0 but the metric feeds Q-14 (whether to add a hard fairness rule).

## Determinism hazards

- Never iterate `Object.keys` order of numeric-like keys; use sorted arrays.
- Use integer arithmetic for the PRNG (`Math.imul`, `>>> 0`); never floats for decisions beyond `next()` scaling, and scale with a fixed formula covered by test vectors.
- The ordering of hexes, vertices and edges lists is defined by the sorted ID strings, never insertion order of maps.

## Testing and Validation

- Golden boards for 20 fixed seeds (hash) as fixtures; changing them requires bumping `RULES_VERSION`.
- Property tests over 100,000 seeds: counts, no adjacent red, harbour validity, generation under 5 ms on a mid-range phone (budget).
- Statistical test: terrain-to-position distribution roughly uniform (chi-square) to catch shuffle bias.

## Related Documents

[board-representation](board-representation.md) · [setup-phase](setup-phase.md) · [configurable-rules](configurable-rules.md)
