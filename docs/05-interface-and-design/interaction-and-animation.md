# Interaction and Animation

> **Maturity:** Planning baseline v0.1 · **Area:** Interface · **Phases:** 4, 6 · **Last reviewed:** 2026-12-20

## Purpose

Specify input handling, feedback and animation so that the game feels responsive and physical without slowing play.

## As built (D-067, stage 3 of the interface rebuild)

`src/ui/game/show.ts` turns the new events into one "show" with a timeline; `use-show.ts` plays it. The view is updated at once and only the display waits. A newer show replaces the running one, so there is no queue.

| Time after the roll | What is on the screen |
|---|---|
| 0 to 0.6 s | Two cubes tumble onto the board. Ribbon "Rolling...", no spots, no dialog, old counts |
| 0.6 to 1.2 s | The dice lie still with the result under them |
| 1.2 s | The dice go to the ribbon above the buttons; tiles with the number light up; the player can act |
| 1.5 s on | Cards fly from the tiles to the tokens (own) or the pill (others), 0.5 s each and at most 0.7 s between the first and the last; each count goes up when its card lands |
| 1.1 s after the last | The tiles go out |

**A 7** is held 1.1 s longer, so that nobody misses it (D-074). When the dice lie still, two streaks of light run round the coast, the edge of the screen beats red three times and the result stands on a red ribbon with the robber. Only then, at 2.3 s, does anybody have to discard. A soft red glow stays round the island until the robber has moved. A Knight does not light it. With reduced motion the glow is still and the times are the same.

The starting resources use the same flights, once the new house has landed (0.56 s). A stolen card is shown in the middle for 1.3 s, then flies to the thief; only the thief and the victim see which card it is. The colours of a lit tile: gold pays out or can be chosen, red has the robber. While tiles pay out (a roll, or the starting cards) the rest of the board, sea included, lies under a dark layer with those tiles and the houses at their corners cut out (D-109, `TileDim.tsx`); it fades in over 0.18 s, not with reduced motion, and goes at once. The dice total of 1.2 s is longer than the 800 ms planned below, because the owner found the result hard to read. New houses and cities drop into place (D-070) with a puff of dust (D-071). A bought or played development card is shown like a stolen one: a bought one then flies to the card stack, and what it brings flies from it, or from the players who lose it. Not built: haptics, sound, and roads or the robber gliding into place.

## Input rules

| Input | Behaviour |
|---|---|
| Tap | Select a hex, vertex, edge, card or button. Targets at least 44 px; for dense board targets a larger invisible hit area is used (see [board-rendering](board-rendering.md)). |
| Drag (one finger) | Pan the board. A movement over 8 px cancels a pending tap. |
| Pinch / two-finger | Zoom 0.6x to 3x around the gesture centre; double-tap zooms in/out one step. |
| Long press | Shows a tooltip/details (hex info, piece owner, card text). |
| Hardware back (Android) | Per [layout-and-navigation](layout-and-navigation.md). |
| Keyboard | Everything reachable by Tab and Enter/Space (accessibility, desktop testing). |

Implementation uses **Pointer Events** with `touch-action: none` on the board and a small custom gesture layer; no heavy gesture library unless it earns its size.

## Placement interaction (build)

1. The player taps **Build → Road / Settlement / City** (or taps a highlighted spot directly).
2. All legal targets from `getLegalActions` glow (halo + pattern, not colour alone); illegal spots are inert.
3. Tap a target → a **preview piece** appears with a confirm button (or second tap) for costly or irreversible actions (REQ-UI-09). For roads during Setup or free roads, one tap places.
4. Tapping an illegal location gives a short shake and a toast naming the reason from the `RejectReason` (for example "Too close to another settlement").
5. After sending, the UI shows a pending state (spinner on the piece) until the host's update arrives or a 10 s timeout.

## Feedback

| Event | Visual | Haptic | Sound (optional) |
|---|---|---|---|
| Dice roll | Dice tumble 600 ms, then settle on values; highlight matching hexes | short tick | clatter |
| Production | Cards fly from hexes to the hand; hex pulses | light | soft pops |
| Build | Piece lowers into place | tap | thunk |
| Robber tried out | It is lifted over the tile, for the others too (D-130) | | |
| Robber put down | It falls onto the tile, with a little dust (D-130) | medium | thud |
| Tile found | The clouds over it lift and fade in 0.9 s (D-129) | | |
| Steal | Card slides between panels (card back for others) | light | |
| Trade complete | Cards swap | light | |
| Award change | Banner and badge move to the new holder | success | chime |
| Victory | Full-screen summary transition | | fanfare |
| Invalid action | Shake 160 ms + toast | error | |

