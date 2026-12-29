# Emotes

> **Maturity:** Built, checked in tests and browsers only · **Area:** Features · **Phases:** after S1 · **Last reviewed:** 2026-12-27

## Purpose

What players can show each other for a moment during a game, how it travels, and how to turn it off. The decision is [D-117](../12-project-management/decision-log.md); the wish is [PF-25](../12-project-management/playtest-feedback.md#pf-25-emotes).

## The seven

| Id | Name | Picture | For |
|---|---|---|---|
| `cloud` | Just My Luck | A cloud that is struck by its own lightning | A bad roll, or being robbed |
| `chest` | Finders Keepers | A treasure chest that swallows a card | A stolen card |
| `goat` | No Deal | A goat that eats the offered card and shakes its head | A trade refused |
| `kettle` | Any Day Now | A kettle that boils over | Somebody takes ages |
| `crab` | Bravo | A crab that claps | A lucky roll, a good move, a good game |
| `coconut` | You What?! | A coconut whose lid flies off | A shock |
| `tortoise` | Sorry! | A tortoise with a flower | You had to block somebody |

They are stickers: an ink outline, flat colours and a thick cream edge, so that they stand out on any tile and look nothing like a [badge](badges.md). Each moves once, for 1.6 seconds, and has a sound of its own that follows the movement.

Any **badge** on the player's own shelf can be sent as well. All badges share one sound, and the name of the badge stands below it. A secret badge ([secret-game](secret-game.md)) is shown as a secret on every phone, also on the sender's: you see what the others see.

## How it works

- **The button** is a round smiling speech bubble in the free corner of the sea: upright just above the dice, sideways left of Trade. It keeps its place on everybody's turn, and is hidden while something else is open. On the winner screen it stands at the top left of the window.
- **The panel** has the seven and the way to the badges. One tap sends and closes it; a tap beside it, Esc or the phone's back button closes it. Nothing asks for confirmation.
- **What is sent** comes out of the sender's pill with their name, shape and colour, on every phone, while the pill glows. It stays for 2.6 seconds. The player's own comes out of the button. There is one per player at a time; a new one replaces the old. It never takes a tap, and it lies on top of open windows.
- **When:** any time from the first placement on, and after the end. Not in the lobby and not while the game is paused.
- **Five seconds** between two of one player. A ring round the button runs out meanwhile.
- **Off:** the switch in the game menu removes the button, the pictures and the sounds on this phone, and is remembered. The switch on a player's page mutes that player for this game. Nobody is told of either.
- **Reduced motion:** a still picture that fades in and out.
- **Against the computer** there are none, and no switch.
- The log, replays, statistics and saved games know nothing of emotes.

## How it is built

| Part | Where |
|---|---|
| What can be sent, and the five seconds | `src/protocol/emote.ts` |
| Messages `EMOTE` and `EMOTE_NEWS` | [message-protocol](../04-networking/message-protocol.md) |
| Sending, checking and passing on | `sendEmote` and `emoteNews` of the sessions; `passOnEmote` in `src/session/host-session.ts` |
| On and off, muted players | `src/platform/emote-setting.ts`, `src/stores/emote-store.ts` |
| Button, switch and timing | `src/ui/emotes/EmoteButton.tsx`, `use-emotes.ts` (in the start bundle) |
| Drawings, movements, panel | `src/ui/emotes/`, `src/ui/theme/emotes.css`, fetched when a game begins |
| Badges to choose from | `src/ui/badges/BadgeChoice.tsx`, fetched with the badges |
| Sounds | `public/sounds/emote-*.mp3`, made by `assets-src/sounds/emotes.py` |

**What the host checks:** that the message is one of the seven or a well-formed badge, that a game is running or over, and that five seconds have passed (it allows half a second less, because messages do not all take equally long). Anything else is dropped without an answer. The sender is the seat of the connection and cannot be chosen.

**What it cannot check:** whether a badge was earned. The games behind it may never have been on the host's phone. The app only offers badges from the player's own shelf; a changed app could show one it does not have. That is the same as for the badges in the lobby ([badges](badges.md)) and costs nobody anything.

## Tests

`tests/session/emotes.test.ts` (who gets it, the five seconds, lobby, pause, after the end, wrong messages), `tests/stores/emotes.test.ts`, `src/platform/emote-setting.test.ts` and `tests/e2e/emotes.spec.ts` (two pages: sending, sounds, muting, off, both ways round, reduced motion, winner screen). None of this says anything about real phones.

## Related Documents

[badges](badges.md) · [message-protocol](../04-networking/message-protocol.md) · [interaction-and-animation](../05-interface-and-design/interaction-and-animation.md) · [decision-log](../12-project-management/decision-log.md)
