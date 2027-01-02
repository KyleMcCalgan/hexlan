# Expansion Rulings

> **Maturity:** In progress · **Area:** Game engine · **Phases:** 7 · **Last reviewed:** 2027-01-02

## Purpose

Where the published rules of the two expansions say nothing, or leave something open, and what Hexlan does. Everything that is not listed here follows the published rules. Each ruling has an id, which code and tests name.

## Both

| Id | Open point | Ruling |
|---|---|---|
| XR-01 | Several players choose cards from the bank at once (gold) and a resource may run out | If the bank has enough of everything for all choices, all choose at the same time. Otherwise they choose one after the other, in turn order from the player who rolled |
| XR-02 | The bank holds fewer cards than somebody may choose | They take what there is |
| XR-03 | A player's points reach the target in somebody else's turn | They win when their own turn begins, as in Classic |

## Seas

| Id | Open point | Ruling |
|---|---|---|
| XR-10 | A ring of ships that touches none of the owner's settlements or cities | Every ship of it is open (published answer, listed here because the rulebook lacks it) |
| XR-11 | Water at the edge of the map | Ships may be built there; the pirate stands on sea hexes of the map only |
| XR-12 | Ships in the [published rules for two](two-players-official.md), which speak of roads only | Building or moving a ship places nothing for a neutral colour; neutral colours have no ships |
| XR-16 | The friendly robber option, which is not a published rule, and the pirate | The pirate spares the same players |
| XR-13 | Those rules send the robber to the desert, and the map has none | It leaves the board until it is moved again (the publisher says so for another variant). In fog only a desert that lies open counts |
| XR-14 | A settlement that is beside a desert and at the coast | It brings the tokens for both |
| XR-15 | The roads and settlements of the opening | They place nothing for a neutral colour, but bring tokens |

## Castles

| Id | Open point | Ruling |
|---|---|---|
| XR-20 | An improvement to the fourth or fifth level when all cities carry a metropolis already | Not possible without a city that is free for it, unless the player holds the metropolis of this very kind |
| XR-21 | Nobody has a city and nobody an active knight when the attack comes | Nothing happens and nobody is rewarded |
| XR-22 | A card takes two things from a player who has one | They give what they have |

## Related documents

[rules-reference](rules-reference.md) · [ADR-016](../02-architecture/architecture-decisions/adr-016-expansions-as-rule-modules.md) · [two-player-rules](two-player-rules.md) Â· [seas-rules](seas-rules.md) Â· [two-players-official](two-players-official.md)
