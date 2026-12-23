# Disconnection and Reconnection

> **Maturity:** Planning baseline v0.1 · **Area:** Networking · **Phases:** 5 · **Last reviewed:** 2026-12-20

## Purpose

State honestly what the network can and cannot recover from, and define the behaviour for each failure. This replaces the handoff's implication that "reconnection" is automatic (F-01).

## What is automatic and what is not

| Situation | Recovery | Mechanism |
|---|---|---|
| A few seconds of packet loss or Wi-Fi roaming; ICE reports `disconnected` then `connected` | **Automatic** | ICE keeps probing; the channel resumes; the heartbeat confirms health |
| Channel still open but peer silent for > 6 s | **Automatic detection** | Presence `unstable`; UI shows a warning |
| ICE `failed`, channel `closed`, app killed, phone locked for a long time | **Not automatic** | Needs a new QR exchange ("Rejoin", [qr-connection-flow](qr-connection-flow.md)) |
| Host app killed or host phone off | **Not recoverable live** | Host resumes from its save with a new session; clients re-pair ([host-lifecycle](host-lifecycle.md)) |

No WebRTC renegotiation or `restartIce()` is attempted after a failure, because there is no channel to carry signalling.

## Detection

Heartbeat `PING` every 3 s from both sides; any received message counts as liveness.

| Silence | Presence | Effect |
|---|---|---|
| < 6 s | online | none |
| 6 to 15 s | unstable | Warning icon on that seat's panel |
| > 15 s | offline | Seat marked disconnected; game auto-pauses (when enabled) |

The host measures each client; each client measures the host. A client that cannot hear the host for 15 s shows "Connection to host lost" with **Rejoin** and **Leave** actions.

## Behaviour during a game

```mermaid
stateDiagram-v2
    [*] --> Playing
    Playing --> Paused: any seat offline > 15 s
    Paused --> Playing: all seats online again
    Paused --> Paused: another seat drops
    Paused --> Playing: host chooses "continue without X" (OPTIONAL, DEFERRED)
    Playing --> Closed: host ends or leaves
    Paused --> Closed: host saves and quits
```

- **Auto-pause** (default on): the host stops accepting actions, shows "Waiting for X", and offers **Reconnect X** (starts a rejoin OFFER for that seat), **Save and quit**, **Skip** (DEFERRED).
- The paused state is broadcast with `PAUSE{reason, seats}`; clients show an overlay naming the missing seat(s).
- On rejoin, the returning client receives `WELCOME` with a full snapshot; the host sends `RESUME` once nobody is missing.
- **Actions in flight** when the connection dropped: the client keeps the unacknowledged `actionId`; after rejoin it asks for the snapshot and, if the action is no longer valid, drops it. The client UI never assumes an unacknowledged action succeeded.
- The game state is **never rolled back** because of a disconnection. The host's state at the time of disconnection stands.

## Host-side autosave

Each accepted action autosaves ([persistence-overview](../08-storage-and-data/persistence-overview.md)), so a host crash costs at most the in-flight action.

## Client loss of the app

If a client's browser/app is killed and restarted, it reads its rejoin record from IndexedDB and shows **Rejoin game** on the home screen. If the record is gone (iOS eviction, data cleared), the player asks the host to **claim the seat by name** ([session-and-identity](session-and-identity.md)).

## Host loss

| Case | What happens |
|---|---|
| Host backgrounded for a few seconds | iOS may suspend network; channels may survive or fail; the host returns, heartbeats resume or clients see offline and rejoin |
| Host app killed | All clients show "Host left"; the host reopens, chooses **Resume**, the lobby re-opens in resume mode, everyone re-pairs and the game continues from the last autosave |
| Host phone dies | Same as above once it is charged; or **export** the save to another device and host from there ([saved-games](../06-application-features/saved-games.md)) |

Host migration (a client taking over live) is DEFERRED because it requires giving the secret state to another device and a new pairing for all clients (F-12, [ADR-002](../02-architecture/architecture-decisions/adr-002-host-authoritative.md)).

## Implementation status (S1-M5)

In-memory tests only. Built: a seat whose connection closes or goes silent for 15 s pauses the game (`PAUSE` to the others, actions refused with `GAME_PAUSED`); the host starts a rejoin offer for that seat (`HostSession.reconnectSeat`); the returning client says HELLO with the session id and its seat token, gets a `WELCOME` with its snapshot, and `RESUME` follows when nobody is missing. A wrong token or session id is refused (`BAD_TOKEN`, `SESSION_MISMATCH`). Not built: "claim the seat by name", skipping a missing seat.

**Since D-082:** a client's seat is stored on the device, so Home offers "Rejoin your game" after the app was closed. It is also kept when the host closes the game or the player leaves, because the host can resume it. The host saves and resumes its game ([game-recovery](../08-storage-and-data/game-recovery.md#as-built-d-082)). The ordinary "Join a game" works for a paused or resumed game too ([who may take a seat](session-and-identity.md#as-built-d-082)). A refused rejoin says why, and trying again then takes the next code as an ordinary join. Tapping Reconnect now holds the camera open while the code is made, like "Add a player" ([ice-and-connectivity](ice-and-connectivity.md)); before, the code could contain only hidden `.local` addresses. All of this is tested in memory and between two windows of desktop Chromium, **not on phones**.

## User-facing messaging

Messages explain cause and next step, not jargon: "Sam's phone lost the connection. The game is paused. Ask Sam to open the app and tap Rejoin." The host sees the same plus the **Reconnect Sam** button.

## Testing and Validation

- Automated: lossy-transport tests; simulated silence to check thresholds; rejoin at every turn phase; duplicated `actionId` after rejoin.
- Real devices (P5-M5): lock the screen for 10 s, 60 s; toggle airplane mode; kill the app; switch Wi-Fi; kill the host; each repeated with every platform pairing.

## Related Documents

[session-and-identity](session-and-identity.md) · [app-lifecycle-and-keep-awake](../07-platforms-and-distribution/app-lifecycle-and-keep-awake.md) · [failure-handling](../11-security-and-reliability/failure-handling.md)
