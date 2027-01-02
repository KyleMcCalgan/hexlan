# Message Protocol

> **Maturity:** Planning baseline v0.1 · **Area:** Networking · **Phases:** 5 · **Last reviewed:** 2026-12-20

## Purpose

The application-level protocol that runs over the data channel after pairing. `src/protocol/` holds the schemas (Zod), types and version constants; this document is the specification they implement.

## Constants (RECOMMENDED starting values; tune in Phase 2/5)

| Constant | Value |
|---|---|
| `PROTOCOL_VERSION` | 16 (2: D-073, 3: D-074, 4: D-077, 5: D-080 and D-081, 6: D-084, 7: D-090, 8: D-096, 9: D-110, 10: D-111, 11: D-116, 12: D-117, 13: D-120, 14: D-129 and D-130, 15: D-131, 16: D-132) |
| Max message size | 16 KiB (UTF-8 bytes of the JSON text) |
| Heartbeat | host and client send `PING` every 3 s |
| Presence | `online` (< 6 s since last message), `unstable` (6 to 15 s), `offline` (> 15 s) |
| `HELLO` deadline | 5 s after channel open |
| Action response deadline | 10 s (client shows "waiting for host") |
| Idempotency window | host remembers the last 64 `actionId`s per seat |

## Envelope

Every message is a JSON object:

```json
{ "v": 3, "t": "ACTION", "n": 17, "d": { } }
```

| Field | Meaning |
|---|---|
| `v` | protocol version (integer) |
| `t` | message type (string enum) |
| `n` | sender's monotonically increasing sequence number (per connection, starting at 1) |
| `d` | type-specific data object |

Receivers drop (and count) any message that fails: JSON parse, size, envelope schema, version, or the type-specific schema. Unknown `t` values are ignored with a log line (forward compatibility), never executed.

## Message catalogue

### Handshake and lobby

| Type | Dir | Data (`d`) |
|---|---|---|
| `HELLO` | C→H | `{ appVersion, rulesVersion, protocolVersion, name, paint?: string, badges?: ShownBadge[], sessionId?: string, seatToken?: string }` (`sessionId` and `seatToken` only when rejoining) |
| `WELCOME` | H→C | `{ sessionId, seat, seatToken, lobby }` (or `{ sessionId, seat, seatToken, snapshot }` when a game is running) |
| `REJECT` | H→C | `{ reason: RejectCode, detail? }` and the host then closes |
| `LOBBY_UPDATE` | H→C | `{ lobby }` full lobby state (names, colours, ready, connection, config) |
| `SET_PROFILE` | C→H | `{ name?, paint?, badges? }` (`paint` is a free colour, `#rrggbb`; `badges` are the up to three badges a player shows, `{ id, grade, count }`; nobody can set those of somebody else) |
| `SET_READY` | C→H | `{ ready: boolean, configVersion: number }` (`ready: true` is ignored unless `configVersion` is current; see [lobby-synchronisation](lobby-synchronisation.md)) |
| `LOBBY_REJECT` | H→C | `{ request: 'SET_PROFILE' \| 'SET_READY', code: 'NOT_OPEN' \| 'NOT_ALLOWED' \| 'BAD_NAME' \| 'COLOUR_TAKEN' \| 'STALE_CONFIG' \| 'NOT_IN_LOBBY' }` sent with a fresh `LOBBY_UPDATE` so the client can show why (added in S1-M1) |
| `START_GAME` | H→C | `{ config, seed?, seatOrder }` followed by `STATE`. In fog the seed is left out (D-129) |
| `GOODBYE` | both | `{ reason: 'leave' \| 'kicked' \| 'host_closed' \| 'shutdown' \| 'replaced' }` |

`RejectCode`: `VERSION_MISMATCH`, `RULES_MISMATCH`, `SESSION_MISMATCH`, `SESSION_FULL`, `GAME_IN_PROGRESS`, `BAD_TOKEN`, `SEAT_TAKEN`, `HOST_BUSY`, `MALFORMED`.

### Game

