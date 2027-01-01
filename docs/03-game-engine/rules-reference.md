# Rules Reference

> **Maturity:** Planning baseline v0.1 · **Area:** Engine · **Phases:** 3, 4 · **Last reviewed:** 2026-12-20

## Purpose

The single, authoritative statement of the rules the engine implements, written in our own words. If code and this document disagree, one of them is a bug; open an issue and fix both.

## Scope

Standard 3 to 4 player game. Two-player adaptations are in [two-player-rules](two-player-rules.md). Variants are in [configurable-rules](configurable-rules.md), and hidden tiles in [fog](fog.md).

## Status

The handoff does not specify the rules; they follow the well-known genre conventions. Everything below is **PROPOSED** and must be **confirmed by the owner** against the rulebook they own (Q-12) before P3-M3. Items that depend on a fine rule detail are marked **[CONFIRM]**. The numbers in the "Components" table were checked by `evidence/measure_payloads.py`.

## Components

| Item | Count | Notes |
|---|---|---|
| Land hexes | 19 | Radius-2 hexagon: 1 + 6 + 12 |
| Terrain | 4 forest, 4 pasture, 4 fields, 3 hills, 3 mountains, 1 desert | Produce lumber, wool, grain, brick, ore, nothing |
| Number tokens | 18 | 2 and 12 once each; 3, 4, 5, 6, 8, 9, 10, 11 twice each; 58 pips in total |
| Harbours | 9 | 4 generic (3:1), 5 specific (2:1, one per resource), always in the same nine places ([board-generation](board-generation.md)); the types are shuffled |
| Resource cards | 95 | 19 of each of the 5 resources (the bank) |
| Development cards | 25 | 14 knight, 5 victory point, 2 road building, 2 year of plenty, 2 monopoly |
| Pieces per player | 15 roads, 5 settlements, 4 cities | |
| Special awards | Longest Road, Largest Army | 2 VP each |
| Dice | 2 six-sided | Engine draws from the PRNG |
| Robber | 1 | Starts on the desert |

## Costs

