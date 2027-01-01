# Game State Synchronisation

> **Maturity:** Planning baseline v0.1 · **Area:** Networking · **Phases:** 5 · **Last reviewed:** 2026-12-20

## Purpose

Specify how accepted actions turn into consistent client views, how clients detect and repair divergence, and how message size is kept under the limit.

## Principles

1. The host's state is the only truth; clients render **views** the host sends (never derive state from actions themselves).
2. Every accepted action increments `stateVersion` by exactly 1; every update carries its version.
3. The update contains the **recipient-specific dynamic view** plus **recipient-redacted events**; clients do not run a rules reducer.
4. A client that sees a gap or a hash mismatch asks for a full snapshot.

## Message design

### `STATE` (snapshot)

Full view including static parts (board, config, seat list, harbours). Sent at game start, on (re)join and on resync. Static parts are about 2 to 3 KB; the dynamic parts depend on game progress. Target below **10 KB**; absolute limit 16 KiB.

### `STATE_UPDATE`

```ts
{ version: n, dyn: DynamicView, events: GameEvent[], viewHash: string }
```

`DynamicView` = `GameView` **without** `board`, `config`, `seats[*].name/colour` (static), and **without the log** (clients append the received `events` to their local log). It contains: robber, pieces, per-seat counts and public VP, own hand and dev cards, bank counts, deck count, awards, turn state, pending trade, winner. Target below **4 KB**.

`viewHash` is a hash of the *full* recipient view that the client can recompute from its merged state; mismatch means divergence → `RESYNC_REQUEST`.

Why full dynamic view rather than a diff? It is simpler, robust to a missed message, and small. Diffing is an optimisation only if measurement shows a problem (P5-M2 records sizes and timing).

**In fog** (D-129) the board changes during the game, so it travels in every `dynamic` part and replaces the one of the snapshot ([fog](../03-game-engine/fog.md)). On the biggest map an update stays inside the budget below (tested).

## Ordering and delivery

```mermaid
sequenceDiagram
    participant C as Client
    participant H as Host
    C->>H: ACTION {actionId, baseVersion=41, ...}
    H->>H: applyAction -> version 42
    H->>C: ACTION_ACK {actionId, version 42}
    H->>C: STATE_UPDATE {version 42, dyn, events, hash}
    Note over C: ACK may arrive before or after the update; the UI waits for the update to render
    H->>C: STATE_UPDATE {version 43, ...} (other player's action)
```

- The host sends the update to **all** seats after each accepted action, including to the actor.
- The channel is ordered and reliable, so updates arrive in order. The client still checks `version === last + 1`.
- If `version > last + 1`, request resync; if `version <= last`, ignore (duplicate).
- Rejected actions produce only `ACTION_REJECT`; no version change.

## Events for animation and history

Each event carries the version it produced. Redaction per recipient is applied by `projectEventFor` ([game-state](../03-game-engine/game-state.md)). The client queues events to animate in order and shows the final view immediately if the user has navigated away or animations are off (the **view is authoritative, events are cosmetic**).

## Resync

```mermaid
sequenceDiagram
    participant C as Client
    participant H as Host
    C->>H: RESYNC_REQUEST {haveVersion}
    H->>C: STATE {full snapshot, version = current}
```

Triggers: version gap, hash mismatch, schema parse failure of an update, app returning to foreground after more than 5 s, rejoin. The host rate-limits resyncs (at most 1 per 2 s per client).

## Host's own view

The host's UI obtains its view through the same `projectFor` call after each action and the same event redaction, directly, without the network.

## Pause and presence

`PAUSE`/`RESUME` messages carry a reason and the seats involved; while paused the host rejects all `ACTION`s with `GAME_PAUSED` (a session-level code) and clients show an overlay. `PRESENCE` updates flow independently of versions (they do not change `stateVersion`).

## Size monitoring

The host measures the encoded size of every message in development builds and logs the maximum seen; CI includes a simulation that plays 1,000 bot games with real encoding and fails if any message exceeds 12 KiB (leaving headroom below 16 KiB).

If the log in `STATE` for a late joiner would push past the limit, the log is truncated to the last 50 entries.

## Failure modes

| Failure | Detection | Repair |
|---|---|---|
| Missed/duplicated message | version check | resync / ignore |
| Client bug (wrong merge) | hash mismatch | resync (and log a diagnostic) |
| Host bug (projection error) | I-11 tests, property tests | fix and release; cannot be repaired at runtime |
| Oversize message | sender-side check | split the log, shorten events; assert in tests |
| Slow client | `bufferedAmount` | drop stale non-critical messages (presence), never updates |

## Testing and Validation

- Session contract tests with a lossy transport (drop, duplicate, delay) assert eventual consistency (client view hash equals host's projection) in all cases.
- Property test: for random games, `merge(snapshotAt(v), update(v+1)) hash == projectFor(state(v+1)) hash`.
- Size test as above.

## Related Documents

[message-protocol](message-protocol.md) · [game-state](../03-game-engine/game-state.md) · [disconnection-and-reconnection](disconnection-and-reconnection.md)
