# Session Abstraction (`GameSession`)

> **Maturity:** Planning baseline v0.1 · **Area:** Architecture · **Phases:** 4, 5 · **Last reviewed:** 2026-12-20

> **Superseded in part by [D-051](../12-project-management/decision-log.md):** `LocalSession` is an internal test and bot harness only. There is no hot-seat mode, no pass-the-device screen and no multi-seat `mySeats` in the UI. `HostSession` and `ClientSession` are the real sessions and the placeholder UI is written against them.

## Purpose

Let the UI be written once, in Phase 4, and work unchanged for hot-seat play, bots, hosting and joining. This removes the main rework risk in the handoff's phase order (F-13).

## Overview

The UI depends only on the `GameSession` interface. Three implementations exist:

| Implementation | Used for | Engine | Transport | Available |
|---|---|---|---|---|
| `LocalSession` | Hot-seat on one device; bots; tests; tutorial | in-process | none | Phase 4 |
| `HostSession` | Hosting a networked game (host also plays a seat) | in-process (authoritative) | WebRTC server side to each client | Phase 5 |
| `ClientSession` | Joining a game | **none** (renders views) | WebRTC client side | Phase 5 |

## Interface (specification sketch)

```ts
interface GameSession {
  readonly role: 'local' | 'host' | 'client';
  readonly status: Observable<SessionStatus>;       // lobby | starting | playing | paused | ended | closed
  readonly lobby: Observable<LobbyView>;            // players, colours, ready, connection states, config
  readonly view: Observable<GameView | null>;       // seat-filtered view; null before game start
  readonly events: Observable<GameEvent>;           // for log and animations
  readonly mySeats: readonly SeatId[];              // one for host/client; several in hot-seat
  readonly connection: Observable<ConnectionHealth>;// ok | unstable | lost; per seat for host

  // lobby intents
  setProfile(seat: SeatId, p: { name?: string; colour?: ColourId }): Promise<Result>;
  setReady(seat: SeatId, ready: boolean): Promise<Result>;
  updateConfig(patch: ConfigPatch): Promise<Result>;      // host only
  start(): Promise<Result>;                                // host only

  // game intents
  act(seat: SeatId, action: Action): Promise<ActionResult>;  // result arrives after the host decides
  legalActions(seat: SeatId): LegalActions;                  // advisory, computed from own view
  requestResync(): Promise<void>;

  // session control
  pause(): Promise<Result>;  resume(): Promise<Result>;      // host only
  leave(): Promise<void>;
  save?(): Promise<SaveId>;                                   // host/local only
}
```

Return types and error codes use the structured `RejectReason` from the engine and `NetError` from the protocol; see [actions-and-events](../03-game-engine/actions-and-events.md) and [message-protocol](../04-networking/message-protocol.md).

## Behaviour rules

1. `act` is asynchronous even locally, so UI code never relies on instant results.
2. **Hot-seat** shows an interstitial "pass the device" screen whenever the active seat changes, hiding the previous seat's hand.
3. `view` is always already filtered for the seat(s) the device owns. In hot-seat, the session builds views per active seat.
4. `HostSession` implements the host's own seat through the same code path as remote seats (a loopback "virtual client"), so the host cannot do anything a client cannot.
5. `ClientSession.legalActions` is **advisory**; the host's answer is final.
6. `LocalSession` can attach bots (see [simulation-and-bots](../03-game-engine/simulation-and-bots.md)) to any seat.
7. A `SessionFactory` creates sessions: `createLocal(config)`, `createHost(config, saveId?)`, `joinAsClient(pairingDriver)`.

## Implementation (S1-M3)

IMPLEMENTED for the **lobby** in unit, contract and in-memory tests; there is no game yet (the engine arrives in S1-M5) and no device result.

- `src/session/session.ts` is the interface the placeholder UI will use. It differs from the sketch above on purpose (D-051): one device has **one seat** (`mySeat`, no `mySeats`), lobby requests are `setProfile` and `setReady` (the seat is implied), and `lastRejection` carries the host's reason for a refused request (for a toast). A client cannot name another seat, and has no host controls: `HostControls` (`updateConfig`, `kick`, `startBlockers`, `start`, `setSeatProfile`) and `addPlayer` exist only on `HostSession`.
- `HostSession` owns the lobby state machine ([lobby-synchronisation](../04-networking/lobby-synchronisation.md)), plays seat `s0` through the same code path as remote seats, pairs players with `addPlayer()` (a `PairingHandle` with the offer text, a phase, the confirmation code and `submitAnswer`), sends a `PING` every 3 s, marks a seat unstable after 6 s of silence and frees it after 15 s, drops a connection that sends more than 30 messages in a second or 10 invalid ones in a row, and gives a connection 5 s to say `HELLO`. After a `GOODBYE` or `REJECT` it closes the link 250 ms later so the message can leave.
- `ClientSession.join({ offerText, name })` returns the answer text and confirmation code to show the host, then connects, says `HELLO` and waits for `WELCOME`. It reports `host_lost` after 15 s of silence. `rejoinRecord` is what the app will store for rejoining (used from S1-M7).
- Everything outside the session is injected through `SessionDeps` (links, clock, timers, secure random), so the sessions are deterministic in tests. `src/app` will supply the real ones.
- `createLocalTable` builds a host and N clients in one process over the in-memory network. It is a test and bot harness only; there is no hot-seat mode.
- The shared contract tests run each lobby behaviour from the host seat and from a client seat and check both devices (`tests/session/lobby-contract.test.ts`).
- A lobby request returns once it has been **sent**; the host's refusal arrives later as `lastRejection` (and the host's own refusal is also returned).

## State machine

```mermaid
stateDiagram-v2
    [*] --> Lobby
    Lobby --> Playing: start (host)
    Playing --> Paused: seat lost / host pause
    Paused --> Playing: seat rejoined / resume
    Playing --> Ended: victory
    Paused --> Closed: host ends
    Ended --> Closed
    Lobby --> Closed: leave
    Closed --> [*]
```

## Testing and Validation

- One shared **session contract test suite** runs against `LocalSession` and against `HostSession`+`ClientSession` wired through the in-memory transport. Both must give the same observable behaviour.
- The suite includes "view never contains another seat's hand" and "rejected action leaves state unchanged".

## Related Documents

[system-architecture](system-architecture.md) · [lobby-synchronisation](../04-networking/lobby-synchronisation.md) · [game-state-synchronisation](../04-networking/game-state-synchronisation.md)
