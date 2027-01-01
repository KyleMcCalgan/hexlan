# Board Generation

> **Maturity:** Planning baseline v0.1 · **Area:** Engine · **Phases:** 3 · **Last reviewed:** 2026-12-20

## Purpose

Specify deterministic, fair, valid board generation from `(seed, config)` (handoff 6.3). Figures here were measured by `evidence/measure_payloads.py`.

## Requirements

REQ-ENG-03, REQ-ENG-04. Same seed and config must give an identical board on every device and every run.

## Inputs and outputs

`generateBoard(seed: string, options: BoardOptions) → { board: Board, rngState }`

`BoardOptions`: `layout: 'random' | 'beginner' | 'custom'` (`custom` comes with a `map`, see [Drawn maps](#drawn-maps-d-084)), `balance: 'standard' | 'strict'`. `terrainApart?: true` (D-120, see [Same terrain apart](#same-terrain-apart-d-120)). The config also holds `harbours: 'frame'`, the only value so far.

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
4. **Strict balance (the default since D-122).** Additionally, no two adjacent hexes share the same number. Measured acceptance **2.50%** (about 40 tries): still well within the cap, but repair is used more often.
5. **Harbours (frame).** The 9 harbours always stand in the same places, on random and beginner boards alike (DECIDED, D-080; until then the pattern started at a random place on the coast). Only the 9 types (4 generic, 5 specific) are shuffled over them. No two harbours share a vertex. The places are indexes 2, 6, 9, 12, 16, 19, 22, 26 and 29 of `topology().coastRing`:

   | Row from the top (0 to 4) | Tile in the row, from the left | Side of the tile |
   |---|---|---|
   | 0 | 0 | NW |
   | 0 | 1 | NE |
   | 1 | 3 | NE |
   | 2 | 4 | E |
   | 3 | 3 | SE |
   | 4 | 1 | SE |
   | 4 | 0 | SW |
   | 3 | 0 | W |
   | 1 | 0 | W |

6. **Harbours (random option).** Choose 9 coastal edges at random subject to no shared vertices and a minimum gap of 2. Offered later; not v1.0.
7. **Beginner layout (option).** A fixed, hand-balanced arrangement stored as data (our own design, not copied from the reference game) for first games. Contents decided in P3-M2; seed is unused except for turn order.

## Same terrain apart (D-120)

With `terrainApart` no two tiles of the same terrain touch, deserts included. It is off in every preset (D-122; it was on in releases 0.7.2 and 0.8.0), and the host can switch it on. It holds for all three layouts:

| Layout | How |
|---|---|
| Random and drawn maps | Only about 1 shuffle in 2,000 of the standard island fits by itself. So a shuffle is repaired: a tile that touches its like swaps with another one, picked by the seed, as long as that does not make it worse. The same code keeps 6 and 8 apart on drawn maps |
| Beginner | A second fixed island: 6 tiles differ from the first one, the numbers and harbours are the same |

Numbers and harbours are drawn afterwards, as without it. Measured on a desktop PC: 0.14 ms for an island in the middle, 3 ms at worst in 3,000.

**Off is no field at all.** Then a seed gives the same board as before the option (compared over 4,500 boards), so replays and unfinished games from older versions stay right and `RULES_VERSION` stays 3.

## Drawn maps (D-084)

With `layout: 'custom'` the land and the harbour places come from a map somebody has drawn ([map-editor](../06-application-features/map-editor.md)); terrain, numbers and kinds of harbour are drawn for every game. Code: `src/engine/board/map.ts` and `generate.ts`.

| What | Rule |
|---|---|
| Desert | One for every 19 tiles, rounded, at least one |
| Other terrain | Shares 4 forest, 4 pasture, 4 fields, 3 hills, 3 mountains. Tiles left over go to the largest remainders; the seed decides a tie. 19 tiles give exactly the standard set |
| Numbers | One 2 and one 12 to two of every other number, shared out in the same way |
| 6 and 8 | Never on neighbouring tiles. A shuffle on a big map almost never comes out right by itself, so wrong tiles are swapped with others until it does. `strict` also keeps equal numbers apart |
| Harbours | On the places of the map. Half of them, or one more, take one resource only (spread evenly over the five), the others take any; the kinds are shuffled over the places |
| Map | 10 to 60 tiles, at most 15 rows and 15 columns, at most 30 harbours. A harbour is on the coast, shares no corner with another and no water hex with another. Land in several pieces and lakes are allowed. Checked by the schema, so the host refuses a map that breaks this |

The standard boards are drawn as before; the same seed still gives the same standard board.

## Fairness checks (standard and beginner layouts)

| Check | Rule |
|---|---|
| Counts | Terrain and token multisets exact |
| Desert | Exactly one, token null |
| Red adjacency | No adjacent 6/8 |
| Equal numbers | None adjacent, unless switched off (D-122) |
| Same terrain | May touch, unless the host switches on `terrainApart` (D-120, D-122) |
| Fog | Does not change how the island is made, only what is shown of it ([fog](fog.md)) |
| Harbours | 9, each in its own place of the frame, types 4 generic + 1 of each resource |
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
- The harbour places are tested from the table above (row, tile, side), for the engine and as both boards draw them (`tests/ui/board-data.test.ts`).
- Property tests over 100,000 seeds: counts, no adjacent red, harbour validity, generation under 5 ms on a mid-range phone (budget).
- Statistical test: terrain-to-position distribution roughly uniform (chi-square) to catch shuffle bias.

## Related Documents

[board-representation](board-representation.md) · [setup-phase](setup-phase.md) · [configurable-rules](configurable-rules.md)
