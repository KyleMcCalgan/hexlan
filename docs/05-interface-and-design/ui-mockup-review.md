# UI Mockup Review and Build Notes

> **Maturity:** Working note v0.1 · **Area:** Interface · **Phases:** S1, 4 · **Last reviewed:** 2026-12-22

## Purpose

Record the review of the nine generated mockup sheets, the changes to make when building them, and what the builder needs to know. Where a mockup and this note disagree, this note wins.

## Reference images

In `references/ui-mockups/`, on the owner's machine only (git-ignored: the repository is public and the mockups' drawn board is not our art).

| File                      | States                                                                      |
| ------------------------- | --------------------------------------------------------------------------- |
| `1-turn-flow.png`         | Your move, before the roll, dice result, waiting                            |
| `2-setup.png`             | Settlement, road, starting resources, waiting                               |
| `3-building.png`          | Build and buy, road, city, free roads                                       |
| `4-trading.png`           | Player offer, bank, waiting for answers, incoming offer, unaffordable, done |
| `5-rolling-a-seven.png`   | Discard, waiting, move robber, steal, result                                |
| `6-development-cards.png` | Cards, buy, play each kind                                                  |
| `7-info-and-menus.png`    | Opponent, scoreboard, hex info, menu, Longest Road                          |
| `8-special-screens.png`   | Paused, connection lost, won, summary                                       |
| `9-menus-and-lobby.png`   | Portrait: home, lobby, rules and options, add a player                      |

The joining phone's screens and the in-lobby connection problems were not mocked up; build them in the same style.

## Keep

- The landscape layout: menu top-left, dice and status ribbon top-centre, opponent pills top-right, five resource tokens down the left, card stack bottom-left, Trade, Build and End turn bottom-right.
- One gold primary button. Grey buttons with a reason when unavailable.
- Placing: highlighted spots, tap for a preview, then tick or cross.
- Gain and loss badges on the tokens, and short toasts in place of a log.
- Glossy buttons, pill counters, ribbon-titled cream dialogs.

## Change

| #   | Change                                                                                                                                                   | Why                                                                                           |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| 1   | Draw the board with the 3D renderer. Ignore the drawn board, its tokens and harbour markers                                                              | It is the real board (D-062)                                                                  |
| 2   | Frame the board inside the free area between the controls, ports included                                                                                | The pills and buttons would cover corners and docks                                           |
| 3   | While a dialog is open, hide the bottom-right buttons and dim everything behind. One centred dialog that scrolls if needed, clear of the resource tokens | The mockups overlap pills, dice and buttons differently each time, and will not fit 640 x 360 |
| 4   | Text at least 12 px (14 px preferred), targets at least 48 px                                                                                            | Card, discard, scoreboard and summary text is too small                                       |
| 5   | Player trade: two rows of five large resource tiles; tap to add one, a minus badge to remove. Keep the recipient chips, drop "Open to all"               | The mockup's steppers are too small to tap, and the switch repeats the chips                  |
| 6   | Bank rates come from `hints.bankRates`. A 3:1 port applies to every resource without a 2:1 port                                                          | The mockup shows one 3:1 resource among 4:1 ones                                              |
| 7   | Paused game: the host gets "Reconnect <name>"; others see that they are waiting. No "Wait" button                                                        | "Wait" does nothing; only the host can reconnect a seat                                       |
| 8   | Menu: Resume, Rules, Log, Leave. No Save, Settings or Diagnostics yet                                                                                    | Those do not exist                                                                            |
| 9   | Scoreboard shows points, awards, bank, deck and pieces left. No dice chart. The end screen shows standings only for now                                  | Too dense; keep it to what the game already provides                                          |
| 10  | No "Pips" button                                                                                                                                         | The number cards already show the chances                                                     |
| 11  | Longest Road: the previous holder loses the badge, not their pill                                                                                        | The mockup greys out the whole player                                                         |
| 12  | Add a way to see the board as text (kept from the current screen)                                                                                        | Accessibility                                                                                 |

## Menus, lobby and pairing (sheet 9)

The portrait style is good: sea background, ribbon-titled cream panel, one gold button. The mockup leaves out things the app does today. **Keep every existing function.**