Haptics via the platform adapter; unsupported platforms (iOS web) skip silently.

## Animation system

- Driven by **events**, not state diffs ([actions-and-events](../03-game-engine/actions-and-events.md)): an `AnimationQueue` plays event animations in order; the view store is updated immediately so the UI is never blocked on animation.
- Animate with CSS transforms and the Web Animations API; SVG attribute animation only where needed. Only `transform` and `opacity` are animated for performance.
- **Skippable**: tapping anywhere during a multi-step sequence fast-forwards it; opponent animations never block your input.
- **Budget:** each animation 480 ms or less except dice (800 ms) and victory; total queue time per action under about 1.2 s; the queue drops decorative animations when behind by more than 2 s.
- **Reduced motion:** the setting (and the OS `prefers-reduced-motion`) replaces movement with fades under 120 ms and removes shakes.

## Sound (D-077, D-078, D-092, D-093)

Thirty short effects, 172 KB together, no music. Eight belong to the [emotes](../06-application-features/emotes.md) (D-117): one each, and one for all badges that are sent. Five of them belong to the badges (D-111): one for a badge on the winner screen, four for the Starlight scene, whose lanterns play one sound at rising speeds. The budget is 170 KB (D-119) and full. Every phone plays them, except those about one player (`turn`, `discard`, `robber`, `offer`, `tick` and the badges), which only that player hears. A **volume slider** in the menu of the home and game screens sets how loud they are (D-092); it starts at full, the far left is silent, and letting go plays a short sound to judge by. The device remembers the volume, and a phone that had sound off before the slider starts at zero. Browsers allow sound only after the first tap.

| Sound | When |
|---|---|
| `turn` | It becomes this player's move |
| `start` | A new game begins and its board appears; not in a resumed game that has pieces |
| `dice`, `seven` | A roll; bells once a 7 lies still |
| `gain` | The first card of a flight arrives |
| `discard` | This player has thrown away cards after a 7 |
| `thud` | The robber touches the ground, heard by everybody (D-130) |
| `robber` | The robber lands on a tile next to a house or city of this player |
| `build` | A piece touches the board |
| `offer` | Somebody offers this player a trade |
| `card` | A development card is bought or played |
| `trade` | A trade with a player or the bank |
| `award`, `win` | Longest Road or Largest Army; the winner |
| `tick` | Once a second when the time of the player the game is waiting for runs out: the last 5 seconds, the last 3 before the roll. After a 7 it ticks for everybody who still has to discard (`src/ui/game/ticking.ts`, D-093) |
| `badge`; `badge-road`, `badge-rise`, `badge-lantern`, `badge-done` | This player's new badge on the winner screen; the steps of the Starlight scene |
| `tap`, `stop` | Any button; an unavailable button or a refused action |

Which sound belongs to which event is in `src/ui/game/sounds.ts`; the player is `src/platform/sound.ts`. The masters and the script that made them are in `assets-src/sounds/`, and `tools/make-sounds.py` compresses them into `public/sounds/`. The sounds of the emotes come straight from `assets-src/sounds/emotes.py`, the one of the start from `assets-src/sounds/start.py`. Every sound passes through one gain node, at the square of the slider's value, so that the middle sounds about half as loud. A sound never carries information that the screen does not show.

**Another tick:** the one in use is a dry wooden knock. Two others are in `assets-src/sounds/candidates/`: `tick-drop.wav` (a soft drop) and `tick-marimba.wav`. Copy one over `assets-src/sounds/tick.wav`, run `python tools/make-sounds.py` (needs `pip install lameenc`) and commit both files. `python assets-src/sounds/synth.py` makes all of them again.

## Performance expectations

60 fps panning on a mid-range 2021 phone; interaction latency under 100 ms from tap to visible response; no layout thrash. Budgets: [performance-budgets](../09-testing-and-quality/performance-budgets.md).

## Testing and Validation

Gesture unit tests with synthetic pointer events; Playwright touch emulation for tap vs pan thresholds; manual feel test on a low-end Android and an older iPhone in P4-M9 and P6-M3.

## Related Documents

[board-rendering](board-rendering.md) · [building-and-robber-interface](../06-application-features/building-and-robber-interface.md) · [accessibility-and-i18n](accessibility-and-i18n.md)
