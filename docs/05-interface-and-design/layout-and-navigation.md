# Layout and Navigation

> **Maturity:** Planning baseline v0.1 · **Area:** Interface · **Phases:** 4 · **Last reviewed:** 2026-12-20

> **Superseded in part by [D-051](../12-project-management/decision-log.md):** remove the 'Hot-seat game setup' branch from Home. Until the visual overhaul the UI is a plain placeholder (slice S1).

## Purpose

Define screens, how users move between them, and how the game screen is laid out on a phone (the primary device), tablets and landscape.

## Navigation model

There is **no URL router**. GitHub Pages has no SPA fallback and the Capacitor build serves local files, so navigation is an in-memory **screen state machine** held in a store, with the browser/Android back button handled explicitly (REQ-DIST-06, F-14). Deep links are not needed.

```mermaid
flowchart LR
    Home["Home (menu)"] --> Host["Host: set up game"]
    Home --> Join["Join: scan"]
    Home --> Local["Hot-seat game setup"]
    Home --> Resume["Saved games"]
    Home --> Settings
    Home --> Rules["Rules and help"]
    Home --> About["About and licences"]
    Host --> Lobby
    Join --> Lobby
    Resume --> Lobby
    Local --> Game
    Lobby --> Game
    Game --> Summary["Game summary"]
    Summary --> Home
    Game --> Pause["Pause menu (sheet)"]
    Pause --> Settings
    Pause --> Rules
    Pause --> Home
```

**Added with D-084:** My maps (from Home) and the map editor (from My maps and from picking a map in the rules); see [map-editor](../06-application-features/map-editor.md). Both work while a lobby is open.

## Rules page (D-086)

`RulesScreen`, with its parts in `src/ui/rules/`. Everything is in sight at once on 360 x 640 and 844 x 390.

- **On top:** the game style (a preset, picked in a dialog that says what each one does), the number of players and the points to win.
- **Six tiles**, each with a few words on what it is set to (`now.ts`); a tap opens a dialog with only the rules of that group (`GroupDialog.tsx`).
- **Changed rules:** `compare.ts` compares the rules with the game style. A changed group has a gold edge and a number, and in its dialog the rule says what it would normally be. Reset appears when something has changed.
- **Which game style:** the host's app remembers the one that was picked. Nothing of it is sent, so the others see the style that is closest to the rules; that can be another one than the host picked.
- **Everybody else** sees the same page and dialogs, but can only read them.

## Back button

Back-button rules: from Home it exits (Android) or does nothing (iOS PWA); from a sheet it closes the sheet; from Game it opens the Pause sheet (never leaves the game directly); from Lobby it asks to leave.

**Orientation (D-087, DECIDED):** menus, lobby and pairing are portrait. The game has two layouts, sideways and upright, and follows the phone; turning it loses nothing.

## Game screen layout (landscape, 640 x 360 minimum)

```text
+--------------------------------------------------+
| Menu  My points                         Opponent |
|                                         Opponent |
| Brick                                   Opponent |
| Lumber                                  Stats    |
| Wool                 BOARD                       |
| Grain                                    Message |
| Ore                                Dice + ribbon |
| Cards  +                          Trade   Action |
+--------------------------------------------------+
```

- The board fills the screen behind the controls and is framed in the space they leave free ([board-rendering](board-rendering.md)).
- The dice, their total and the turn ribbon are just above the action buttons, so nothing covers the board (D-070). A new roll is also shown large over the board for a moment.
- Stats folds out each opponent's cards, development cards, knights and road under their pill. The plus beside the card stack buys a development card, and a tap on a resource token starts a trade with it.
- On large screens the controls and dialogs are drawn 1.2 or 1.4 times larger (`--ui` in `kit.css`).
- The action button at the bottom right is Roll dice, then End turn. Trade and the card stack open a dialog; the buttons are hidden while one is open.
- Information opens where it is tapped: a pill for that player, your own points for the scoreboard, a tile's number for the tile ([game-board-and-player-info](../06-application-features/game-board-and-player-info.md), D-073).
- After the end, the winner screen leads to the summary, the board or Home. While the board is shown, the action button is "Results".
- A piece about to be placed asks for a tick or a cross in a small card, not in a dialog, so the board stays usable (D-066).
- One dialog at a time. What the player opened comes first, then paused, game over, discard, steal, and last trade or cards. Every dialog darkens the whole screen.
- Menu: Resume, Players, Rules, Costs, Log, Board as text, Flat board / 3D board, Close or Leave the game.
- A phone held upright (portrait and narrower than 600 px) shows only "Turn your phone sideways".

## Game screen layout (portrait, 360 x 640 minimum)

```text
+--------------------------------+
| Top bar: turn, dice, menu      |  48
+--------------------------------+
| Opponent strip: panels x 1-3   |  64
+--------------------------------+
|                                |
|            BOARD               |  flexible (pan + pinch zoom)
|                                |
+--------------------------------+
| Activity ticker (1 line)       |  24
+--------------------------------+
| Hand (resources + dev cards)   |  72
+--------------------------------+
| Action bar: Build, Trade,      |  56
| Cards, End turn                |
+--------------------------------+
```

- The board takes all spare height; chrome is about 260 px. At 640 px height the board region is about 380 px: the full island fits at a zoom where tokens remain legible; pinch zoom handles the rest.
- **Action bar** is anchored to the thumb zone. Primary context action (Roll, Build confirm, End turn) is the right-most large button.
- Build, Trade and Cards open **bottom sheets** that do not hide the hand.
- **Opponent strip** shows name, shape/colour, VP, resource count, dev card count and a connection dot; tapping opens details.

### Landscape and tablets

| Width | Layout |
|---|---|
| < 600 px portrait | As above |
| landscape phone | Board centre; left rail: opponents; right rail: hand and actions; top bar compact |
| ≥ 768 px | Board left (about 65%), right column with log, hand and actions |

The layout is container-query driven (CSS), not device sniffing.

## State screens

| Screen | Key contents |
|---|---|
| Home | Large Create game, Join game, Resume; small settings, rules, about; install hint on iOS; offline-ready indicator; update notice |
| Host setup | Players (2-4), colours, names, rule preset, advanced config, seed (optional), **Add player** |
| Join | Camera view and scan flow ([qr-connection-flow](../04-networking/qr-connection-flow.md)) |
| Lobby | Seats list, ready toggles, host controls, config summary, Start |
| Game | As above |
| Pause sheet | Resume, Rules, Settings, Save and quit (host), Leave (client), Diagnostics |
| Leaderboard | Wins against each set of opponents, streaks, totals, last games ([game-history-and-summary](../06-application-features/game-history-and-summary.md), D-081) |
| Summary | Winner, scores, hidden VP reveal, dice histogram, timeline, play again |

## Notifications within the app

Turn change toast ("Your move"), a gentle haptic and optional sound (if supported); never rely on system notifications (none in iOS PWAs without push).

## Constraints

- No scrolling pages on the game screen; only the board pans.
- iOS safe areas respected (`env(safe-area-inset-*)`); `viewport-fit=cover`; no content under the Dynamic Island or home indicator.
- Overscroll and pull-to-refresh disabled on the game screen (`overscroll-behavior: none`) to avoid accidental reloads.

## Testing and Validation

Playwright viewport tests at 360x640, 390x844, 844x390, 768x1024; manual checks on small Android and iPhone SE; screenshot review in P4-M9.

## Related Documents

[board-rendering](board-rendering.md) · [game-board-and-player-info](../06-application-features/game-board-and-player-info.md) · [main-menu-and-settings](../06-application-features/main-menu-and-settings.md)
