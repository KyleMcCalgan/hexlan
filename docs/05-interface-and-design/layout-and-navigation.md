# Layout and Navigation

> **Maturity:** Planning baseline v0.1 · **Area:** Interface · **Phases:** 4 · **Last reviewed:** 2026-12-24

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

**Added with D-098:** Replays (from Home) and watching a game (from Replays); see [replays](../06-application-features/replays.md).

## Rules page (D-086)

`RulesScreen`, with its parts in `src/ui/rules/`. Everything is in sight at once on 360 x 640 and 844 x 390.

- **On top:** the game style (a preset, picked in a dialog that says what each one does), the number of players and the points to win.
- **Six tiles**, each with a few words on what it is set to (`now.ts`); a tap opens a dialog with only the rules of that group (`GroupDialog.tsx`).
- **Changed rules:** `compare.ts` compares the rules with the game style. A changed group has a gold edge and a number, and in its dialog the rule says what it would normally be. Reset appears when something has changed.
- **Which game style:** the host's app remembers the one that was picked. Nothing of it is sent, so the others see the style that is closest to the rules; that can be another one than the host picked.
- **Everybody else** sees the same page and dialogs, but can only read them.

## Back button

One way to leave each kind of place (D-103):

| Place | Control | Leads |
|---|---|---|
| A full page | Round arrow at the top left (`BackButton`; `onBack` of `MenuPage`). The replay page held upright keeps it beside the playback controls | To where the page was opened |
| A dialog or sheet | Red cross at the top right | To what lies underneath; Esc and the phone's back button go one step back when the dialog has steps |
| Lobby, joining, pairing | Red button at the bottom that says what it does (`onLeave` of `MenuPage`) | Home or the lobby. Closing a lobby asks first when somebody has joined |

Gold is never used for going back.

**The phone's back button does the same as the control on the screen.** Whatever is open registers how it is left with `useBack` (`src/stores/back-store.ts`); a dialog comes before the page under it. In a game with nothing open the button takes a chosen spot away, or else opens the menu; it never leaves the game. At Home it leaves the app (Android) or does nothing (iOS PWA).

The browser's history holds no screens, only a few spare entries that each press uses up (`src/app/history.ts`). Browsers skip entries that were made without a touch, so they are made in advance. Checked in Chromium; the gesture on a real phone is to be tried.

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
- Beside your own points stand your own numbers, always: resource cards in hand (red above the limit of a 7), knights played and longest road, gold for an award you hold. The same in both layouts (D-109).
- Stats folds out each opponent's cards, development cards, knights and road under their pill. The plus beside the card stack buys a development card at once, and a tap on a resource token starts a trade with it.
- On large screens the controls and dialogs are drawn 1.2 or 1.4 times larger (`--ui` in `kit.css`).
- The action button at the bottom right is Roll dice, then End turn. Trade and the card stack open a dialog; the buttons are hidden while one is open.
- Information opens where it is tapped: a pill for that player, your own points for the scoreboard, a tile's number for the tile ([game-board-and-player-info](../06-application-features/game-board-and-player-info.md), D-073).
- After the end, the winner screen leads to the summary, the board or Home. While the board is shown, the action button is "Results".
- A piece about to be placed asks for a tick or a cross in a small card, not in a dialog, so the board stays usable (D-066).
- One dialog at a time. What the player opened comes first, then paused, game over, discard, steal, and last trade or cards. Every dialog darkens the whole screen.
- Menu (D-119, `game-menu.css`), in three parts. **Look up:** Scoreboard, Statistics ([what it shows](../06-application-features/game-history-and-summary.md#statistics-during-the-game-d-110)), Log, Costs, Rulebook ([as built](../06-application-features/tutorial-and-help.md#as-built-the-rulebook)), Game options. **Settings**, as quiet rows: volume, flat or 3D board (choosing one closes the menu), emotes or the computer's pace, and saving the map when the game is on a drawn one. **The way out:** Close or Leave game, and Resume. Sideways the first part stands beside the other two, upright above them.

## Game screen layout (portrait, 360 x 640 minimum)

As built (D-087), in `src/ui/upright/`. Used while the window is upright and narrower than 600 px (`useUpright`). No recorded device test yet.

```text
+--------------------------------+
| Opponents, 1 to 3 side by side |  each with cards, dev cards, knights, road
| Menu  Points, numbers    Timer |
|                                |
|             BOARD              |  everything that is left
|                                |
| Dice        Ribbon             |
| Brick Lumber Wool Grain Ore    |  the hand, always in this place
| Cards  +   Trade   End turn    |  the button bar
+--------------------------------+
```

- **One screen, two arrangements.** `GameScreen` holds everything that is half done (the previewed piece, the trade, the chosen cards, the discards) and keeps the same board; only the controls around it are arranged differently. So turning the phone loses nothing, and a change to a rule or a text reaches both.
- **The hand never moves.** What a question is about stands above the hand, the buttons that answer it below. Trading, answering an offer, discarding, stealing and development cards are sheets around the hand (`Sheet`): a tap on a card gives, discards or pays with it. A sheet does not darken the board; the board shrinks to stay in sight above it.
- **The question about a piece** takes the place of the buttons (`AskBar`), with the tick at the right thumb. Buying a development card asks nothing: the plus buys at once, and a second tap within 0.7 s buys nothing more (D-109).
- **The main button** is at the bottom right: Roll dice, then End turn. While others play only the card stack stands there; the row keeps its height, and a tap on its empty part does not reach the board. The log is in the menu (D-109).
- **Emotes (D-117):** a round button in the free corner of the sea, upright above the dice, sideways left of Trade ([emotes](../06-application-features/emotes.md)).
- **Double taps:** when the content of the foot changes, a second tap within 0.4 s does nothing (`Foot`), so a tick cannot end the turn.
- Menu, scoreboard, the summary and other things to read are the same dialogs as sideways, arranged for the narrow screen. Everything keeps clear of the notch and the home bar (safe areas).

### Larger windows

| Window | Layout |
|---|---|
| upright, narrower than 600 px | Portrait, as above |
| everything else, tablets too | Landscape, as above; the controls are drawn 1.2 or 1.4 times larger on large screens |

## State screens

| Screen | Key contents |
|---|---|
| Home | A game to go on with, then three large cards to swipe between: Play (host or join), Maps, Replays; leaderboard, menu, install hint on iOS, offline badge and update notice around them ([main-menu-and-settings](../06-application-features/main-menu-and-settings.md), D-100) |
| Host setup | Players (2-4), colours, names, rule preset, advanced config, seed (optional), **Add player** |
| Join | Camera view and scan flow ([qr-connection-flow](../04-networking/qr-connection-flow.md)) |
| Lobby | Seats list, ready toggles, host controls, config summary, Start |
| Game | As above |
| Pause sheet | Resume, Rules, Settings, Save and quit (host), Leave (client), Diagnostics |
| Leaderboard | Wins against each set of opponents, streaks, totals, last games ([game-history-and-summary](../06-application-features/game-history-and-summary.md), D-081) |
| Replays | Past games as cards or a list, their settings, names, keeping and deleting ([replays](../06-application-features/replays.md), D-098) |
| Watching a replay | The board with everybody's cards open; players on top and controls at the bottom upright, players left and right sideways (D-098) |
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