| Screen       | Change                                                                                                                                                                                                                                                                              |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| All          | No settings gear (no settings exist). Show the menu button only where it has entries: About, design gallery, install guide                                                                                                                                                          |
| Home         | Keep the update chip, the name hint, "Rejoin" and "Return to game". Show "Ready offline" only when it is true (the existing badge)                                                                                                                                                  |
| Lobby        | Add the player's own Ready / Not ready button, Close lobby or Leave, and the rules summary. Tapping a seat opens rename, colour and (host) remove. Non-hosts see "View rules" and no Start button                                                                                   |
| Rules        | Keep all five presets (Standard, Quick, Long, Beginner, Two players). Put seat order, board layout and balance, discard limit, starting cards, Longest Road, Largest Army and the two-player bank rate under "More rules". "Player trading" is `tradeMode`. Read-only for non-hosts |
| Add a player | Keep two clear steps: the code, then the camera. Keep paste-a-code, the confirmation code, Cancel, and the preparing, connecting, joined and failed states with the connection report. Keep the QR plain black on white and as large as the screen allows                           |
| Join         | Same style: scan the host's code, then show yours with the confirmation code                                                                                                                                                                                                        |

Seat shapes: circle, triangle, hexagon and square, one per seat, used in the lobby and in the game.

## Player colours

The mockups use purple, red, cyan and green. The 3D board uses blue, red, pink and white (`palette.ts`), and the app's labels say red, blue, green and orange. **Working default:** use the board's four everywhere, with a shape per seat in the controls. On the 3D board seats still differ by colour only (D-061), which fails the accessibility rule and needs a further cue before release.

## Owner feedback after stage 1 (2026-12-22)

Done at once: see D-065 in the [decision-log](../12-project-management/decision-log.md). Stages 2 (D-066), 3 (D-067), 4 (D-069), 5 (D-071) and 6 (D-073) are built. The requests were:

| Stage | Request |
|---|---|
| 2 | Build **directly on the board**, like the opening: on your turn, when you can pay for it, the places where you may legally build a road or settlement or upgrade to a city can be tapped without opening Build first. Keep the preview with tick and cross, because one tap would spend cards. The Build dialog stays for costs and buying cards |
| 3 | After a roll: a very short dice animation, then a highlight of the tiles (or numbers) that produced, then the resources moving to the player's tokens |
| 4 | The trade dialog had its old content; since D-069 it follows the mockup |

## Owner feedback after stage 4 (2026-12-22)

Done at once, see D-070. It overrides the mockups and the lists above: no Build button, dice and turn ribbon beside the action buttons, the whole screen dark behind a dialog, and other players' numbers in a drawer under their pills.

## Owner feedback before stage 5 (2026-12-22)

The owner said the game looks good and asked for a very small puff of smoke when a house or city lands, and for opening the trade dialog by tapping a resource (both D-071). The message broke off at "and within this trade menu"; the owner later said to ignore that.

## Owner request for stage 6 (2026-12-22)

The end screens should be thorough, so change 9 above no longer holds for them: they have a dice histogram, robber and discard counts and a picture of the development cards that were used or never used (D-073). Since D-075 each subject has a page of its own, chosen at the left; the winner screen follows mockup 8.3 without Play again, which does not exist. The scoreboard during the game still has no dice chart.

## Build notes

- The renderer and its models are in `src/board3d/` (moved from the prototype, D-063). It draws from plain data and knows no game rules.
- Tap detection and legal-spot buttons exist; so do previews with tick and cross (D-066). Approach used: project corner, edge and tile positions to screen coordinates and put real HTML buttons there, which keeps keyboard access and the existing tests.
- Terrain: forest=timber, pasture=fleece, fields=grain, hills=clay, mountains=stone, desert=barren.
- Pieces: settlement=camp, city=town, road=road.
- Positions: corner 0 is north, then clockwise. Engine vertex `vq,rN` is corner 0 of hex (q,r) and `vq,rS` is corner 3. Engine edges `NE`, `E`, `SE` are road corners 0, 1, 2.
- Fonts are already bundled: Bagel Fat One (headings, buttons) and Nunito (D-060).
- Three.js is adopted by [ADR-011](../02-architecture/architecture-decisions/adr-011-3d-board-in-the-app.md); the phone test is outstanding. It loads lazily; the JavaScript budget is 250 KB gzip ([performance-budgets](../09-testing-and-quality/performance-budgets.md)). Keep the SVG board as the fallback.
- The glossy style is recorded as D-064 in [design-system](design-system.md).

## Related Documents

[ui-state-mockup-prompts](ui-state-mockup-prompts.md) · [board-3d-prototype](board-3d-prototype.md) · [layout-and-navigation](layout-and-navigation.md)
