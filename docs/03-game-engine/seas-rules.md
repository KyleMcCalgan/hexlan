# Seas Rules

> **Maturity:** In progress · **Area:** Game engine · **Phases:** 7 · **Last reviewed:** 2027-01-02

## Purpose

The rules that `config.seas` adds to the game ([ADR-016](../02-architecture/architecture-decisions/adr-016-expansions-as-rule-modules.md)). They are the published ones, in our own words; what those leave open is in [expansion-rulings](expansion-rulings.md). Code: `src/engine/seas/`.

## Ships

- A ship costs one lumber and one wool. Each player has 15.
- It lies on an edge with water on at least one side. An edge at the coast takes a road or a ship, never both.
- It continues from an own settlement or city, or from an own ship. A ship and a road only join at an own settlement or city. Nobody sails on past a building of somebody else.
- In the opening a ship may take the place of a road.
- The card for two free roads gives two roads, two ships, or one of each.
- Ships count for the longest route together with roads.

## Moving a ship

Once in the own turn, after the rolls, one ship may move to any place where its owner could build it. Not a ship that was built this turn, not one beside the pirate, and not to a place beside the pirate. It has to lie at an open end: a line of ships between two buildings of its owner is closed and stays (`isOpen`).

## The pirate

After a seven or a Knight the player moves the robber or the pirate. The pirate goes to any other sea hex or to the edge of the map (`pirateHex: null`). It takes a card by chance from one player with a ship on a side of its hex. While it is there, no ship can be built on those sides or leave them.

## Gold

A gold tile with the rolled number gives its settlements one and its cities two cards of their owner's choice from the bank. The game waits for all answers (`DECIDE`, the question `gold`). A robber on it blocks it.

## Islands

A player's first settlement on each island where nobody could begin brings bonus points, whoever else is there already. They stay, whatever happens to the settlement.

## Scenarios

| Id | Players | Target | What is special |
|---|---|---|---|
| `shores` | 2 to 4 | 14 | Everybody begins on the big island; 2 points for the first settlement on each small one |

Sizes, tiles, numbers and harbours of each map are data in `src/engine/seas/scenarios/`. Terrain and numbers are dealt at random inside each part of the map; red numbers never touch. The layout `beginner` always gives the same board. Without a desert the robber begins on the tile with the 12. Two players use the map for three and the [published rules for two](two-players-official.md).

## Related documents

[rules-reference](rules-reference.md) · [robber-rules](robber-rules.md) · [scoring-and-victory](scoring-and-victory.md)