| Build | Cost | VP |
|---|---|---|
| Road | 1 brick, 1 lumber | 0 |
| Settlement | 1 brick, 1 lumber, 1 wool, 1 grain | 1 |
| City (upgrade a settlement) | 3 ore, 2 grain | 2 (replaces the settlement's 1) |
| Development card | 1 ore, 1 wool, 1 grain | see card |

## Game flow

```mermaid
stateDiagram-v2
    [*] --> SetupRound1: board generated, seats ordered
    SetupRound1 --> SetupRound2: each seat places settlement + road (forward order)
    SetupRound2 --> Turns: each seat places settlement + road (reverse order), gets starting resources
    state Turns {
        [*] --> PreRoll
        PreRoll --> Production: roll 2..6, 8..12
        PreRoll --> Discard: roll 7 and someone holds more than the limit
        PreRoll --> RobberMove: roll 7, no discards
        Discard --> RobberMove
        RobberMove --> Steal: moved next to an opponent building
        RobberMove --> Main: no one to steal from
        Steal --> Main
        Production --> Main
        Main --> Main: build, trade, play a card
        Main --> [*]: end turn
    }
    Turns --> GameOver: a seat has 10 or more VP on its own turn
```

## 1. Setup

1. Generate the board ([board-generation](board-generation.md)). Place the robber on the desert.
2. Decide seat order: random from the seed, or host-chosen.
3. **Round 1** in seat order: each seat places one settlement, then one road touching it.
4. **Round 2** in *reverse* seat order: each seat places a second settlement then a road touching it. The second settlement must not be placed on the first (distance rule) but need not be connected to it.
5. After placing the second settlement, a seat receives **one resource card per adjacent resource hex** (desert gives nothing).
6. The first seat in order then takes the first normal turn.

Setup placements obey the **distance rule**: no settlement or city may be on a vertex adjacent (one edge away) to another settlement or city. Setup placement does not require a connecting road.

## 2. A normal turn

1. **Pre-roll.** The seat may play one *knight* card before rolling (see section 6). Otherwise it must roll.
2. **Roll** two dice; sum 2 to 12.
3. **Resolve the roll:**
   - **Not 7:** every hex with the rolled number that does not hold the robber produces for each adjacent settlement (1 card) and city (2 cards), to its owner, from the bank.
   - **7:** nobody produces. Section 4 applies.
4. **Main phase** in any order: trade, build, buy and play development cards (limits below).
5. **End turn.**

### Bank shortage

If the bank does not hold enough of a resource to pay everyone entitled to it from one roll:
- If **only one seat** is entitled to that resource, it receives whatever remains.
- If **two or more seats** are entitled, **nobody** receives that resource.
Other resources on the same roll are paid normally. A single resource's shortage never affects another's. **[CONFIRM]**

## 3. Building

| Piece | Placement rules |
|---|---|
| Road | On an empty edge connected to the seat's own road, settlement or city. A road may not pass through a vertex holding an opponent's settlement or city when continuing from the other side (an opponent building interrupts connection through that vertex). |
| Settlement | On an empty vertex that satisfies the distance rule and is connected to the seat's own road. |
| City | Replaces one of the seat's own settlements; the settlement piece returns to the supply. |

Piece limits: 15 roads, 5 settlements, 4 cities per seat. A seat with no pieces left of a kind cannot build it.

## 4. Rolling a 7: the robber

1. **Discard.** Every seat holding **more than 7** resource cards (the configurable *discard limit*) discards **half, rounded down**, choosing which. Discards happen simultaneously in the UI; the engine processes them in seat order after all required discards are submitted.
2. **Move the robber.** The rolling seat moves the robber to a **different** land hex.
3. **Steal.** If any *other* seat has a settlement or city adjacent to the new hex, the rolling seat takes **one random resource card** from one chosen such seat (random choice via the PRNG). Seats with no cards cannot be stolen from.
4. A hex holding the robber produces nothing.

Moving the robber with a knight card follows steps 2 and 3 only (no discards).

## 5. Trading

| Kind | Rule |
|---|---|
| **Domestic** | Only the seat whose turn it is may propose; the other seats may accept or decline. Trades are resources for resources, any quantities; **trades between two non-active seats are not allowed**. A trade must give and receive at least one card each. A seat cannot offer cards it does not hold. |
| **Bank 4:1** | Give 4 identical resources, take 1 of any other type. |
| **Harbour 3:1** | If the seat has a settlement or city on a generic harbour: give 3 identical, take 1. |
| **Harbour 2:1** | If on a specific harbour: give 2 of that resource, take 1 of any other. |

The two harbour rates are the defaults; the host can change them (`portRates`, [configurable-rules](configurable-rules.md)). Harbour access is the best rate available among the seat's harbours. The bank cannot trade a resource it has run out of. Trading may be done before or after building on the main phase, any number of times.

## 6. Development cards

| Card | Count | Effect |
|---|---|---|
| Knight | 14 | Move the robber and steal as in section 4. Counts toward Largest Army. |
| Victory point | 5 | 1 VP, kept hidden; counted at win time. |
| Road building | 2 | Place 2 roads for free (as many as possible if only one legal spot or one piece remains). |
| Year of plenty | 2 | Take any 2 resources from the bank (if available). |
| Monopoly | 2 | Name a resource; every other seat gives all of its cards of that type to the player. |

Rules:
- A purchased card **may not be played in the turn it was bought**, except that a victory point card may be revealed at once if doing so wins.
- **One non-VP development card per turn.** A knight may be played before rolling. Victory point cards are not "played" and have no limit.
- Buying draws the top card of the shuffled deck; the deck order is secret.
- When the deck is empty no more can be bought.

## 7. Awards

- **Longest Road** (2 VP): a continuous chain of at least **5** road segments. The holder with the longest chain keeps it unless another seat builds a strictly longer chain. An opponent's settlement or city on a vertex interrupts a chain through that vertex. Loops count each road once. If the holder's chain is broken and now ties or is exceeded, the award is recalculated (see [scoring-and-victory](scoring-and-victory.md); the multi-way tie after a break is **[CONFIRM]**).
- **Largest Army** (2 VP): the first seat to have played **3 or more** knights; passes only to a seat with strictly more.

## 8. Victory

A seat wins when it has **at least 10 victory points** (configurable target) at any moment during its **own turn**. VP = settlements (1) + cities (2) + awards (2 each) + hidden VP cards. The engine checks after every action that can change points and ends the game immediately.

## Rule decisions with a recorded default

| Topic | Default | Alternatives (config) |
|---|---|---|
| Victory target | 10 | 3 to 20 |
| Discard limit | 7 | 5 to 12 |
| Starting resources | Per setup round 2 | Fixed starting hand |
| Friendly robber | on with 2 players, off with 3 or 4 (D-120) | on: robber cannot be placed on hexes of seats with 2 or fewer VP |
| Trade restriction | Standard | Bank-only, no domestic trade |
| Board | Random seeded | Fixed beginner layout |
| Tiles with equal numbers | Never next to each other (D-122) | Anywhere, but 6 and 8 never touch |
| Tiles of the same terrain | Anywhere (D-122) | Never next to each other (D-120) |

## Constraints and Limitations

This reference does not reproduce the official rulebook text; we describe mechanics in our own words ([legal-and-ip](../01-project-overview/legal-and-ip.md)). The marked **[CONFIRM]** items must be settled by the owner before coding the rule they govern.

## Testing and Validation

Each numbered rule above has at least one unit test whose name starts with its section number, for example `rules §4.1 discards half rounded down`. See [game-engine-testing](../09-testing-and-quality/game-engine-testing.md).

## Related Documents

[engine-overview](engine-overview.md) · [scoring-and-victory](scoring-and-victory.md) · [two-player-rules](two-player-rules.md)

## Open Questions

Q-12 confirm the **[CONFIRM]** items; Q-05 two-player rules; Q-13 whether to permit trades between non-active seats (default no).
