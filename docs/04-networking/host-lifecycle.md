# Host Lifecycle

> **Maturity:** Planning baseline v0.1 · **Area:** Networking · **Phases:** 5 · **Last reviewed:** 2026-12-20

> **Built differently in places, see [As built](#as-built-d-082) (D-082).** The rest of this page is the original plan.

## Purpose

Describe what the host device does from creating a game to ending or resuming it, and the extra care a host needs.

## Why the host is special

The host runs the authoritative engine, holds the secrets, keeps up to three connections, and owns the autosave. If it sleeps, the game stops. This is a consequence of ADR-002, and the product must make it easy to be a good host.

## States

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Lobby: Create game / Resume game
    Lobby --> Pairing: Add player
    Pairing --> Lobby: success / cancel / timeout
    Lobby --> Playing: Start
    Playing --> Paused: seat offline
    Paused --> Playing: all back
    Playing --> Ended: victory
    Playing --> Saved: Save and quit
    Paused --> Saved: Save and quit
    Ended --> Idle
    Saved --> Idle
    Lobby --> Idle: close lobby
```

## Responsibilities

| Responsibility | Notes |
|---|---|
| Keep the screen on | Acquire a wake lock on entering Lobby; show status; warn if not held ([app-lifecycle-and-keep-awake](../07-platforms-and-distribution/app-lifecycle-and-keep-awake.md)). |
| Keep the app in the foreground | Show a banner reminding the host not to switch apps; log foreground/background transitions. |
| Manage pairings | One at a time, OFFER TTL 120 s, at most 3 live clients. |
| Heartbeat and presence | Maintain per-seat state; auto-pause. |
| Authoritative engine | Single instance, single thread of action processing: actions are queued and applied one at a time in arrival order. |
| Autosave | After each accepted action; double-slot ([game-recovery](../08-storage-and-data/game-recovery.md)). |
| Own seat | Played through a loopback client path ([session-abstraction](../02-architecture/session-abstraction.md)). |
| Cleanup | Close all connections on exit; release wake lock. |

## Action processing

A simple FIFO queue per host: each inbound message is validated ([message-validation-and-session-integrity](../11-security-and-reliability/message-validation-and-session-integrity.md)), then its action applied synchronously. The engine is fast (microseconds to a few ms); no concurrency problems exist because JavaScript is single-threaded and actions are processed to completion.

## Resource limits

| Resource | Limit | Reason |
|---|---|---|
| Live client connections | 3 | 4 seats |
| Pairing attempts in flight | 1 | simplicity, camera and CPU |
| Messages per client per second | 30 | abuse protection |
| Memory | state under 30 KB, logs bounded | trivial |
| Peer connections lifetime | closed on `closed`/`failed`, never reused | leak prevention |

## Resume from a save

1. Host picks a saved game; engine state is loaded and validated (hash, versions).
2. A **new** `sessionId` is generated; the lobby opens in *resume mode* with the saved seats (names, colours) unclaimed except the host's.
3. Clients pair (QR), and each **claims a seat by name**; the host confirms.
4. When every seat is claimed and connected, the host presses **Continue**; `STATE` is sent to all and the game proceeds from the saved version, **emitting a `GAME_RESUMED` event**.
5. The saved PRNG state continues, so subsequent dice are what they would have been.

## As built (D-082)

Resuming skips the lobby: Home shows the unfinished game, one tap opens it paused with the old session id, and the host calls each player back with Reconnect. Closing the game sends `GOODBYE{host_closed}` and keeps the save; there is no separate "Save and quit". There is no `GAME_RESUMED` event. Details: [game-recovery](../08-storage-and-data/game-recovery.md#as-built-d-082).

## Ending

- **Victory:** the host shows the summary; the game record can be saved or discarded; connections remain open until the host leaves so clients can read the summary.
- **Save and quit:** broadcast `GOODBYE{host_closed}`, flush the save, close.
- **Abort:** confirmation required; optionally delete the save.

## Hosting advice shown in the UI

Plug the phone in; disable battery saver; keep the app in front; turn off notifications (Do Not Disturb) to avoid interruptions; if you are also the hotspot owner, keep the hotspot on.

## Testing and Validation

Host soak test (60 minutes, 3 clients, scripted bot play at human pace): memory, connections, CPU, battery drop recorded (Gate G2/G5). Resume tests: kill and resume at every phase.

## Related Documents

[disconnection-and-reconnection](disconnection-and-reconnection.md) · [game-recovery](../08-storage-and-data/game-recovery.md) · [session-and-identity](session-and-identity.md)
