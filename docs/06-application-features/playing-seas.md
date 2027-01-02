# Playing Seas

> **Maturity:** Built, waits for the owner's playtest · **Area:** Features · **Phases:** 7 · **Last reviewed:** 2027-01-02

## Purpose

How the Seas rules look on the screen. The rules are in [seas-rules](../03-game-engine/seas-rules.md) and [two-players-official](../03-game-engine/two-players-official.md), the drawing of the board in [board-rendering](../05-interface-and-design/board-rendering.md). Checked in tests and in Chromium only, **not on a phone**.

## Choosing it

- **Alone:** Play, Against the computer, Seas. One scenario and one opponent for now, called Simple, so nothing else has to be chosen.
- **Together:** the host picks Classic or Seas in the lobby. A scenario brings its own map, points and rules; the rules page shows what was changed.

## On the board

| What | How |
|---|---|
| Ship | Tap a free edge at sea. On a coast where a road fits as well, the card asks "Road" or "Ship" in place of the tick |
| Moving a ship | Tap a ship that can move: it is in the hand, and only its new places are offered. A cross puts it back. A ship that cannot move says why |
| Robber or pirate | Both can be tapped at once. A button sends the pirate off the map and asks once more, because nothing on the board shows what it does |
| Trying a place | Everybody sees where the robber or the pirate is being tried (D-130) |
| Gold | A sheet asks for the cards; they fly from the gold field to the hand |
| Neutral piece | After the own piece its places light up. Where both colours fit, the card asks which |
| Trade tokens | A round button with the number of tokens opens the three ways to use them, each with its price or the reason why not |
| Second roll | The first number stays beside the dice, and the ribbon says "Roll again" |
| Points | The scoreboard has a column for islands; costs and pieces left include ships |

Short hints appear the first time somebody can build a ship, finds gold or places a neutral piece.

## Code

`src/ui/seas/` is fetched when it is needed (`on-demand.tsx`, `use-kit.ts`); `model.ts` says what can be tapped and what a tap does, without React. Classic never loads it. Texts are in `src/i18n/seas-en.ts`, and the rulebook has chapters 15 to 18 ([tutorial-and-help](tutorial-and-help.md)).

## Known limits

- Ships behind a city are partly hidden, and ships and the pirate crowd the signs of harbours.
- A neutral colour can be close to a grey that a player has chosen; the light bands tell them apart.
- Results are kept apart from Classic, and there are no badges for Seas.

## Testing and Validation

`tests/e2e/seas.spec.ts` (12 flows, upright and sideways), `tests/ui/seas-*.test.ts`, `tests/ui/show.test.ts`, `tests/session/fog.test.ts` (the pirate in the hand) and `tests/ui/help.test.ts` (the pictures of the rulebook against the engine).

## Related Documents

[seas-rules](../03-game-engine/seas-rules.md) · [playing-against-the-computer](playing-against-the-computer.md) · [phase-7](../12-project-management/phases/phase-7-expansions.md)
