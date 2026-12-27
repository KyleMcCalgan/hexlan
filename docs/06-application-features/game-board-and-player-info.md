# Game Board and Player Information

> **Maturity:** Planning baseline v0.1 · **Area:** Features · **Phases:** 4 · **Last reviewed:** 2026-12-20

## Purpose

What the player sees and can read on the main game screen: board, own hand, opponents, turn state and connection state.

## Board

Rendered per [board-rendering](../05-interface-and-design/board-rendering.md). Always visible: terrain with patterns, number tokens with pips, harbours and ratios, roads, settlements, cities, robber. A **hex info** popover (long press) shows terrain, token, probability and the pieces adjacent.

Overlays (toggles in the pause sheet):
- **Pips overlay:** best opening spots during setup.
- **Production highlight:** hexes matching the last roll glow briefly.
- **Last action ping:** a short marker on the most recent placement.

## Own hand (private)

- Resource cards grouped by type with counts (five tiles with icon, pattern and number).
- Development cards in a separate row; each card shows type, playable/not-yet-playable/played state and a short reminder of the rule on tap.
- Hidden victory point cards are shown only to the owner and are counted in a private "total" value.
- The hand is **never rendered on a shared screen in hot-seat** except during that player's turn (pass-device screen).

## Opponent panels (public)

Name, colour+shape, **public VP**, number of resource cards, number of development cards (unplayed), knights played, longest road length, badges for Longest Road and Largest Army, connection dot, "their turn" marker. Tapping a panel shows what is known: played development cards, pieces left, trade history with you.

## Turn state

| Phase | Display |
|---|---|
| Your turn, before roll | Big **Roll dice** button; optional knight card |
| Rolling | Dice animation, result |
| 7 rolled | "Discard N cards" overlay (for seats owing) or "Waiting for X to discard" |
| Robber | "Move the Robber" with hex highlights, then victim picker |
| Main | Action bar enabled; **End turn** |
| Not your turn | Dim action bar; show whose turn it is and what they are doing ("Sam is choosing where to build") |
| Paused | Overlay naming missing seat(s) |

## Tallies

A compact **scoreboard** is available from the top bar: VP per seat with a breakdown (settlements, cities, awards, public development cards), the dice histogram (since game start), bank counts, development deck count, pieces remaining for you.

## Connection indicator (network games)

A single dot per player panel: green (online), amber (unstable), grey (offline); the top bar shows overall health and, for clients, your latency category (good/slow/lost). Tapping opens the diagnostics sheet.

## Privacy guarantees

The UI only receives the view for its seat ([game-state](../03-game-engine/game-state.md)); there is no hidden DOM or store field holding another player's cards. A test inspects the client store and DOM for any other seat's private values.

## Testing and Validation

Component tests with fixture views (each phase); privacy test; screenshot comparison for the five turn states at three sizes.

## As built (D-073, stage 6 of the interface rebuild)

| Panel | Opened by | Shows |
|---|---|---|
| Scoreboard | Your own points, or the menu | Everybody's points, awards, cards and connection, the bank, the deck, and your pieces left |
| Player | An opponent's pill | Points, awards, numbers of cards, development cards played, pieces left, and "Trade" on your turn |
| Tile | A tap on the tile's number | Terrain and what it pays, the chance of its number, who has houses on it, whether the robber is there |
| Longest Road, Largest Army | By itself | A banner when the award changes hands, naming who had it before. Only the badge moves |
| Menu | Menu button | Look up: scoreboard, statistics, log, costs, rulebook, game options. Settings: volume, board, emotes or the computer's pace, saving a drawn map. Then leave and resume (D-119). Leaving, and closing the game as host, asks first |
| Paused | By itself | Who is missing. The host gets "Reconnect"; the others see that they are waiting |
| Connection lost, game closed | By itself | What happened and the way back |

Your own numbers stand beside your points, in both layouts: resource cards in hand (red above the limit of a 7), knights played and longest road, gold for an award you hold. They are pictures like the opponents' numbers, without development cards, which are in the stack (D-109).

A red line around your resource tokens means that you hold more cards than are safe on a 7 (D-074).

The tile card opens with a tap rather than the long press planned above. While pieces can be placed, the spots come first. No panel shows anything a player could not already know.

## First version (S1-M6, SUPERSEDED)

Kept for history. The interface rebuild (S1-UI, D-063 to D-075) replaced these screens; the section above is right.

Built as plain components in `src/ui/game` and `src/ui/screens/GameScreen.tsx` ([D-057](../12-project-management/decision-log.md)): the island as an interactive SVG (tiles, tokens, harbours, pieces, robber, legal spots), a text list of the board, the players panel (points, cards, development cards, knights, road length, pieces left, awards, offline), your hand and the bank, the turn prompt and last roll, an event log, the pause panel with Reconnect, and the end panel. Trading, development cards, discard and steal are in their own panels ([trading-interface](trading-interface.md), [development-card-interface](development-card-interface.md), [building-and-robber-interface](building-and-robber-interface.md)). No zoom, no animation, no sound, no tutorial, no history screen. Checked in Chromium e2e at 390 x 844 with an axe scan; no device has seen it.

## Related Documents

[layout-and-navigation](../05-interface-and-design/layout-and-navigation.md) · [building-and-robber-interface](building-and-robber-interface.md) · [game-history-and-summary](game-history-and-summary.md)
