# Saved Games

> **Maturity:** Planning baseline v0.1 · **Area:** Features · **Phases:** 4, 5 · **Last reviewed:** 2026-12-20

> **Superseded in part by [D-051](../12-project-management/decision-log.md):** there are no hot-seat saves; only the host saves a network game.

> **Built differently in places, see [As built](#as-built-d-082) (D-082).** The rest of this page is the original plan.

## Purpose

The user-facing behaviour of saving, listing, resuming, exporting and importing games (REQ-PERS-02 to REQ-PERS-06). Data formats are in [saved-game-format](../08-storage-and-data/saved-game-format.md).

## What is saved, and by whom

| Who | What | When |
|---|---|---|
| **Host** (network) | Authoritative game: state, action log, config, seat names/colours | Automatically after every accepted action; explicitly on Save and quit |
| **Local (hot-seat)** | Same | Same |
| **Client** | A **rejoin record** only (session, seat, token, host label); no game state | On join and after each rejoin |

Clients cannot resume a game on their own; only a host holds the full state.

## Saved games list (Home → Resume)

Each entry: name (auto: "Game with Ana, Raj, Sam"), date and time, mode (network or hot-seat), players with colours, turn number, current VP summary, rules chip, size. Actions: **Resume**, **Rename**, **Export**, **Delete** (confirm).

Autosave keeps **one live save per game**; the user can also take a **named snapshot** ("Before the big trade") from the pause menu (up to 5 snapshots per game, oldest dropped on request only).

## Resuming

1. Choose the game → **Resume**.
2. Hot-seat: opens immediately at the saved turn with the pass-device screen.
3. Network: the **resume lobby** opens; seats are pre-filled; players claim seats by pairing and choosing their name; the host confirms; **Continue** when all are ready ([host-lifecycle](../04-networking/host-lifecycle.md)).
4. The game continues from the exact saved version; the log shows "Game resumed".

## Export and import

- **Export** creates a file `name.hexsave.json` (final extension decided with the brand) containing the save and a checksum. On iOS it goes through the share sheet / Files; on Android the Filesystem and Share plugins.
- **Import** reads a file, validates schema, version and checksum, and adds it to the list; a save with a **newer** format version is refused with an update prompt; an older one is migrated ([data-migration](../08-storage-and-data/data-migration.md)).
- Purpose: backup against iOS storage eviction, moving a game to another host device when the host phone is unavailable, and sharing test cases.
- Warning in the UI: a save contains **all players' hidden cards**; share it only with people who should see them.

## Storage warnings

If persistent storage is not granted (iOS), the saved games screen shows a notice recommending export after each session and explains the eviction risk (F-16).

## Limits

| Limit | Value |
|---|---|
| Live saves | 20 games (oldest finished games dropped with a prompt) |
| Snapshots | 5 per game |
| Size per save | under 200 KB typical (state + compact action log) |

## Edge cases

| Case | Behaviour |
|---|---|
| Save corrupted | Fall back to the other slot of the double-buffer; if both bad, offer export of the raw data and removal |
| Rules version differs after an app update | Replay compatibility check; if the engine changed outcomes, warn: "This game was started on rules version N" and resume with the **state** (not replay), flagging that replay verification is unavailable |
| Storage full | Block autosave with an error; offer to delete finished games |
| Resume while a game is running | Not offered |

## As built (D-082)

- **A game somebody quits has no result and can be resumed.** Saving is automatic; there is nothing to tap.
- **Home** shows a card "Unfinished game" above the name: the players with their points, the turn, when it was last played, and one gold button. The host has **Resume**, the others have **Rejoin your game**, which needs no name. Older games are folded away below. Points of other players leave out their hidden cards.
- **Throw away** asks nothing, but can be undone until the player leaves the screen.
- **Resume** with one missing player goes straight to the code for them; otherwise to the paused game with a Reconnect button for each.
- The host's leave dialog says that the game is saved. The other players are told that they can rejoin when the host has resumed it.
- A game from an app with other rules, or a damaged one, is shown with the reason and can only be thrown away.
- Only the seat played last is offered to a client. Older ones follow when it is gone, and "Join a game" works for any of them.

Not built: names, snapshots, export, import, sizes, the storage warning. The limit is 5 unfinished games per device, not 20.

## Testing and Validation

Round-trip tests; kill-at-random-point tests (the save is always valid); import fuzz; migration tests with fixtures per format version.

## Related Documents

[game-recovery](../08-storage-and-data/game-recovery.md) · [persistence-overview](../08-storage-and-data/persistence-overview.md) · [data-migration](../08-storage-and-data/data-migration.md)