| Type | Dir | Data |
|---|---|---|
| `STATE` | H→C | `{ version, view, eventsSince?: [] }` full snapshot of the recipient's view |
| `STATE_UPDATE` | H→C | `{ version, dyn, events, viewHash }` (`dyn` = the dynamic part of the recipient's view): see [game-state-synchronisation](game-state-synchronisation.md) |
| `ACTION` | C→H | `{ actionId, baseVersion, action }` |
| `ACTION_ACK` | H→C | `{ actionId, version }` accepted |
| `ACTION_REJECT` | H→C | `{ actionId, reason: RejectReason, version }` |
| `RESYNC_REQUEST` | C→H | `{ haveVersion }` |
| `PAUSE` / `RESUME` | H→C | `{ reason, seats? }` |
| `PRESENCE` | H→C | `{ seats: Record<SeatId, 'online'|'unstable'|'offline'> }` |
| `CLOCK` | H→C | `{ leftMs, totalMs }` the turn timer has started, changed or stopped (`leftMs` null). Sent after the state it belongs to, after a `RESUME` and after a resync (D-077) |
| `GAME_STATS` | H→C | `{ turns, rolls, seats }` the public totals while the game runs (D-110): how often each number was rolled, and per seat only sums that everybody could have counted at the table ([what they are](../06-application-features/game-history-and-summary.md#statistics-during-the-game-d-110)). Sent after the `STATE` at the start, after a `STATE_UPDATE` that changed a total, after a rejoin, and after the `STATE` of a resync |
| `GAME_SUMMARY` | H→C | `{ stats, durationMs, times, record }` the numbers of the whole game and what every phone keeps of it (D-081), sent once after somebody has won, and again after a `RESYNC_REQUEST` from then on (D-073) |
| `BADGE_EARNED` | C→H | `{ badge }` this player has just earned a badge that everybody should hear about. Taken only after the end, once per player and game (D-111) |
| `BADGE_NEWS` | H→C | `{ seat, badge }` the same, passed on to everybody else |
| `EMOTE` | C→H | `{ emote }` shows the others one of our emotes (`{ kind: 'emote', id }`) or a badge (`{ kind: 'badge', badge }`) for a moment (D-117). Taken while the game runs and after its end, not in the lobby or a pause, and once in five seconds per seat; dropped without an answer otherwise ([emotes](../06-application-features/emotes.md)) |
| `EMOTE_NEWS` | H→C | `{ seat, emote }` the same, passed on to everybody else. Not repeated after a rejoin or a resync |
| `ROBBER_HOVER` | C→H | `{ hex }` where this player is trying the robber, or with Seas the pirate (a tile of the sea), before putting it down, or `null` (D-130). Taken only from the seat that has to move it, and only for a tile it may go to; dropped without an answer otherwise |
| `ROBBER_HOVER_NEWS` | H→C | `{ seat, hex }` the same, passed on to everybody else. Gone with the next action. Not repeated after a rejoin or a resync |

### Finished games (D-081)

| Type | Dir | Data |
|---|---|---|
| `HISTORY_HAVE` | both | `{ ids, last, wants? }` the finished games this phone has in which both sides took part, at most 200 ids per message; `last` ends the list, and with it `wants` names up to 5 of them whose replay this phone would like (D-096) |
| `HISTORY_RECORDS` | both | `{ records }` 1 to 5 games the other side did not name |

`src/session/history-exchange.ts` does this between the host and each client, once per connection: after `WELCOME`, and again after a rejoin (the host then sends a `LOBBY_UPDATE` too, because the snapshot does not hold the player ids). It goes on while a game runs.

- A game is only sent, and only accepted, when the player ids of **both** sides are in it, once each. A game that is already stored is never replaced.
- At most four messages a second per side, so it stays far below the rate limit of rule 5 and leaves room for the game. At most 2,000 games per connection and direction, the newest first; anything beyond is ignored.
- Without a player id (`HELLO.playerId`, `LobbySeat.playerId`) or a history on either side nothing is sent and what arrives is ignored. A failure never reaches the session.

### Replays (D-096)

| Type | Dir | Data |
|---|---|---|
| `REPLAY` | both | `{ gameId, rulesVersion, part, parts, setup?, moves }` the moves of a finished game, 1 to 400 per part and at most 128 parts, in order; `setup` (rules, seed, players) is in the first part only |

- **Never before the end.** The moves tell everything that was hidden. The host sends them to the players when somebody has won, after `GAME_SUMMARY`; a client ignores a `REPLAY` of the game it is still playing.
- Parts are filled by size, about 12 KB each. A receiver takes them only in order and drops the whole replay when one is missing or does not fit.
- After two phones have exchanged their records, each also sends replays: those the other asked for in `wants`, and those of the newest games it did not know. At most five per connection and direction, through the same slow queue. Only games in which both took part are sent or accepted, and only when the rules version is the same.
- The receiver rebuilds the game and stores it only if the winner and the points are those of the game's record ([replays](../06-application-features/replays.md)).

### Housekeeping

| Type | Dir | Data |
|---|---|---|
| `PING` | both | `{ t: number }` sender timestamp (ms, sender clock) |
| `PONG` | both | `{ t, echo }` echoes the ping time; used for RTT |
| `ERROR` | both | `{ code, message? }` protocol-level errors; counted toward the abuse limit |

## Rules

1. **Order:** the channel is ordered and reliable. `n` is used for diagnostics, replay detection after a bug, and tests, not for re-ordering.
2. **Idempotency:** `ACTION.actionId` (client-generated UUIDv4) lets a client resend after a transient glitch; the host replays the stored `ACK`/`REJECT` instead of re-applying.
3. **Optimistic concurrency:** `baseVersion` is the `stateVersion` the client rendered when it acted. The host applies the action to its **current** state regardless (the engine validates legality, which is the real safeguard); `baseVersion` is used for diagnostics and to reject clearly stale UI intents (for example, an action based on a version more than 1 behind with `MUST_ROLL_FIRST` ambiguity): policy PROPOSED: apply if legal, never reject only for staleness, except for `RESPOND_TRADE` and `CONFIRM_TRADE`, which must match the pending trade id.
4. **Authority:** the sender seat is the host's record for the connection, **never** a field in the message. An action cannot name another actor.
5. **Rate limit:** more than 30 messages per second from a client, or 10 consecutive invalid messages, disconnects it (R-12).
6. **Size:** larger messages are never sent; receivers drop larger ones.
7. **No secrets:** `STATE`, `STATE_UPDATE` and `WELCOME.lobby` contain only the recipient's view ([game-state](../03-game-engine/game-state.md)). Two messages hold other players' cards: `GAME_SUMMARY` (the development cards left in each hand) and `REPLAY` (all moves of the game). The host sends them only when the game is over, and a client ignores them before that (D-073, D-096). `GAME_STATS` is sent during the game and holds totals only: no kinds of cards, no bought cards, no points.
8. **Versioning:** adding an optional field is backward compatible; renaming, removing or changing semantics bumps `PROTOCOL_VERSION`. A host refuses clients with a different **major** protocol version (`VERSION_MISMATCH`); rules version must match exactly (`RULES_MISMATCH`) because it changes game outcomes. The refusal is written in the version of the phone that is refused, because an app drops messages of any other version and would otherwise only see the connection close.
9. **Time:** no message relies on synchronised clocks; `PING.t` is only echoed back.

## Implementation status (S1-M1)

IMPLEMENTED in unit and in-memory tests only (no device result; see [milestone-tracker](../12-project-management/milestone-tracker.md)):

- `src/protocol/messages.ts` holds one strict Zod schema per type, `encode(message)` (validates and enforces the 16 KiB UTF-8 limit) and `decode(text, from)` (never throws; order: size, JSON, envelope, version, type, direction, data). `from` is the sender (`'client'` or `'host'`), so a message sent the wrong way is `wrong_direction`.
- The envelope allows no extra keys, `n` is at least 1 and `d` must be an object. Unknown `t` values come back as `unknown_type` for the caller to log and ignore.
- Game payloads (`view`, `dyn`, `events`, `action`, `snapshot`) are `unknown` until the engine's schemas exist (S1-M5); their envelope fields are already strict.
- `GameConfig` inside `LOBBY_UPDATE` and `START_GAME` is checked with the engine's own schema ([ADR-010](../02-architecture/architecture-decisions/adr-010-protocol-may-import-engine-schemas.md)).
- `START_GAME.seatOrder` lists the seats taking part in lobby order; the turn order is derived by the engine from `config.seatOrderMode` and the seed.

## Implementation status (S1-M5)

The game payloads are the engine's Zod schemas now ([D-056](../12-project-management/decision-log.md)): `ACTION`, `ACTION_REJECT` (engine reasons plus `GAME_PAUSED` and `NOT_PLAYING`), `STATE`, `STATE_UPDATE` (with `dyn` = the view without config, seed, board and seat order, and a `viewHash` the client recomputes), `WELCOME.snapshot`. Measured over random games with real encoding (tests/protocol/message-size.test.ts): the largest `STATE` was about 4.1 KB and the largest `STATE_UPDATE` about 2.8 KB, against the 12 KiB budget. `PROTOCOL_VERSION` was **not** bumped (nothing deployed); the owner is asked to confirm.

## Implementation status (D-073)

`PROTOCOL_VERSION` became 2, because an app of version 1 does not know `GAME_SUMMARY` and would show no end statistics. **Migration:** none; all players need the same version, and a phone with the other one is told so when it joins (in the browser: reload with a connection, then try again). Saved games and the QR codec did not change. The largest `GAME_SUMMARY` stays under the 12 KiB budget in the random games of tests/protocol/message-size.test.ts. Tested in memory only.

`PROTOCOL_VERSION` became 4 with the turn timer (D-077): `GameConfig` has three new required fields and `CLOCK` is new, so an app of version 3 would refuse the lobby. **Migration:** none; all players need the same version, and there are no saved games yet. The QR codec did not change.

`PROTOCOL_VERSION` became 5 with the player id and the exchange of finished games (D-081) and the new required field `portRates` in `GameConfig` (D-080). **Migration:** none; all players need the same version. The QR codec did not change. The largest history messages stay under the 12 KiB budget (tests/protocol/message-size.test.ts). Tested in memory and between two Chromium windows only.

`PROTOCOL_VERSION` became 6 with drawn maps (D-084): `GameConfig` has the new required field `supplies` and can hold a map, and the board in a view no longer has a radius. The map travels inside the rules (`LOBBY_UPDATE`) and as the board of the game. A map of 60 tiles with everything built stays under the message budget (tested). `RULES_VERSION` became 3. **Migration:** none; all players need the same version, and a game saved before is refused with a message. The QR format did not change.

`PROTOCOL_VERSION` became 7 with the players' own colours (D-090): a seat in the lobby can have a `paint`, `HELLO` says which one the player would like, and `SET_PROFILE` changes the paint instead of the shape. **Migration:** none; all players need the same version. `RULES_VERSION`, the save format and the QR format did not change: a game saved before has no paints and shows the classic colour of each shape (tested in tests/session/saved-game.test.ts).

`PROTOCOL_VERSION` became 8 with replays (D-096): `REPLAY` is new and `HISTORY_HAVE` can carry `wants`. **Migration:** none; all players need the same version. `RULES_VERSION` and the QR format did not change; unfinished saves of format 1 still open. Tested in memory and in browsers only.

`PROTOCOL_VERSION` became 9 with the statistics during the game (D-110): `GAME_STATS` is new. **Migration:** none; all players need the same version. `RULES_VERSION`, the save format and the QR format did not change: the totals come from the log that is already saved with a game. The message stays under 1 KiB (tests/protocol/message-size.test.ts). Tested in memory and in browsers only.

`PROTOCOL_VERSION` became 10 with badges (D-111): a seat in the lobby, `HELLO` and `SET_PROFILE` can carry `badges`, a finished game's record can have a `badges` part, and `BADGE_EARNED` and `BADGE_NEWS` are new. **Migration:** none; all players need the same version. A badge is for show: the host checks its form and passes it on, and an app that does not know a badge leaves it out. `RULES_VERSION` and the QR format did not change; unfinished saves of formats 1 and 2 still open, but such a game counts for no badge. Tested in memory and in browsers only.

`PROTOCOL_VERSION` became 11 with the turn times (D-116): `GAME_SUMMARY` has the new field `times`, how long each player took in the opening, before the roll and in the rest of their turns, in milliseconds on the host's clock; null for a game begun before. **Migration:** none; all players need the same version. Unfinished games are saved in format 4, older ones still open. Tested in memory only.

`PROTOCOL_VERSION` became 12 with emotes (D-117): `EMOTE` and `EMOTE_NEWS` are new. **Migration:** none; all players need the same version. `RULES_VERSION`, the save format and the QR format did not change. Tested in memory and between two Chromium windows only.

`PROTOCOL_VERSION` became 13 with the same terrain apart (D-120): the board in `GameConfig` can have the new optional field `terrainApart`, on by default, and an app of version 12 would drop such a lobby as invalid. **Migration:** none; all players need the same version. A missing field means off, so `RULES_VERSION`, the save format and the QR format did not change, and unfinished games and replays from before still open. Tested in memory and in browsers only.

`PROTOCOL_VERSION` became 14 with fog and the robber in the hand (D-129, D-130): the board in `GameConfig` and a map can have the new optional field `fog`, a tile in a view can be `unknown`, `START_GAME.seed` became optional, an update can carry the board, and `TILES_FOUND`, `ROBBER_HOVER` and `ROBBER_HOVER_NEWS` are new. **Migration:** none; all players need the same version. A missing `fog` means off, so `RULES_VERSION`, the save format and the QR format did not change. Tested in memory and between two Chromium windows only.

`PROTOCOL_VERSION` became 16 with the Seas rules (D-132): `GameConfig` has the optional field `seas`, and there are new actions, events and optional fields of the view. A game without the expansion sends what it sent before. **Migration:** none; all players need the same version. Stored maps, saved games and replays stay valid as they are.

It became 15 with fog on single tiles (D-131): a map in `GameConfig` can have the new optional field `fogged`, which an older app refuses. **Migration:** none; all players need the same version. Stored maps, saved games and replays stay valid as they are.

It became 3 with D-074: points to win may now be 3 to 20 instead of 8 to 15. An older app would drop such a lobby as invalid and show nothing, so it is refused at the start instead.

## Handshake sequence

```mermaid
sequenceDiagram
    participant C as Client
    participant H as Host
    Note over C,H: Data channel open
    C->>H: HELLO {versions, name, sessionId?, seatToken?}
    alt compatible and a seat is available (or token matches)
        H->>C: WELCOME {seat, seatToken, lobby | snapshot}
        H->>C: LOBBY_UPDATE (and to all other clients)
    else refused
        H->>C: REJECT {reason}
        H--xC: close
    end
    loop every 3 s
        C->>H: PING
        H->>C: PONG
    end
```

## Implementation notes

- `protocol/messages.ts` exports Zod schemas and inferred types, and `encode(msg)` / `decode(text)` (decode returns `Result<Message, DecodeError>`, never throws).
- A single `ProtocolVersion` compatibility function (`isCompatible(local, remote)`) is the only place version logic lives.
- JSON is the v1 format for debuggability. A binary encoding is a later option if size matters.

## Testing and Validation

Schema tests for every message (valid, missing fields, extra fields rejected, oversize, wrong types); fuzz tests of `decode`; a contract test where `HostSession` and `ClientSession` talk through the in-memory transport and through a lossy/delaying test transport.

## Related Documents

[session-and-identity](session-and-identity.md) · [game-state-synchronisation](game-state-synchronisation.md) · [message-validation-and-session-integrity](../11-security-and-reliability/message-validation-and-session-integrity.md)
