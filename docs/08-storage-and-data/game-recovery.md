# Game Recovery

> **Maturity:** Planning baseline v0.1 · **Area:** Storage · **Phases:** 5 · **Last reviewed:** 2026-12-20

> **Built differently in places, see [As built](#as-built-d-082) (D-082).** The rest of this page is the original plan.

## Purpose

Describe how a game survives crashes, kills and host loss, and what the user must do. Replaces the handoff's "reconnection" assumption with what is actually possible (F-01, [disconnection-and-reconnection](../04-networking/disconnection-and-reconnection.md)).

## Failure cases and recovery

| Failure | Data loss | Recovery |
|---|---|---|
| Client app killed or phone locked too long | None (client holds no authoritative state) | **Rejoin** by QR with the stored token |
| Client storage evicted | Client's rejoin record | Host **claims the seat by name** |
| Host app killed / crashed | At most the in-flight action | Host reopens → **Resume**; all clients re-pair |
| Host phone dies | At most the in-flight action | Charge and resume, or **export the save** and resume on another device |
| Save write interrupted | None (double slot) | Next launch uses the last good slot |
| Corrupted save | The newer slot only | Fall back to the other slot; otherwise offer raw export |
| App updated with different rules version | None | Resume by state with a notice ([saved-games](../06-application-features/saved-games.md)) |
| Browser data cleared | Everything on that device | Restore from an exported file |

## Host autosave

After each accepted action the host schedules a save: debounce 250 ms, max wait 2 s, and **immediately** on `PAUSE`, `visibilitychange: hidden`, `pagehide`, victory and Save-and-quit. The save writes the non-current slot and flips the index in one transaction ([indexeddb-schema](indexeddb-schema.md)). On the host, saves never block action processing: they are asynchronous with a single in-flight write and a "dirty" flag that triggers one more write when the first completes.

## What a restart means

Resuming creates a **new session**: new `sessionId`, new seat tokens, all clients re-pair. Game state continues from the saved `stateVersion`. In-flight actions of clients are gone; clients must treat unacknowledged actions as failed and use the fresh snapshot.

```mermaid
sequenceDiagram
    participant H as Host
    participant Ci as Clients
    Note over H: App killed during Sam's turn
    H->>H: Relaunch, Resume game
    H->>H: Load slot, verify hash, new sessionId
    H->>Ci: (QR pairing again, one client at a time)
    Ci->>H: HELLO (name, old token ignored)
    H->>H: Host confirms the claim "Sam = seat s2"
    H->>Ci: WELCOME + STATE (current version)
    H->>Ci: RESUME
```

## Claiming seats

In the resume lobby each saved seat is listed as **Unclaimed**. A pairing client chooses the matching name from a list (or the host assigns the seat by tapping it). The host confirms. Since the seat tokens of the previous session are meaningless, identity is established **by the host's eyes**, which is acceptable for a living-room game ([threat-model](../11-security-and-reliability/threat-model.md)). A client whose rejoin record points to the old session shows "Host restarted the game. Join again" and clears that record.

## Verification on load

1. Parse and Zod-validate.
2. `hashState(state) == stateHash`.
3. Invariants I-1 to I-12.
4. If the version matches, optional replay check in the background; mismatch is a warning, not a blocker, because state is authoritative.
5. Any failure → try the other slot → else quarantine and report.

## As built (D-082)

**Saving** (`src/session/game-saver.ts`): the host writes at the start of the game and after every accepted action, 250 ms after the last change and at most 2 s after the first. It writes at once when the game pauses, when the host leaves, and when the page is hidden or closed (`src/app/bootstrap.ts`). One write runs at a time; what happens meanwhile goes into one more. The slots `<gameId>:A` and `<gameId>:B` take turns, and after a resume the first write goes to the slot that was not loaded. A failed write is tried again with the next change and never reaches the game. There is no separate index: loading takes the intact slot with the highest state version.

**Deleting:** the save goes when somebody has won. A game whose record is already kept is left out of the list, should the app have closed in between. The newest five unfinished games are kept.

**Resuming** (`HostSession.resume`): the game starts paused with every other seat away. Unlike the plan above, the **session id and seat tokens are the old ones**, so coming back after the host's app was closed is the same as after a lost connection, and a player's stored seat still works. There is no resume lobby: the host taps Reconnect for each player. With one missing player the code opens by itself. Who may take a seat: [session-and-identity](../04-networking/session-and-identity.md#as-built-d-082).

**The clock:** the turn goes on with the time that was left, at least 5 s. Pauses, and the time between two sittings, do not count as time played.

**What can be lost:** the actions of the last moment (up to 250 ms, or up to 2 s in quick play) when the app is killed without being hidden first.

**Not built:** export of a save, resuming on another device, and a warning when saving fails or storage is not persistent. Tried in tests and in desktop Chromium only, not on phones.

## Testing and Validation

- **Kill tests:** a harness kills the host process (Playwright page close, device app kill) at random moments during play; resume must always succeed with the last accepted action or the one before it.
- **Chaos:** random failures of the save writer (throw before, during, after) in unit tests.
- **Devices:** kill the host app on iOS and Android, resume, rejoin all clients, finish the game (P5-M5, P5-M6).

## Related Documents

[saved-game-format](saved-game-format.md) · [host-lifecycle](../04-networking/host-lifecycle.md) · [failure-handling](../11-security-and-reliability/failure-handling.md)
