# Data Flow

> **Maturity:** Planning baseline v0.1 · **Area:** Architecture · **Phases:** 3-5 · **Last reviewed:** 2026-12-20

## Purpose

Show how data moves for the four flows that matter: taking an action, updating views, saving, and pairing. Use it to find where validation, filtering and persistence happen.

## 1. Taking an action (client)

```mermaid
sequenceDiagram
    participant UI as UI (client)
    participant CS as ClientSession
    participant T as Transport
    participant HS as HostSession (host)
    participant E as Engine
    participant P as Persistence
    UI->>CS: intent: buildRoad(edge)
    CS->>T: ACTION {actionId, baseVersion, action}
    T->>HS: message
    HS->>HS: validate envelope, sender, seq, size
    HS->>E: applyAction(state, action, seat)
    alt accepted
        E-->>HS: {ok, state', events}
        HS->>P: autosave (debounced, double slot)
        HS->>T: per-seat STATE_UPDATE {version, view, events}
        T->>CS: STATE_UPDATE
        CS->>UI: store update, animations from events
    else rejected
        E-->>HS: {ok:false, error}
        HS->>T: ACTION_REJECT {actionId, code}
        T->>CS: ACTION_REJECT
        CS->>UI: invalid-action feedback
    end
```

The host's own player acts through the same path with a direct call instead of a transport message. A `LocalSession` is the same flow without the transport.

## 2. Per-seat views

```mermaid
flowchart LR
    S["Authoritative GameState\n(host only: secrets, RNG, deck order, all hands)"] -->|projectFor seat 0| V0["View seat 0:\nown hand in full, others as counts"]
    S -->|projectFor seat 1| V1["View seat 1"]
    S -->|projectFor seat 2| V2["View seat 2"]
    S -->|projectFor public| VP["Public view (spectator, logs)"]
```

Rule: **a view is built by an allow-list**, never by deleting fields from the state ([game-state](../03-game-engine/game-state.md)).

## 3. Saving

| Trigger | Writer | Content | Notes |
|---|---|---|---|
| Accepted action | Host | Authoritative state plus action log | Debounced 250 ms; alternates slot A and B, then flips an index record. |
| Lobby changes | Host | Lobby/config | Before game start. |
| Settings change | Any device | Settings object | Immediate. |
| Rejoin record | Client | Session id, seat id, seat token, last host label, version | On each successful join. |

Full layout: [persistence-overview](../08-storage-and-data/persistence-overview.md), [saved-game-format](../08-storage-and-data/saved-game-format.md).

## 4. Pairing (signalling by QR)

```mermaid
sequenceDiagram
    participant H as Host
    participant C as Client
    H->>H: pairing mode (camera on), new RTCPeerConnection, create data channel
    H->>H: create offer, gather all ICE candidates (no STUN)
    H->>H: encode compact OFFER payload
    H-->>C: QR #1 (screen to camera)
    C->>C: decode, version check, set remote description
    C->>C: create answer, gather candidates, encode ANSWER
    C-->>H: QR #2 (screen to camera)
    H->>H: decode, set remote description
    Note over H,C: ICE connectivity checks on the LAN, DTLS, data channel opens
    C->>H: HELLO
    H->>C: WELCOME (seat, token) or REJECT (reason)
```

Details: [qr-connection-flow](../04-networking/qr-connection-flow.md), [signalling](../04-networking/signalling.md), [qr-payload-codec](../04-networking/qr-payload-codec.md).

## Related Documents

[system-architecture](system-architecture.md) · [game-state-synchronisation](../04-networking/game-state-synchronisation.md) · [session-abstraction](session-abstraction.md)
