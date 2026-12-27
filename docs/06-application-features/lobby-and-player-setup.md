# Lobby and Player Setup

> **Maturity:** Planning baseline v0.1 · **Area:** Features · **Phases:** 4, 5 · **Last reviewed:** 2026-12-20

> **Superseded in part by [D-051](../12-project-management/decision-log.md):** there is only the network game. Ignore the hot-seat mode choice and the 'Hot-seat setup' section.

## Purpose

The user-facing behaviour of game creation, the lobby and joining. Protocol and sync rules are in [lobby-synchronisation](../04-networking/lobby-synchronisation.md).

## As built (D-068, D-079, D-080)

- **Lobby (D-079):** one row per seat with shape, name, host mark and, at the end, a tick for ready. In the person's own row the tick is a checkbox; in the others it only shows the state. A name the person may change is a button that opens name, colour and, for the host, Remove. The first free seat is **Add a player**. Then a row for the rules with a one-line summary, Start (host only, with the first reason it cannot start) and Close the lobby or Leave as a plain link.
- **Rules:** players, points to win, Friendly Robber, player trading and the six presets; the rest is under **More rules**, the harbour rates too. A new lobby has the rules for two players, and another number of players brings its own rules unless the host has changed some (D-080, [configurable-rules](../03-game-engine/configurable-rules.md)). Guests get a read-only list.
- **Add a player and Join:** the code and the live camera, with the text form folded away; nothing to confirm ([qr-connection-flow](../04-networking/qr-connection-flow.md)). Pairing also fits 640 x 360.

- **Badges (D-111):** up to three under each player's name; a tap shows them larger ([badges](badges.md)).

Where the plan below differs, this section describes what exists.

## Creating a game (host)

1. **Mode:** network game or hot-seat.
2. **Players:** 2 (experimental badge), 3 or 4. Network game: the number is the target; seats fill as players join. Hot-seat: names and colours for each seat; optional bots for testing.
3. **Rules:** preset (Standard, Quick, Long, Beginner) with an **Advanced** panel for individual options ([configurable-rules](../03-game-engine/configurable-rules.md)). Each option shows its default and a one-line explanation.
4. **Board:** Random (seed shown and editable under Advanced) or Beginner layout.
5. **Create.** The host sees the lobby.

## Lobby screen

| Region | Content |
|---|---|
| Header | Game name, rules summary chip ("Standard, 10 VP"), settings button (host) |
| Seats | Cards for each seat: colour/shape, name, status (Empty, Waiting, Connected, Unstable, Disconnected), ready tick, latency dot; host controls: Rename, Kick, Add player |
| Pairing area | **Add player** button (host); when open, the QR sheet ([qr-connection-flow](../04-networking/qr-connection-flow.md)) |
| Footer | Host: **Start game** (disabled with a reason line: "2 more players", "Waiting for Ana to be ready", "Pairing in progress"). Client: **Ready** toggle and **Leave** |

States for the **client** lobby view: connecting, waiting for players, ready, starting. A client sees the host's rules summary and can open the full config read-only.

## Name and colour

- Name defaults to the profile name; duplicates are suffixed ("Sam 2") by the host.
- The host may change both for others.
- **Shape:** comes with the seat; nobody chooses it.
- **Colour (D-090):** twelve ready-made colours, drawn in the player's own shape, one tap each. One that is taken, or too close to somebody's colour, is struck through and names that player. **Any colour** opens the picker as a second step of the same dialog (`src/ui/lobby/`): a square for strength and brightness, a bar for the hue, and a house and a road on land and at sea. Parts of the square too close to another player are hatched, and **Use the nearest free one** leads out of them. Nothing is sent before **Use this colour**.
- Somebody else can be faster: then the host refuses the choice and the player reads "Somebody else was first with that colour".
- A colour that is hard to see on the land or at the edge of the sea only gets a warning.
- The phone remembers the player's own choice once the host has accepted it, but not one the host made for somebody else.

## Join (client)

1. Tap **Join game**; check camera permission (explain why: "to scan the host's code").
2. Scan the host's code, show your own code, wait for connection.
3. Land in the lobby with a name prompt if none is saved.
4. On failure: clear reason and **Try again**.

## Hot-seat setup

Names and colours per local player; a **pass-the-device** screen appears whenever the active seat changes: it hides all hands, shows "Pass to Sam" and a large "I'm Sam" button ([session-abstraction](../02-architecture/session-abstraction.md)).

## Starting

When the host taps Start, everyone sees a short "Shuffling the board" transition (under 1.5 s), then the board appears at setup. The seat order is displayed. If a client drops during the transition, start is cancelled and the lobby reopens.

## Edge cases

| Case | Behaviour |
|---|---|
| Host changes rules after players are ready | Ready flags clear; toast "Rules changed" |
| Fewer players than config | Start disabled; offer "Change to N players" |
| Client's app version differs | Pairing refused with the update message |
| Host leaves the lobby | Everyone returns home with "The host closed the game" |
| Name too long or empty | Inline validation |
| A client wants to leave | Confirm; seat freed |

## Acceptance criteria (excerpt)

- A host can fill 3 client seats and start within 3 minutes of first launch on a fresh install, given working networking.
- Every lobby state is readable at 360 px width and 150% text size.
- Start is impossible unless all preconditions hold.

## Related Documents

[main-menu-and-settings](main-menu-and-settings.md) · [lobby-synchronisation](../04-networking/lobby-synchronisation.md) · [qr-connection-flow](../04-networking/qr-connection-flow.md)
