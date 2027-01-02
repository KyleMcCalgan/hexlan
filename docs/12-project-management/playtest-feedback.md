# Playtest Feedback

> **Maturity:** Working list v0.1 · **Area:** Project management · **Phases:** S1 · **Last reviewed:** 2026-12-23

## Purpose

The one list of what the owner notices while playing: bugs, changes and wishes, with what we found out about each. **Add new notes here.** Nothing on this list is started until the owner says so.

## How to use this list

- A new note gets the next `PF-nn`, a row in the table and a section below with what was found.
- **State:** NEW (written down only), DIAGNOSED (cause or approach known), IN PROGRESS, DONE (with its decision id). Never delete a row.
- When an item is built, its decision goes in the [decision-log](decision-log.md) and the "As built" part of the feature's own doc. This list only links to it.
- Questions for the owner are in [open-questions](open-questions.md).

## Overview

Sizes compare the items with each other. "Same app needed" means every phone must have the new version before playing together.

| ID | Date | Note | Kind | State | Possible? | Size | Same app needed |
|---|---|---|---|---|---|---|---|
| [PF-01](#pf-01-black-tiles) | 2026-12-23 | Tiles were black after reconnecting to a game that had been thrown away and undone | Bug | DONE (D-091), to check on the phone | Yes, cause found | Small | No |
| [PF-02](#pf-02-volume-slider) | 2026-12-23 | Volume as a slider instead of on and off | Change | DONE (D-092), to try on phones | Yes | Small | No |
| [PF-03](#pf-03-ticking-when-time-is-short) | 2026-12-23 | Subtle ticking when time is short on your own turn | Wish | DONE (D-093), to hear on phones | Yes | Small | No |
| [PF-04](#pf-04-flat-board-in-the-current-style) | 2026-12-23 | Flat board redesigned in the current style; still needed for devices that cannot draw the 3D one | Change | DONE (D-094), to try on phones | Yes | Large | No |
| [PF-05](#pf-05-own-player-colours) | 2026-12-23 | Players choose any colour for their pieces before the game, with a colour picker | Wish | DONE (D-090), to try on phones | Yes | Medium to large | **Yes** |
| [PF-06](#pf-06-splash-screen) | 2026-12-23 | A splash screen while the app opens | Wish | DONE (D-095), to try on phones | Yes, with limits | Medium | No |
| [PF-07](#pf-07-replays) | 2026-12-23 | Replays: keep finished games and step through every move. After the items above | Wish | DONE (D-096 to D-098), to try on phones | Yes, for games played from then on | Large | **Yes** |
| [PF-08](#pf-08-to-pf-11-second-round) | 2026-12-24 | A detailed help and rules page; the game should feel more formal | Wish | DONE (D-099), to try on phones | Yes | Large | No |
| [PF-09](#pf-08-to-pf-11-second-round) | 2026-12-24 | Leaving a menu looks different everywhere: big arrow, small button, red cross | Change | DONE (D-103), to try on phones | Yes | Medium | No |
| [PF-10](#pf-08-to-pf-11-second-round) | 2026-12-24 | A livelier home screen: big cards for Play, Maps and Replays to swipe between | Change | DONE (D-100), to try on phones | Yes | Large | No |
| [PF-11](#pf-08-to-pf-11-second-round) | 2026-12-24 | The art of the development cards feels cheap and out of place | Change | DONE (D-101), to try on phones | Yes | Large | No |
| [PF-12](#pf-12-achievements) | 2026-12-24 | Achievements, with a special one for a game that nobody can win any more | Wish | DONE as badges (D-111), to try on phones; Nobody's Island waits for Q-34 | Yes | Large | **Yes** |
| [PF-13](#pf-13-to-pf-19-third-round) | 2026-12-25 | Buying a development card needs no confirmation | Change | DONE (D-109), to try on phones | Yes | Small | No |
| [PF-14](#pf-13-to-pf-19-third-round) | 2026-12-25 | The strip with the latest event at the bottom of the upright screen is not useful and gets tapped by accident | Change | DONE (D-109), to try on phones | Yes | Small | No |
| [PF-15](#pf-13-to-pf-19-third-round) | 2026-12-25 | Show your own number of cards, longest road and knights better | Change | DONE (D-109), to try on phones | Yes | Small | No |
| [PF-16](#pf-13-to-pf-19-third-round) | 2026-12-25 | Pressing a road piece shows the longest road that includes it | Wish | DONE (D-109), to try on phones | Yes | Medium | No |
| [PF-17](#pf-13-to-pf-19-third-round) | 2026-12-25 | Tiles that pay out after a roll are hard to see: dim the rest | Change | DONE (D-109), to try on phones | Yes | Small | No |
| [PF-18](#pf-13-to-pf-19-third-round) | 2026-12-25 | A page with basic statistics during the game | Wish | DONE (D-110), to try on phones | Yes | Medium | **Yes** |
| [PF-19](#pf-13-to-pf-19-third-round) | 2026-12-25 | More pictures in the log | Change | DONE (D-109), to try on phones | Yes | Small | No |
| [PF-20](#pf-20-to-pf-24-fourth-round) | 2026-12-27 | Trading with the bank: tapping a resource twice should trade two lots at once | Change | DONE (D-112), to try on phones | Yes | Small | No |
| [PF-21](#pf-20-to-pf-24-fourth-round) | 2026-12-27 | The flat board should be the default | Change | DONE (D-113), to try on phones | Yes | Small | No |
| [PF-22](#pf-20-to-pf-24-fourth-round) | 2026-12-27 | About and versions redrawn, with release notes; the design preview removed; a new README | Change | DONE (D-114), to try on phones | Yes | Medium | No |
| [PF-23](#pf-20-to-pf-24-fourth-round) | 2026-12-27 | More statistics after a game | Wish | DONE (D-115), to try on phones | Yes | Medium | No |
| [PF-24](#pf-20-to-pf-24-fourth-round) | 2026-12-27 | How much time each player took, from not rolling to handing the turn on | Wish | DONE (D-116), to try on phones | Yes | Medium | **Yes** |
| [PF-25](#pf-25-emotes) | 2026-12-27 | Emotes with movement and sound, and showing off your badges | Wish | DONE (D-117), to try on phones | Yes | Medium | **Yes** |
| [PF-26](#pf-26-and-pf-27-a-sound-at-the-start-and-a-calmer-menu) | 2026-12-27 | A sound effect as the game starts | Wish | DONE (D-119), to try on phones | Yes | Small | No |
| [PF-27](#pf-26-and-pf-27-a-sound-at-the-start-and-a-calmer-menu) | 2026-12-27 | A menu in the game that is less full | Change | DONE (D-119), to try on phones | Yes | Medium | No |
| [PF-28](#pf-28-same-tiles-apart-and-a-friendly-robber-for-two) | 2026-12-27 | Equal numbers apart by default, and the friendly robber for two players | Wish | DONE (D-120, D-122), to try on phones | Yes | Medium | **Yes** |
| [PF-29](#pf-29-a-hidden-game) | 2026-12-28 | A hidden one-tap flying game with a secret badge | Wish | DONE (D-123), to try on phones | Yes | Large | No |
| [PF-30](#pf-30-first-test-on-an-iphone) | 2026-12-30 | On an iPhone: joining in one room fails, online play drops after a while, and the cards on the home screen look wrong | Bug | DONE (D-124), to check on the iPhone | Yes | Medium | No |
| [PF-31](#pf-31-a-daily-island-and-a-calmer-play-window) | 2026-12-31 | An island of the day against the computer, with streaks, and a Play window that is less crowded | Wish | DONE (D-127), to try on phones | Yes | Large | No |
| [PF-32](#pf-32-shapes-for-the-daily-island) | 2026-12-31 | Daily islands in different shapes, not too big, now and then a very small or very big one, and days that are rich in one thing and poor in another | Wish | DONE (D-128), to try on phones | Yes | Large | No |
| [PF-33](#pf-33-the-play-window-scrolls-on-an-ipad) | 2026-12-31 | On an iPad held sideways one has to scroll down in the Play window | Bug | DONE (D-128), to check on the iPad | Yes, cause found | Small | No |
| [PF-34](#pf-34-to-pf-37-fog-and-the-robber) | 2027-01-01 | Tiles hidden until somebody builds on them, with a switch to hide the numbers too, all optional | Wish | DONE (D-129), to try on phones | Yes | Large | **Yes** |
| [PF-35](#pf-34-to-pf-37-fog-and-the-robber) | 2027-01-01 | The map editor can make maps with hidden tiles and numbers | Wish | DONE (D-129), to try on phones | Yes | Medium | **Yes** |
| [PF-36](#pf-34-to-pf-37-fog-and-the-robber) | 2027-01-01 | Some daily islands in fog, to spice them up slightly | Wish | DONE (D-129), from 2027-01-05 | Yes | Small | No |
| [PF-37](#pf-34-to-pf-37-fog-and-the-robber) | 2027-01-01 | A small thud when the robber is put down, and the others see where it is being tried | Wish | DONE (D-130), to try on phones | Yes | Small | **Yes** |
| [PF-38](#pf-38-fog-on-single-tiles-of-a-map) | 2027-01-02 | Own maps should have fog on chosen tiles; the switches in the rules are for the whole board | Wish | DONE (D-131), to try on phones | Yes | Medium | **Yes** |
| [PF-39](#pf-39-and-pf-40-two-statistics-about-bad-luck) | 2027-01-02 | Statistic "doomed": how often a 7 came right after the roll that took you over the card limit | Wish | NEW | Yes | Small to medium | Probably **yes** |
| [PF-40](#pf-39-and-pf-40-two-statistics-about-bad-luck) | 2027-01-02 | Statistic: how often a number was rolled right after the robber was put on it | Wish | NEW | Yes | Small to medium | Probably **yes** |
| [PF-41](#pf-41-pieces-left-for-everybody-at-a-glance) | 2027-01-02 | A menu or a part of the game screen that shows which pieces you have left to build with, next to those of your opponents | Wish | NEW | Yes | Small to medium | No |

**All seven were built on 2026-12-23 (D-090 to D-098).** What to try on phones stands with each item.

**The order suggested before:** PF-01 first, because it spoils a running game. Then PF-02 and PF-03 together, as both change the sound code. Then PF-05 before PF-04, so that the new flat board is drawn for free colours from the start. PF-06 can go anywhere. PF-07 comes after all of these (owner); its messages could change together with those of PF-05, so that everybody needs a new app only once.

## PF-01 Black tiles

**Seen:** on an Android phone held upright, in a game against a laptop. The ground of every tile except the desert was black, and so were the harbour signs. Numbers, trees, rocks, houses and roads were normal.

**Cause (reproduced on a desktop browser):** the ground and the signs are painted once on a canvas and kept for every later board (`cache` in `src/board3d/GroundPattern.ts`, `faces` in `src/board3d/Ports.ts`). The browser may keep such a canvas in graphics memory. When it loses its graphics process, which phones can do to an app in the background, the painting is gone, but our code still thinks it has it. The next board then gets an empty picture, which shows as black. The numbers are painted anew for each board and the desert has no painting, so both stay right.

**What set it off:** throwing the game away and undoing it is not the cause. Reconnecting makes a new board, which is when the empty pictures show. What took the graphics memory on that phone is not known.

**Also found:** if it happens while a board is on the screen, the numbers disappear too, which is worse. Closing the app completely and opening it again should bring the pictures back.

**Evidence:** Chromium with a real graphics card, graphics process crashed on purpose.

| Test | Now | With the likely fix |
|---|---|---|
| Crash between two boards | Black, exactly as in the owner's screenshot | Normal |
| Crash while the board is open | Black, and the numbers are gone | Normal |
| No crash | Normal | Not run |

**Built (D-091):** as below, in `src/board3d/paintCanvas.ts`. After a crash on purpose, between two boards and with a board open, the board now looks exactly as before it.

**The fix as planned:** ask the browser to keep these canvases in ordinary memory (`willReadFrequently: true`) in `GroundPattern.ts`, `Ports.ts` and `NumberToken.ts`. Tried in a test copy only, not in the app. Add an automatic test that crashes the graphics process, and check on the phone where it was seen.

## PF-02 Volume slider

**Built (D-092):** see [interaction-and-animation](../05-interface-and-design/interaction-and-animation.md#sound-d-077-d-078-d-092-d-093). What follows is the note from before.

**Now:** `SoundButton` switches between on and off, in the home menu and the game menu. `src/platform/sound.ts` sends every sound straight to the speaker.

**Approach:** one volume control that all sounds pass through (a Web Audio gain node), and a slider in the game's style in both places. The far left is silent, so it replaces the switch. Letting go plays a short sound to judge by. The volume is remembered on the device; phones that had sound off start at zero.

**To check on phones:** how it goes together with the phone's own volume and an iPhone's silent switch.

## PF-03 Ticking when time is short

**Built (D-093)** as suggested below. One sound was chosen by comparing spectrum and loudness, and two spares are kept: how to swap them is in [interaction-and-animation](../05-interface-and-design/interaction-and-animation.md#sound-d-077-d-078-d-092-d-093).

**Now:** the timer turns urgent in the last 5 seconds (`HURRY_S` in `TurnTimer.tsx`), without a sound. Every phone already knows the time left, so no message changes.

**Approach:** one soft tick per second, only on the phone of the player the game is waiting for. It stops when the player is done, the game pauses or building gives time back, and it follows the volume of PF-02.

- In a turn and in the opening: the last 5 seconds.
- Before the roll the player only has 7 seconds, so 5 seconds of ticking would be nearly all of it. Suggestion: the last 3.
- Discarding after a 7 has its own time and should tick for whoever still has to discard, also when it is not their turn.

The sound comes from our own script (`tools/make-sounds.py`), with a few versions for the owner to choose by ear, as in D-078.

## PF-04 Flat board in the current style

**Built (D-094)** in way A: see [board-rendering](../05-interface-and-design/board-rendering.md#layers-back-to-front-d-094). The download stayed about as large as before, because two large icons no longer have to be stored on the phone. The owner chose to see pictures at the end instead of a mockup before.

**Now:** `src/ui/game/Board.tsx` still has the plain look from before the interface rebuild. It is used when the 3D board cannot be drawn, and can be chosen in the menu. Seen in screenshots:

- pale flat tiles with their name in small print instead of a picture of the land;
- harbours are thin white lines with cut-off words such as "2:1 woo", which run through each other;
- the robber is a small "R";
- houses and cities are the player's shape in a circle, so they do not look like buildings, and a city differs only in size;
- on large maps the names and rates cannot be read, and what D-087 does for them (a quarter turn, a first tap that comes closer) is only on the 3D board.

**Approach:** keep how it works (moving, zooming, tapping, labels for screen readers, dust, lit tiles) and replace what is drawn. Two ways:

| Way | For | Against |
|---|---|---|
| **A. Pictures of our own 3D tiles, taken from above (recommended)** | Looks like the same game; nothing new to design; needs no 3D on the device | Some more to download; new pictures whenever a model changes |
| B. New drawings in the style of the icons | Very small and sharp at every size | A second look to design and keep up |

For way A, mind the size of the download: the app already takes 3,028 KiB of its 3 MB budget ([performance-budgets](../09-testing-and-quality/performance-budgets.md)), so the pictures must be small or the budget must be raised.

In both ways houses, cities and roads are drawn in the app, so that they can take any colour (PF-05). Show the owner a mockup before building. The small map previews use the flat board where 3D is missing, so check them too.

## PF-05 Own player colours

**Built (D-090):** the picker is described in [lobby-and-player-setup](../06-application-features/lobby-and-player-setup.md#name-and-colour), the colours in [session-and-identity](../04-networking/session-and-identity.md#display-names-and-colours). Two things differ from the plan below: the limit is 0.16, because two shades of one hue were mixed up on the board, and unfinished games stay playable and show the classic colours.

**The models are ready for it.** The 3D pieces are not painted in fixed colours: their coloured part gets the player's colour when the board is built (`seatMaterial` in `src/board3d/Pieces.ts`), so no model has to change.

**What has to change:** everything around them knows exactly four colours.

- `c1` to `c4` stand for the colour **and** the shape (circle, triangle, hexagon, square). They are in the lobby messages, the game state, saved games, finished games and the profile on the device.
- The four colours are also written down in `src/board3d/palette.ts`, `src/ui/theme/tokens.css` and the parts that use them.

**Approach:** keep `c1` to `c4` as the player's shape and add a free colour beside it, in the lobby. The rules engine never needs to know it. The picker is our own, in the game's style: ready-made colours first, then any colour. The phone remembers the last choice, as it does now.

**Needs the owner's approval** (AGENTS.md section 10): the lobby messages change, so `PROTOCOL_VERSION` goes up and all phones need the same app. The lobby is also part of a saved game, so what happens to games that are unfinished at that moment must be settled before building.

**Decided (D-088):** one colour for all pieces of a player. Two players cannot have colours that are too similar, which a formula judges, and whoever picks first keeps the colour. This matters because the 3D houses have no shape marks (D-061): on that board colour is the only thing that tells players apart.

**The formula (proposed):** the distance between two colours in OKLab, a colour space in which equal distances look about equally different. Our own four colours and some examples:

| Pair | Distance | With a limit of 0.12 |
|---|---|---|
| two close blues | 0.05 | refused |
| green and teal | 0.10 | refused |
| blue and purple | 0.11 | refused |
| red and orange | 0.13 | allowed |
| red and pink, the closest two of today's four | 0.16 | allowed |

The limit of 0.12 is a first value, to be set by looking at houses on the board.

**How it works in the lobby:** the host's app checks every choice in the order it arrives, so two people tapping at the same moment cannot both get a colour. The picker shows which colours are too close to somebody else's and offers the nearest free one. A colour remembered from last time that is taken now becomes the nearest free one. Colours close to the land or the sea only get a warning, unless the owner wants them refused too.

## PF-06 Splash screen

**Built (D-095):** see [main-menu-and-settings](../06-application-features/main-menu-and-settings.md). iPhones have no start pictures of their own yet, so they show a plain start screen first. **To judge on a phone:** the phone's own start picture already has the mountain; ours starts with the sea and lets it rise, which may look like a blink.

**Possible, in two parts:**

1. **The phone's own start picture**, before our app runs. Android makes one from the app icon and background colour in the manifest, which we already have; its layout cannot be changed. iPhones need a still picture for each screen size, which we do not have yet. Neither can move.
2. **Our own animated screen**, straight after it: for example the island icon rising from the sea with the name, then giving way to the menu. This is a normal part of the page and can look the way we like.

**Limits:** no sound, because browsers only allow it after a tap. The second part must match the colours of the first, or it flickers.

**Approach:** show it only when the app is really opened, never when coming back to a running game. Use the time to load the 3D board. A tap skips it, and it stays still for people who have turned motion off. It stays about 1.5 seconds (D-088). To check on real phones, installed and in the browser.

## PF-07 Replays

**Asked for:** keep every game ever played, with a cap if they are too large, and step through a game to see each action. A setting says whether games are saved and how many. The newest ones form a sliding window; a game can be kept for good and renamed, which takes it out of the window.

**Decided (D-089):**

- A replay shows everything from the first move on: every player's resource cards, development cards and points, hidden ones too. The point is to see how somebody won and what they decided on the way.
- Replays are only for finished games. There is no going back while a game is being played.
- The home screen has a Replays button. Its list is where games are watched, renamed and kept for good.

**Built (D-096 to D-098):** see [replays](../06-application-features/replays.md). Games finished before this have no replay.

**To try on phones:**

1. All phones need the new version once (`PROTOCOL_VERSION` 8). Finish a game together: soon after the winner screen it should be under Replays on **every** phone.
2. Let one player lose the connection just before the end, finish the game if you can, and pair again later: their phone should get the replay by itself.
3. Pause a game, close the host's app, resume and finish it: the replay should start with the very first move.
4. Watch a long game upright and sideways, with the 3D and the flat board: is the 3D board smooth when the bar is dragged, are the open cards readable, does the thumb reach the controls?
5. Close the app and open it again: are the games and the chosen view still there?

## PF-08 to PF-11 Second round

Built on 2026-12-24 and checked in tests and browsers only. **To try on phones:**

1. **Back button or back gesture** in a dialog, a lobby, while joining and in a game; several times in a row without touching the screen. It must never close the app or lose the game.
2. **Home screen:** swiping, and that the keyboard stays away from Host and Join when the name is known.
3. **Development cards:** whether each is recognised at a glance, and whether dealing, buying and playing run smoothly.
4. **Rulebook:** reading a chapter during a game and finding the game as it was.

## PF-12 Achievements

**Wish (owner, 2026-12-24):** achievements to unlock. It came up with the games for two that get stuck ([stuck games](../06-application-features/playing-against-the-computer.md#stuck-games)): whoever manages that should get a special one. **Built on 2026-12-27 as badges (D-111); what follows is how it came about. The badges as they are: [badges](../06-application-features/badges.md).**

**Decided by the owner (2026-12-24):**

- Every achievement can be earned **again and again**, and the number is shown, to boast with: "Photo Finish x7".
- Games against the computer earn only **some** of them. The real ones are earned only by playing a real person.

**Decided by the owner (2026-12-27), after the first mockup** ([prototypes/badges](../../prototypes/badges/index.html), a picture of the idea and not part of the game):

- They are called badges and have four grades. Timber, Stone and Gold are the first three; the highest is Starlight.
- The number on a badge counts only the grade it shows: a Gold is something else than the same badge in Timber.
- Other players see them in the lobby. Later perhaps emotes, with your badges as one of them ([FE-13](future-enhancements.md)).
- Only games finished after badges are released count. Earlier games are not looked at.
- The highest grade of Long Way Home is a longest road of 15, which is every road a player has under the standard supplies.
- All badges of the proposed list stay.

The owner approved the design and the new protocol version on 2026-12-27.

**To try on phones:** whether the moving pictures stay smooth on the badge page; whether the small badges in the lobby can be told apart; the Starlight scene with sound, sideways and upright; whether the bars feel right for you two, above all for trading, which no simulation could tell.

**First ideas.** Names, numbers and the split are suggestions. "People" means only in games between people.

| Name | Earned each time you... | Where | From saved games? |
|---|---|---|---|
| Landfall | finish a game | Both | Yes |
| City Planner | have 4 cities at the end | Both | Yes |
| Long Way Home | build a road of 10 or more | Both | Yes |
| At Ease, General | play 5 knights in one game | Both | Yes |
| Lucky Seven? | roll five 7s in one game | Both | Yes |
| Island Maker | finish a game on a map you drew | Both | Partly: the map's id is saved, not who drew it |
| Outsmarted | beat the calculated computer opponent | Computer | Once it exists |
| King of the Hill | win a game | People | Yes |
| On a Roll | win 3 in a row; the count then starts again | People | Yes |
| Photo Finish | win by one point | People | Yes |
| Landslide | win with twice the points of everybody else | People | Yes |
| Double Crown | win with both Longest Road and Largest Army | People | Yes |
| Up My Sleeve | win with 2 or more hidden point cards | People | Yes |
| Against the Odds | win although the dice brought you clearly less than expected | People | Yes |
| Light Fingers | steal 10 cards in one game | People | Yes |
| **Nobody's Island** (special) | play to the point where nobody can win any more | People | No, see below |

The idea behind the split: what you do on the island counts anywhere, but beating or robbing somebody counts only when it is a person.

**What we know already:**

- The record of every finished game (`src/engine/record.ts`) holds the points, awards, longest road, knights, luck, 7s and stolen cards of each player. Most achievements can be counted from it, **also for games already played**.
- **Nobody's Island** needs more: the game must notice that it is stuck, and such a game has no winner and so leaves no record. It depends on Q-34 in [open-questions](open-questions.md). Both players should get it.
- Achievements stay on the phone, like the leaderboard. No account and no server; whoever loses the app's data loses what cannot be counted again.

- A game against the computer can be told apart by the opponent's fixed player id ([plan](../06-application-features/playing-against-the-computer.md)).
- Showing them on your own phone needs nothing new between phones. **Showing them to other players**, in the lobby or on the winner screen, means sending them: a new protocol version, so everybody needs the same app.

**To decide when it is its turn:** whether other players see them, whether achievements not earned yet are shown or stay secret (the special one could stay secret), and where they are shown (the leaderboard page is one place).

## PF-13 to PF-19 Third round

Built on 2026-12-25 and checked in tests and browsers only; what was decided stands in D-109 and D-110 ([decision-log](decision-log.md)). **To try on phones:**

1. **Tapping where Roll dice appears** while others play: nothing opens any more.
2. **Buying a development card** with one tap; two quick taps must buy only one.
3. **A roll:** do the tiles that pay out stand out now, on the 3D and the flat board?
4. **Tapping roads**, small ones on a drawn map too: is the right piece hit, and does it get in the way of building?
5. **Statistics** on a phone that has reconnected: the same numbers as on the host.

## PF-20 to PF-24 Fourth round

What was decided stands in D-112 to D-116 ([decision-log](decision-log.md)). For PF-23 the owner did not say which statistics; the choice in D-115 is ours and open to change.

To try on phones, after every phone has updated:

1. **The bank:** give eight of a kind for two cards. Does a joined phone play the sound once or twice?
2. **The board:** the flat board comes first, and a phone set to 3D stays in 3D after closing the app.
3. **About and versions** on a small phone.
4. **Trading, Moments and Time** after a real game, on both phones. Are the times fair after a pause or a lost connection?

## PF-25 Emotes

**Wish (owner, 2026-12-27):** send emotes during a game that everybody sees, each with its own movement and sound; send earned badges the same way; and be able to turn them off. Designed as a mockup in two rounds (`prototypes/emotes/`), then built as approved ([emotes](../06-application-features/emotes.md), D-117).

To try on phones, after every phone has updated:

1. **Sending** upright and sideways: is the button easy to reach, and is it ever in the way of the board?
2. **Sounds:** does each start together with its picture, on Android and on the iPhone? Are they too loud beside the others?
3. **Everybody at once** with three or four players: is it still clear who sent what?
4. **Smoothness** on the oldest phone, above all with the 3D board.
5. **Turning off** all of them, and only one player's.
6. **After the end,** on the winner screen.

## PF-26 and PF-27 A sound at the start, and a calmer menu

**Wish (owner, 2026-12-27):** a sound effect as the game starts, and a menu in the game that is less full. Built from the owner's choice among mockups (`prototypes/pause-menu/`, D-119).

To try on phones:

1. **The sound:** does it come together with the board on every phone, and is it as loud as the others?
2. **The menu** upright and sideways: is everything found at once, and are the rows easy to hit?
3. **On a drawn map:** saving the map from the settings.

## PF-28 Same tiles apart, and a friendly robber for two

**Wish (owner, 2026-12-27):** by default no two of the same tiles next to each other, in all game modes; and with two players the friendly robber, which keeps off a player until they have at least 3 points. Built (D-120).

**Correction (owner, 2026-12-27):** the wish was about the numbers, not the terrain: no two equal numbers next to each other, and otherwise a board as random as possible. Built (D-122, release 0.8.1).

To try on phones, after every phone has updated:

1. **The islands:** do they look and play better, or do they feel too even?
2. **The robber with two players:** how long does it stay away at the start, and is a 7 then still worth something?

## PF-29 A hidden game

**Wish (owner, 2026-12-28):** a hidden one-tap flying game, as in every app of the owner's, with a secret badge for high scores that hints at it. Designed as a playable mockup in three rounds, then built as approved ([secret-game](../06-application-features/secret-game.md), D-123).

To try on phones:

1. **The feel:** does the flier answer at once, and is the flight smooth on both phones?
2. **The grades:** are 10, 25, 50 and 100 points a real achievement, or too easy or too hard?
3. **The dice:** easy to hit once one knows, and never rolled by accident?
4. **The tap sound:** still pleasant after ten runs?
5. **Somebody who does not know:** do they find it with the hint alone?

## PF-30 First test on an iPhone

**Report (owner, 2026-12-30):** iPhone 13 Pro Max with iOS 17.6.1, the app installed on the home screen, version 0.9.0. Joining a host in one room never worked. Online play worked, then dropped, and "Rejoin your game" said that online play is not available. The home screen looked strange. Online play between a laptop and a phone had been fine.

| What | Found | How sure |
|---|---|---|
| Joining in one room | The report on the phone ends with `ice failed` at 15.1 s. The clock starts when the phone scans the host's code, and the host cannot answer before it has scanned the phone's. Our code took the browser's giving up as the end. Repeated in Chromium with an address that does not answer: it gives up after the same 15.1 s, and connects later if the link is kept | The fault is certain and fixed. Whether it was the only one shows on the iPhone |
| Dropping online | Installed apps on iOS before 18.4 cannot keep the screen on (E-07), and the battery was at 18%, where Low Power Mode locks the screen after 30 s. A locked iPhone loses its connections | Likely, not proven |
| Rejoining failed | One failed attempt was enough for the message. The relay answered normally later the same day. What the browser said was not recorded; the screen now shows it | Cause open |
| The home screen | Older Safari starts buttons with `align-items: flex-start`, so the green plate of each card was only as wide as its text. Repeated in WebKit with that rule | Certain, fixed |

**Second test (owner, 2026-12-30, 0.9.1 on a test address):** an Android phone and the same iPhone still do not connect in one room, while other pairs connect at once. Only the host showed an error. So the slow scan was a fault, but not the only one. The camera now stays on until the phones are connected, which is a guess at the cause, and both phones show a report that says whether they heard each other (D-125, 0.9.2). Cause open.

**Third test (owner, 2026-12-31, 0.9.2):** the Android phone as host and the iPhone in a Safari tab still do not connect. The owner says that it worked once earlier the same day on the test address, and then no longer on either address. The reports of both phones:

| Phone | Private address found | Checks sent | Answered | Heard |
|---|---|---|---|---|
| Android (host) | yes | 226 | 0 | 0 |
| iPhone | yes, in the same range | 493 | 0 | 0 |

So the codes, the camera and the addresses are fine, and nothing gets from one phone to the other in either direction. That points at the network between them (a router that keeps devices apart, always or between its bands) or a VPN on one of them. **Not proven:** a laptop on the same Wi-Fi got no reply from the iPhone either, but that laptop has a VPN with a route of its own, and a sleeping iPhone does not reply. 0.9.3 tries a second address and gives advice (D-126). Cause open.

**The test that decides it:** both phones on the hotspot of one of them, without Wi-Fi. If that connects, it is the Wi-Fi; if not, it is a phone or the app.

**Result (owner, 2026-12-31):** on a hotspot the Android phone and the iPhone connect "perfectly"; on the home Wi-Fi they still do not. Which version was used and whose hotspot it was were not noted. So the app, the codes and both phones can do it, and what fails is the iPhone together with this Wi-Fi. Pairs of Android and Windows devices do connect on that Wi-Fi, so it does not keep all devices apart. Why the iPhone is different there is **open**: possibly another band or access point, or a setting of the iPhone for that network. The laptop's Tailscale route may also have helped the pairs with the laptop.

To try on the iPhone, after updating:

1. **In one room,** the iPhone joins a laptop, and once more with 30 seconds before the laptop scans the answer. Then the other way round, with the iPhone as host. If it fails, a picture of the connection report on **both** devices.
2. **Online,** with Low Power Mode off and Auto-Lock on Never: does it hold for a whole game?
3. **Online,** lock the iPhone for a minute in the middle of a game and unlock it: is it back by itself?
4. **The home screen:** do the plates fill the cards?

## PF-31 A daily island, and a calmer Play window

The owner liked the idea of a daily island, and found the Play window more crowded with every new button. Chosen from sketches: everything on one page in two groups ("B"), the difficulty random and not rising through the week, days played and days won as separate streaks, a loss that does not end the first, and as many tries as one likes, with their number shown. Built as [D-127](decision-log.md); how it works is in [daily-island](../06-application-features/daily-island.md).

**To try on phones:** one day with a win and one with a loss; the Share button; whether 10 points is the right length; whether a second try is too easy, because the island and most of the dice are the same.

## PF-32 Shapes for the daily island

The owner asked what makes a day special besides tiles and numbers, and wanted different layouts, not too big, with now and then a really big or small one as long as it can be won, and the "rich and poor" idea. Built as [D-128](decision-log.md). How the shapes did in simulated games is in [daily-island](../06-application-features/daily-island.md#simulated-games).

**To try on phones:** whether the tiny island is fun and not only cramped; whether the big one takes too long.

## PF-33 The Play window scrolls on an iPad

**Cause:** the two groups stood side by side only on phones held sideways (at most 540 px high). A tablet held sideways is higher than that but not high enough for one column, once the browser has taken its share. **Now** every screen that is wider than high has two columns. The browser tests check 1024 x 640 and 820 x 1080 from now on. Not checked on the iPad itself.

## PF-34 to PF-37 Fog and the robber

Ideas the owner brought from playing elsewhere. Built as [D-129 and D-130](decision-log.md); the rule is in [fog](../03-game-engine/fog.md).

Settled while building, for the owner to overrule: a **road** finds tiles as well as a house; the robber may stand on a hidden tile without finding it; fog is for a **whole map**, not painted on single tiles (overruled by PF-38); everything is shown once somebody has won.

**To try on phones:** whether the opening is fun without knowing the land, or too much luck when the numbers are hidden too; whether the thud is right by ear; whether the robber in the other player's hand is easy to follow.

## PF-38 Fog on single tiles of a map

Fog in a map did the same as the switch in the rules, so there was no point in having it there. Built as [D-131](decision-log.md): **Fog** in the editor is a tool that paints, and the map brings exactly those tiles into a game. The switches in the rules cover the whole board, on any map.

Settled while building, for the owner to overrule: all fogged tiles of one map hide the same (tiles, numbers or both); the fog of a map cannot be switched off in the rules, only cleared in the editor.

**To try on phones:** whether painting fog is easy with a finger, and whether the four tools fit well on the smallest phone.

## PF-39 and PF-40 Two statistics about bad luck

The owner's idea, for later, not started:

- **PF-39 Doomed from the start.** You earned cards on the turn before, which took you over the limit, and the very next roll was a 7. Counted for each player.
- **PF-40 Blocked just in time.** The robber was put on a tile, and the next roll was the number of that tile. Counted for the tile's number; it could also say who put the robber there and whom it cost cards.

To settle when it is built:

- PF-39: only when you had no turn of your own in between to spend the cards, or every 7 that finds you over the limit? Working reading: the first, as that is what "doomed" says.
- PF-40: only the very next roll, or any roll until the robber moves on? Working reading: the very next one.
- Where they go: the page of best moments in the summary (D-115) fits both.

`recordStats` in `src/engine/stats.ts` sees every roll, payout and move of the robber, so both can be counted there. The log of a running game and the summary get new fields, which probably means a new protocol and save version: best done together with another change that needs everybody to update.

## PF-41 Pieces left, for everybody at a glance

The owner's idea, for later, not started: see how many roads, settlements and cities (and ships in Seas) you can still build, compared with your opponents.

**What there is already:** the window with the costs says how many of each piece you have left, and a tap on a player shows theirs (`PiecesLeft` in `PlayerDetails.tsx`), one player at a time. Nothing puts them side by side, and that the owner asks suggests that the present place is hard to find.

**Possible:** every phone already knows the pieces left of every player (`remaining` in `project.ts`), so it is a matter of the screen only: no new message, no new save format.

To settle when it is built: a small table of all players in a window (in the costs window or the statistics during the game), or always on the screen. The screen has little room on a small phone; working default: a table one tap away, and on the screen itself only a hint when you are nearly out of a piece.

## Seas, first release

Not a note of the owner's but the list of what to try (D-133, release 0.14.0). New notes get their own PF number.

- **Ships:** is it clear how to start, where to tap, and how to move one? Is "Road or ship?" on a coast in the way?
- **Seven and Knight:** is it clear that the robber or the pirate can be moved, and is "Pirate off the map" of use?
- **Neutral colours:** is placing a piece for them after one's own fun, or too much tapping?
- **Two rolls and trade tokens:** are they understood without the rulebook?
- **Board:** can ships, harbour signs and pirate be told apart on the smallest phone, flat and in 3D?
- **The opponent:** is it good enough for trying things? A strong one comes later.
- **Length:** how long does a game to 14 points take?

## Related Documents

[slice-s1-handoff](slice-s1-handoff.md) · [open-questions](open-questions.md) · [decision-log](decision-log.md) · [future-enhancements](future-enhancements.md)
