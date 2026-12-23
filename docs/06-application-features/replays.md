# Replays

> **Maturity:** As built v1 (D-096 to D-098) · **Area:** Features · **Last reviewed:** 2026-12-23

## Purpose

Finished games are kept on every player's phone and can be watched again, move by move, with everybody's cards open. This is the canonical page for replays; other pages link here.

## Saving

- Every game that somebody has **won** is kept by itself, on the phone of every player. Games finished before this was built, and games nobody has won, have no replay.
- The host's app notes the moves while the game is played, out of sight. They are part of the unfinished save, so a game that was paused and resumed keeps its beginning ([saved-game-format](../08-storage-and-data/saved-game-format.md#as-built-d-082)).
- Only after the end does the host send the moves to the others ([message-protocol](../04-networking/message-protocol.md#replays-d-096)). Each phone plays them through the rules engine once and stores **the moves and what changed after each one**. A later change of the rules therefore does not spoil an old replay: watching uses the stored changes, never the rules.
- The receiver checks what it gets: a replay that does not lead to the winner and the points of the game's record is not stored.
- **A player who was away at the end** gets the replay at the next meeting, with the record of the game: when two phones connect, each may ask for up to five of their newest common games. This only works while both apps have the same rules version.
- The leaderboard's records are separate and are never touched by anything here.

## How many are kept

| Setting | Values | Start |
|---|---|---|
| Save finished games | on, off (what is saved stays) | on |
| How many to keep | 10, 25, 50, all | 25 |

- The newest push out the oldest. A game **kept for good** (the star) does not count and is never pushed out. Giving a game a name keeps it for good too; the star can be turned off again.
- Taking the star away deletes nothing at once: the game counts again from the next finished game on.
- Lowering the number says how many games will go, and asks before it removes them.
- A game that was deleted or pushed out does not come back from another phone.
- **No room on the phone:** the oldest games that are not kept for good make room, one by one, but only for a newer game. If that is not enough the new game is not stored, the page says so, and the leaderboard is not affected.

## The Replays page

Reached from Home. Two views, and the phone remembers the choice: **cards**, with a small picture of the board as it stood at the end, and a compact **list**. Both show the players with their points, the winner, the date and the map. A tap watches the game; the star keeps it; the button with three dots opens its name, how long it took, and Delete, which can be undone. 24 games are shown at first, the rest on request.

## Watching

The normal board, 3D or flat, without the buttons of a turn. It opens before the first move and stands still.

- **Everybody's cards are open from the start:** resources, unplayed development cards and all points, with a small plus or minus for what the move changed. A tap on a player opens their page.
- **Controls:** one move or one turn back and forward, play and pause, 1, 2 or 4 times the speed (about 1.2 seconds a move at first), and a bar to jump. Keys: left and right for a move, with Shift for a turn, Space to play, Escape to go back.
- **The words of the log** for the move stand beside the controls, with the turn and the number of the move.
- Upright the players are on top and the controls at the bottom; sideways the players stand left and right of the board. Turning the phone or changing the board keeps the place.
- The game's sounds do not play; only the buttons click.
- The parts of the screen keep their size, so the board stands still from move to move.

## In the code

| Part | Where |
|---|---|
| Building and reading a replay | `src/engine/replay.ts`: `buildReplay`, `replayTables`, `replayView`, `turnStarts` |
| Noting and sending | `src/session/host-session.ts`, `replay-exchange.ts`, `history-exchange.ts`. The parts go out at once at the end, before the host can tap Home; at a later meeting they go through the slow queue |
| Keeping | `src/stores/replay-store.ts`, stores `replays`, `replayData` and `settings` ([indexeddb-schema](../08-storage-and-data/indexeddb-schema.md)) |
| Screens, loaded on demand | `src/ui/screens/ReplaysScreen.tsx`, `ReplayScreen.tsx`, `src/ui/replays/` |

## Size, measured

Random players on a desktop computer; people need far fewer moves.

| Game | Moves | Sent | Stored, packed | Time to build |
|---|---|---|---|---|
| 2 players | 1,664 | 102 KB | 44 KB | 44 ms |
| 4 players | 2,413 | 152 KB | 72 KB | 67 ms |
| 4 players, map of 60 tiles | 1,692 | 106 KB | 52 KB | 55 ms |

The longest game tried, 2,500 moves of four players on 60 tiles, goes in 14 messages of at most 12.2 KB (the limit is 16 KB). Its unfinished save is 172 KB instead of 14 KB and still takes about 2 ms to pack. A game whose moves would weigh more than 1.4 MB gets no replay; nothing else about it changes.

## Limits

- After a jump on the 3D board every piece that was not there before drops into place, also when jumping back.
- Replays are only on the phone: deleting the app or its data deletes them. They cannot be exported.
- Not tried on phones yet. What to try: [playtest-feedback](../12-project-management/playtest-feedback.md#pf-07-replays).

## Related Documents

[game-history-and-summary](game-history-and-summary.md) · [saved-games](saved-games.md) · [message-protocol](../04-networking/message-protocol.md) · [persistence-overview](../08-storage-and-data/persistence-overview.md)
